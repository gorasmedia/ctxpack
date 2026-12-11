const CODE_EXTS = new Set([
  "ts", "tsx", "js", "jsx", "mjs", "cjs",
  "py", "go", "rs", "java", "kt", "cs", "cpp", "c", "h", "hpp", "swift", "php",
])

const PY_KEEP_RE =
  /^\s*(?:from\s+\S+\s+import|import\s+\S+|class\s+\w+|(?:async\s+)?def\s+\w+|@\w+)/

const C_LIKE_KEEP_RE =
  /^\s*(?:import\b|export\b|package\b|use\b|mod\b|pub\b|type\s+\w+|interface\s+\w+|enum\s+\w+|struct\s+\w+|trait\s+\w+|impl\b|class\s+\w+|abstract\s+class\b|(?:async\s+)?function\s+\w+|func\s+|const\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::[^=]+)?=>|(?:public|private|protected|static|async|override|virtual|fn)\s+)/

// Extract a high-signal structural skeleton (imports, types, classes, and
// function signatures) so LLMs understand large codebases at ~15-30% of the token cost.
export function extractSkeleton(content: string, filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? ""
  if (!CODE_EXTS.has(ext)) return content

  const lines = content.split("\n")
  if (lines.length <= 25) return content

  const isPy = ext === "py"
  const out: string[] = []
  let omittedBlock = false
  let braceDepth = 0

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    if (isPy) {
      if (PY_KEEP_RE.test(line)) {
        out.push(line.replace(/\s+$/, ""))
        omittedBlock = false
      } else if (!omittedBlock && out.length > 0) {
        const indent = line.match(/^\s*/)?.[0] ?? "  "
        out.push(`${indent}# ...`)
        omittedBlock = true
      }
      continue
    }

    const opens = (line.match(/\{/g) ?? []).length
    const closes = (line.match(/\}/g) ?? []).length

    // Always keep top-level declarations, imports, types, and class/method signatures.
    const isTopLevelOrMember = braceDepth <= 1
    if (isTopLevelOrMember && C_LIKE_KEEP_RE.test(line)) {
      if (opens > closes && !/;\s*$/.test(trimmed)) {
        out.push(`${line.replace(/\s+$/, "")} /* ... */ }`)
        omittedBlock = true
      } else {
        out.push(line.replace(/\s+$/, ""))
        omittedBlock = false
      }
    } else if (
      braceDepth === 1 &&
      /^\s*(?:readonly\s+)?[a-zA-Z_$][\w$]*\??\s*:\s*[^=]+[,;]?\s*$/.test(line)
    ) {
      // Keep interface / type / class property definitions.
      out.push(line.replace(/\s+$/, ""))
      omittedBlock = false
    } else if (braceDepth === 1 && trimmed === "}") {
      out.push(line.replace(/\s+$/, ""))
      omittedBlock = false
    } else if (!omittedBlock && braceDepth > 0 && out.length > 0) {
      omittedBlock = true
    }

    braceDepth = Math.max(0, braceDepth + opens - closes)
  }

  return out.length > 0 ? out.join("\n") : content
}
