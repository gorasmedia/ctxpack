#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"

const VERSION = "1.0.0"

const IGNORE_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", ".open-next", ".wrangler",
  "out", ".cache", "coverage", "__pycache__", ".venv", "venv",
])

const TEXT_EXTS = new Set([
  "txt", "md", "markdown", "mdx", "log", "csv", "tsv",
  "json", "json5", "jsonc", "yaml", "yml", "toml", "ini", "env", "cfg", "conf",
  "xml", "html", "htm", "css", "scss", "sass", "less",
  "js", "jsx", "ts", "tsx", "mjs", "cjs", "vue", "svelte", "astro",
  "py", "rb", "php", "go", "rs", "java", "kt", "kts", "c", "h", "cpp", "hpp", "cc",
  "cs", "swift", "m", "scala", "clj", "ex", "exs", "erl", "hs", "lua", "pl", "r",
  "sh", "bash", "zsh", "fish", "ps1", "bat", "sql", "graphql", "gql", "proto",
  "dockerfile", "gitignore", "editorconfig", "prisma", "makefile", "gradle",
  "diff", "patch",
])

const LANG_BY_EXT = {
  ts: "ts", tsx: "tsx", js: "js", jsx: "jsx", mjs: "js", cjs: "js",
  py: "python", rb: "ruby", go: "go", rs: "rust", java: "java",
  c: "c", h: "c", cpp: "cpp", cs: "csharp", php: "php", swift: "swift",
  kt: "kotlin", sql: "sql", sh: "bash", bash: "bash", json: "json",
  yaml: "yaml", yml: "yaml", toml: "toml", html: "html", css: "css",
  scss: "scss", md: "markdown", xml: "xml", vue: "vue", svelte: "svelte",
  diff: "diff", patch: "diff",
}

const CODE_EXTS = new Set([
  "ts", "tsx", "js", "jsx", "mjs", "cjs",
  "py", "go", "rs", "java", "kt", "cs", "cpp", "c", "h", "hpp", "swift", "php",
])

const PLACEHOLDER_RE =
  /^(?:your[-_]?.*|changeme|example|placeholder|dummy|test[-_]?key|xxx+|\*+|\[redacted\]|<.*>)$/i

const SECRET_RULES = [
  { re: () => /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g },
  { re: () => /\bsk-ant-[a-zA-Z0-9_-]{20,}\b/g },
  { re: () => /\bsk-(?:proj-|svcacct-)?[a-zA-Z0-9_-]{20,}\b/g },
  { re: () => /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { re: () => /\bAKIA[0-9A-Z]{16}\b/g },
  { re: () => /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b/g },
  { re: () => /\b(?:sk|rk)_live_[0-9a-zA-Z]{24,}\b/g },
  { re: () => /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
  {
    re: () =>
      /^(\s*(?:export\s+)?[A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|ACCESS_KEY|AUTH_KEY)[A-Z0-9_]*\s*=\s*)(["']?)([^\s"'#\r\n]{8,})\2/gm,
    valueGroup: 3,
  },
]

function printHelp() {
  process.stdout.write(`ctxpack v${VERSION} — Pack a local directory into clean LLM context

Usage:
  ctxpack [dir] [options]

Options:
  --xml                 Output XML format (<context><file path="...">) instead of Markdown
  --redact              Mask detected API keys, tokens, and .env secrets as [REDACTED]
  --skeleton            Keep only imports, types, classes, and function signatures
  --minify              Drop blank lines and trailing whitespace
  --max-lines <N>       Truncate each file to the first N lines
  --no-tree             Omit the ASCII project structure tree
  --include-generated   Include lockfiles and minified bundles
  -i, --instructions    Prepend custom instructions text
  -o, --out <file>      Write output to a file instead of stdout
  --stats               Print summary stats to stderr
  -v, --version         Print version
  -h, --help            Show this help

Examples:
  ctxpack . --xml --redact > context.xml
  ctxpack ./src --skeleton --stats | pbcopy
`)
}

function parseArgs(argv) {
  const opts = {
    dir: ".",
    xml: false,
    redact: false,
    skeleton: false,
    minify: false,
    maxLines: 0,
    includeTree: true,
    includeGenerated: false,
    instructions: "",
    out: "",
    stats: false,
    help: false,
    version: false,
  }

  let dirSet = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "-h" || arg === "--help") opts.help = true
    else if (arg === "-v" || arg === "--version") opts.version = true
    else if (arg === "--xml") opts.xml = true
    else if (arg === "--redact") opts.redact = true
    else if (arg === "--skeleton") opts.skeleton = true
    else if (arg === "--minify") opts.minify = true
    else if (arg === "--no-tree") opts.includeTree = false
    else if (arg === "--include-generated") opts.includeGenerated = true
    else if (arg === "--stats") opts.stats = true
    else if (arg === "--max-lines" && argv[i + 1]) opts.maxLines = Number(argv[++i]) || 0
    else if ((arg === "-i" || arg === "--instructions") && argv[i + 1]) opts.instructions = argv[++i]
    else if ((arg === "-o" || arg === "--out") && argv[i + 1]) opts.out = argv[++i]
    else if (!arg.startsWith("-") && !dirSet) {
      opts.dir = arg
      dirSet = true
    } else {
      process.stderr.write(`Unknown option: ${arg}\n`)
      process.exit(1)
    }
  }
  return opts
}

function globToRegexSource(pattern) {
  let out = ""
  let i = 0
  while (i < pattern.length) {
    const ch = pattern[i]
    if (ch === "*") {
      if (pattern[i + 1] === "*") {
        if (pattern[i + 2] === "/") {
          out += "(?:.*/)?"
          i += 3
        } else {
          out += ".*"
          i += 2
        }
      } else {
        out += "[^/]*"
        i++
      }
    } else if (ch === "?") {
      out += "[^/]"
      i++
    } else if (".+^${}()|[]\\".includes(ch)) {
      out += `\\${ch}`
      i++
    } else {
      out += ch
      i++
    }
  }
  return out
}

function parseGitignore(content) {
  const rules = []
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue
    let pattern = line
    let negated = false
    if (pattern.startsWith("!")) {
      negated = true
      pattern = pattern.slice(1)
    }
    let dirOnly = false
    if (pattern.endsWith("/")) {
      dirOnly = true
      pattern = pattern.slice(0, -1)
    }
    if (!pattern) continue
    const anchored = pattern.startsWith("/")
    if (anchored) pattern = pattern.slice(1)
    const hasSlash = pattern.includes("/")
    const body = globToRegexSource(pattern)
    const regexStr =
      anchored || hasSlash
        ? `^${body}(?:/.*)?$`
        : dirOnly
          ? `(?:^|/)${body}/.*$`
          : `(?:^|/)${body}(?:/.*)?$`
    rules.push({ negated, regex: new RegExp(regexStr) })
  }
  return rules
}

function matchesGitignore(relPath, rules) {
  if (rules.length === 0) return false
  const normalized = relPath.replace(/^\/+/, "").replace(/\\/g, "/")
  let ignored = false
  for (const rule of rules) {
    if (rule.regex.test(normalized)) ignored = !rule.negated
  }
  return ignored
}

function isBinary(buf) {
  const len = Math.min(buf.length, 8192)
  if (len === 0) return false
  let suspicious = 0
  for (let i = 0; i < len; i++) {
    const b = buf[i]
    if (b === 0) return true
    if (b < 7 || (b > 13 && b < 32 && b !== 27)) suspicious++
  }
  return suspicious / len > 0.1
}

function isGenerated(name, content) {
  if (/\.(min\.(js|css)|map|snap|lock)$/i.test(name)) return true
  if (/^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|composer\.lock)$/i.test(name)) return true
  if (/\.(bundle|chunk)\.(js|css)$/i.test(name)) return true
  if (!content) return false
  const lines = content.split("\n")
  if (content.length / Math.max(lines.length, 1) > 400) return true
  return lines.some((l) => l.length > 5000)
}

function redactSecrets(text) {
  let count = 0
  let out = text
  for (const rule of SECRET_RULES) {
    const re = rule.re()
    if (rule.valueGroup) {
      out = out.replace(re, (full, prefix, quote, val) => {
        if (!val || PLACEHOLDER_RE.test(val)) return full
        count++
        return `${prefix}${quote}[REDACTED]${quote}`
      })
    } else {
      out = out.replace(re, () => {
        count++
        return "[REDACTED]"
      })
    }
  }
  return { text: out, count }
}

function extractSkeleton(content, filename) {
  const ext = filename.split(".").pop()?.toLowerCase() ?? ""
  if (!CODE_EXTS.has(ext)) return content
  const lines = content.split("\n")
  if (lines.length <= 25) return content
  const isPy = ext === "py"
  const pyRe = /^\s*(?:from\s+\S+\s+import|import\s+\S+|class\s+\w+|(?:async\s+)?def\s+\w+|@\w+)/
  const cRe =
    /^\s*(?:import\b|export\b|package\b|use\b|mod\b|pub\b|type\s+\w+|interface\s+\w+|enum\s+\w+|struct\s+\w+|trait\s+\w+|impl\b|class\s+\w+|abstract\s+class\b|(?:async\s+)?function\s+\w+|func\s+|const\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::[^=]+)?=>|(?:public|private|protected|static|async|override|virtual|fn)\s+)/
  const out = []
  let omitted = false
  let depth = 0
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (isPy) {
      if (pyRe.test(line)) {
        out.push(line.replace(/\s+$/, ""))
        omitted = false
      } else if (!omitted && out.length > 0) {
        const indent = line.match(/^\s*/)?.[0] ?? "  "
        out.push(`${indent}# ...`)
        omitted = true
      }
      continue
    }
    const opens = (line.match(/\{/g) ?? []).length
    const closes = (line.match(/\}/g) ?? []).length
    if (depth <= 1 && cRe.test(line)) {
      if (opens > closes && !/;\s*$/.test(trimmed)) {
        out.push(`${line.replace(/\s+$/, "")} /* ... */ }`)
        omitted = true
      } else {
        out.push(line.replace(/\s+$/, ""))
        omitted = false
      }
    } else if (depth === 1 && /^\s*(?:readonly\s+)?[a-zA-Z_$][\w$]*\??\s*:\s*[^=]+[,;]?\s*$/.test(line)) {
      out.push(line.replace(/\s+$/, ""))
      omitted = false
    } else if (depth === 1 && trimmed === "}") {
      out.push(line.replace(/\s+$/, ""))
      omitted = false
    } else if (!omitted && depth > 0 && out.length > 0) {
      omitted = true
    }
    depth = Math.max(0, depth + opens - closes)
  }
  return out.length > 0 ? out.join("\n") : content
}

function buildTree(paths) {
  const root = { children: new Map() }
  for (const p of paths) {
    let node = root
    for (const part of p.split("/").filter(Boolean)) {
      if (!node.children.has(part)) node.children.set(part, { children: new Map() })
      node = node.children.get(part)
    }
  }
  const lines = []
  const walk = (node, prefix) => {
    const entries = [...node.children.entries()].sort(([a], [b]) => a.localeCompare(b))
    entries.forEach(([name, child], i) => {
      const last = i === entries.length - 1
      lines.push(`${prefix}${last ? "└── " : "├── "}${name}`)
      walk(child, `${prefix}${last ? "    " : "│   "}`)
    })
  }
  walk(root, "")
  return lines.join("\n")
}

function computeFence(content) {
  let maxRun = 0
  for (const m of content.matchAll(/`+/g)) {
    if (m[0].length > maxRun) maxRun = m[0].length
  }
  return "`".repeat(Math.max(3, maxRun + 1))
}

function escapeXmlAttr(v) {
  return v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

function collectFiles(rootDir, rules, includeGenerated) {
  const results = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      const rel = path.relative(rootDir, full).split(path.sep).join("/")
      if (entry.isDirectory()) {
        if (IGNORE_DIRS.has(entry.name)) continue
        if (matchesGitignore(`${rel}/`, rules)) continue
        walk(full)
        continue
      }
      if (!entry.isFile()) continue
      if (rel !== ".gitignore" && matchesGitignore(rel, rules)) continue
      const ext = entry.name.includes(".") ? entry.name.split(".").pop().toLowerCase() : ""
      const isNamedText = /^(dockerfile|makefile|\.gitignore|\.env.*)$/i.test(entry.name)
      if (!TEXT_EXTS.has(ext) && !isNamedText) continue
      const stat = fs.statSync(full)
      if (stat.size > 250_000) continue
      const buf = fs.readFileSync(full)
      if (isBinary(buf)) continue
      const content = buf.toString("utf8")
      if (!includeGenerated && isGenerated(entry.name, content)) continue
      if (!content.trim()) continue
      results.push({ name: entry.name, path: rel, content })
    }
  }
  walk(rootDir)
  return results.sort((a, b) => a.path.localeCompare(b.path))
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    printHelp()
    return
  }
  if (opts.version) {
    process.stdout.write(`${VERSION}\n`)
    return
  }

  const rootDir = path.resolve(opts.dir)
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
    process.stderr.write(`Error: "${opts.dir}" is not a directory.\n`)
    process.exit(1)
  }

  let rules = []
  const giPath = path.join(rootDir, ".gitignore")
  if (fs.existsSync(giPath)) {
    rules = parseGitignore(fs.readFileSync(giPath, "utf8"))
  }

  const files = collectFiles(rootDir, rules, opts.includeGenerated)
  let redactedCount = 0

  const transform = (content, name) => {
    let body = content.trim()
    if (opts.skeleton) body = extractSkeleton(body, name)
    if (opts.minify) {
      body = body
        .split("\n")
        .map((l) => l.replace(/\s+$/g, ""))
        .filter((l) => l.trim().length > 0)
        .join("\n")
    }
    if (opts.redact) {
      const res = redactSecrets(body)
      body = res.text
      redactedCount += res.count
    }
    if (opts.maxLines > 0) {
      const lines = body.split("\n")
      if (lines.length > opts.maxLines) {
        body = `${lines.slice(0, opts.maxLines).join("\n")}\n\n[... truncated: ${lines.length - opts.maxLines} lines omitted ...]`
      }
    }
    return body
  }

  let output = ""
  const instr = opts.instructions.trim()
  if (opts.xml) {
    const parts = []
    if (instr) parts.push(`<instructions>\n${instr}\n</instructions>`)
    if (files.length > 0) {
      if (opts.includeTree) {
        parts.push(`<project_structure>\n${buildTree(files.map((f) => f.path))}\n</project_structure>`)
      }
      const nodes = files.map(
        (f) => `<file path="${escapeXmlAttr(f.path)}">\n${transform(f.content, f.name)}\n</file>`,
      )
      parts.push(`<files count="${files.length}">\n${nodes.join("\n\n")}\n</files>`)
    }
    output = parts.length > 0 ? `<context>\n${parts.join("\n\n")}\n</context>` : ""
  } else {
    const sections = []
    if (instr) sections.push(`# INSTRUCTIONS\n\n${instr}`)
    if (files.length > 0) {
      if (opts.includeTree) {
        sections.push(`# PROJECT STRUCTURE\n\n\`\`\`\n${buildTree(files.map((f) => f.path))}\n\`\`\``)
      }
      const blocks = files.map((f) => {
        const ext = f.name.includes(".") ? f.name.split(".").pop().toLowerCase() : ""
        const lang = LANG_BY_EXT[ext] ?? ""
        const body = transform(f.content, f.name)
        const delim = computeFence(body)
        return `## ${f.path}\n\n${delim}${lang}\n${body}\n${delim}`
      })
      sections.push([`# PROJECT FILES (${files.length})`, ...blocks].join("\n\n"))
    }
    output = sections.join("\n\n---\n\n")
  }

  if (opts.out) {
    fs.writeFileSync(path.resolve(opts.out), output, "utf8")
  } else if (output) {
    process.stdout.write(`${output}\n`)
  }

  if (opts.stats) {
    const estTokens = Math.ceil(output.length / 4)
    process.stderr.write(
      `ctxpack: ${files.length} files, ${output.length.toLocaleString("en-US")} chars, ~${estTokens.toLocaleString("en-US")} tokens${opts.redact ? `, ${redactedCount} redacted` : ""}\n`,
    )
  }
}

main()
