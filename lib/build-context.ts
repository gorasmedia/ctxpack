import { encode } from "gpt-tokenizer"
import type { ExtractedFile } from "./file-extract"
import { redactSecrets as redactSecretValues } from "./secret-scanner"
import { extractSkeleton } from "./skeleton"

// Real BPE token count (cl100k_base — matches GPT-4/4o and is a close
// proxy for Claude/Gemini). Falls back to a char heuristic if it throws.
export function countTokens(text: string): number {
  if (!text) return 0
  try {
    return encode(text).length
  } catch {
    return Math.ceil(text.length / 4)
  }
}

const LANGUAGE_BY_EXT: Record<string, string> = {
  ts: "ts", tsx: "tsx", js: "js", jsx: "jsx", mjs: "js", cjs: "js",
  py: "python", rb: "ruby", go: "go", rs: "rust", java: "java",
  c: "c", h: "c", cpp: "cpp", cs: "csharp", php: "php", swift: "swift",
  kt: "kotlin", sql: "sql", sh: "bash", bash: "bash", json: "json",
  yaml: "yaml", yml: "yaml", toml: "toml", html: "html", css: "css",
  scss: "scss", md: "markdown", xml: "xml", vue: "vue", svelte: "svelte",
  diff: "diff", patch: "diff",
}

function fence(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? ""
  return LANGUAGE_BY_EXT[ext] ?? ""
}

// Compute a backtick fence strictly longer than any backtick run inside
// `content`, so Markdown files containing ``` code blocks don't break output.
export function computeFenceDelimiter(content: string): string {
  let maxRun = 0
  for (const match of content.matchAll(/`+/g)) {
    if (match[0].length > maxRun) maxRun = match[0].length
  }
  return "`".repeat(Math.max(3, maxRun + 1))
}

// Minify code-ish text to save tokens: drop blank lines and trailing spaces.
function minify(content: string): string {
  return content
    .split("\n")
    .map((line) => line.replace(/\s+$/g, ""))
    .filter((line) => line.trim().length > 0)
    .join("\n")
}

// Build an ASCII tree from the selected file paths.
function buildTree(paths: string[]): string {
  type Node = { children: Map<string, Node> }
  const root: Node = { children: new Map() }

  for (const p of paths) {
    let node = root
    for (const part of p.split("/").filter(Boolean)) {
      if (!node.children.has(part)) node.children.set(part, { children: new Map() })
      node = node.children.get(part)!
    }
  }

  const lines: string[] = []
  const walk = (node: Node, prefix: string) => {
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

export type ContextFormat = "markdown" | "xml"

export type BuildOptions = {
  includeTree?: boolean
  minifyCode?: boolean
  skeletonMode?: boolean
  // When set, each file's content is capped to this many lines.
  maxLinesPerFile?: number
  format?: ContextFormat
  redactSecrets?: boolean
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

// Cap a file to the first N lines so one huge file can't eat the
// entire token budget. Appends an explicit truncation marker.
function truncate(content: string, maxLines: number): string {
  const lines = content.split("\n")
  if (lines.length <= maxLines) return content
  const omitted = lines.length - maxLines
  return `${lines.slice(0, maxLines).join("\n")}\n\n[... truncated: ${omitted} lines omitted ...]`
}

function prepareBody(
  file: ExtractedFile,
  minifyCode: boolean,
  skeletonMode: boolean,
  maxLinesPerFile: number | undefined,
  shouldRedact: boolean,
): string {
  let body = file.content.trim()
  if (skeletonMode && (file.category === "text" || file.category === "other")) {
    body = extractSkeleton(body, file.name)
  }
  if (minifyCode && (file.category === "text" || file.category === "other")) {
    body = minify(body)
  }
  if (shouldRedact) {
    body = redactSecretValues(body)
  }
  if (maxLinesPerFile && maxLinesPerFile > 0) {
    body = truncate(body, maxLinesPerFile)
  }
  return body
}

function buildXmlContext(
  instructionsText: string,
  usableFiles: ExtractedFile[],
  options: Required<
    Pick<BuildOptions, "includeTree" | "minifyCode" | "skeletonMode" | "redactSecrets">
  > & {
    maxLinesPerFile?: number
  },
): string {
  const parts: string[] = []

  if (instructionsText) {
    parts.push(`<instructions>\n${instructionsText}\n</instructions>`)
  }

  if (usableFiles.length > 0) {
    if (options.includeTree) {
      const tree = buildTree(usableFiles.map((f) => f.path || f.name))
      parts.push(`<project_structure>\n${tree}\n</project_structure>`)
    }

    const fileNodes = usableFiles.map((f) => {
      const filePath = escapeXmlAttr(f.path || f.name)
      const sourceAttr =
        f.category === "pdf"
          ? ' source="pdf"'
          : f.category === "docx"
            ? ' source="docx"'
            : f.category === "pptx"
              ? ' source="pptx"'
              : f.category === "image"
                ? ' source="ocr"'
                : ""
      const body = prepareBody(
        f,
        options.minifyCode,
        options.skeletonMode,
        options.maxLinesPerFile,
        options.redactSecrets,
      )
      return `<file path="${filePath}"${sourceAttr}>\n${body}\n</file>`
    })

    parts.push(`<files count="${usableFiles.length}">\n${fileNodes.join("\n\n")}\n</files>`)
  }

  if (parts.length === 0) return ""
  return `<context>\n${parts.join("\n\n")}\n</context>`
}

export function buildContext(
  instructions: string,
  files: ExtractedFile[],
  options: BuildOptions = {},
): string {
  const {
    includeTree = true,
    minifyCode = false,
    skeletonMode = false,
    maxLinesPerFile,
    format = "markdown",
    redactSecrets = false,
  } = options

  const usableFiles = files.filter(
    (f) => f.selected && f.status === "done" && f.content.trim(),
  )
  const rawInstructions = instructions.trim()
  const instructionsText =
    rawInstructions && redactSecrets
      ? redactSecretValues(rawInstructions)
      : rawInstructions

  if (format === "xml") {
    return buildXmlContext(instructionsText, usableFiles, {
      includeTree,
      minifyCode,
      skeletonMode,
      maxLinesPerFile,
      redactSecrets,
    })
  }

  const sections: string[] = []

  if (instructionsText) {
    sections.push(`# INSTRUCTIONS\n\n${instructionsText}`)
  }

  if (usableFiles.length > 0) {
    if (includeTree) {
      const tree = buildTree(usableFiles.map((f) => f.path || f.name))
      sections.push(`# PROJECT STRUCTURE\n\n\`\`\`\n${tree}\n\`\`\``)
    }

    const header = `# PROJECT FILES (${usableFiles.length})`
    const fileBlocks = usableFiles.map((f) => {
      const lang =
        f.category === "text" || f.category === "other" ? fence(f.name) : ""
      const meta =
        f.category === "pdf"
          ? " (text extracted from PDF)"
          : f.category === "docx"
            ? " (text extracted from DOCX)"
            : f.category === "pptx"
              ? " (text extracted from PPTX)"
              : f.category === "image"
                ? " (text extracted with OCR)"
                : ""
      const body = prepareBody(
        f,
        minifyCode,
        skeletonMode,
        maxLinesPerFile,
        redactSecrets,
      )
      const delim = computeFenceDelimiter(body)
      return `## ${f.path || f.name}${meta}\n\n${delim}${lang}\n${body}\n${delim}`
    })
    sections.push([header, ...fileBlocks].join("\n\n"))
  }

  if (sections.length === 0) return ""

  return sections.join("\n\n---\n\n")
}
