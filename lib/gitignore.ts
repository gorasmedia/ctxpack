export type GitignoreRule = {
  negated: boolean
  dirOnly: boolean
  regex: RegExp
}

function globToRegexSource(pattern: string): string {
  let out = ""
  let i = 0
  while (i < pattern.length) {
    const ch = pattern[i]
    if (ch === "*") {
      if (pattern[i + 1] === "*") {
        // `**/` matches zero or more directories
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

export function parseGitignore(content: string): GitignoreRule[] {
  const rules: GitignoreRule[] = []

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

    let regexStr: string
    if (anchored || hasSlash) {
      regexStr = dirOnly ? `^${body}(?:/.*)?$` : `^${body}(?:/.*)?$`
    } else {
      regexStr = dirOnly
        ? `(?:^|/)${body}/.*$`
        : `(?:^|/)${body}(?:/.*)?$`
    }

    rules.push({ negated, dirOnly, regex: new RegExp(regexStr) })
  }

  return rules
}

// Match a repository-relative POSIX path (e.g. "src/foo/bar.ts") against
// parsed `.gitignore` rules. Last matching rule wins (supporting `!` negations).
export function matchesGitignore(
  relPath: string,
  rules: GitignoreRule[],
): boolean {
  if (rules.length === 0) return false
  const normalized = relPath.replace(/^\/+/, "").replace(/\\/g, "/")
  let ignored = false
  for (const rule of rules) {
    if (rule.regex.test(normalized)) {
      ignored = !rule.negated
    }
  }
  return ignored
}
