import { countTokens } from "./build-context"

// Heuristics for machine-generated / low-value files that waste tokens.
export function isProbablyGenerated(name: string, content: string): boolean {
  // Well-known generated filename patterns.
  if (/\.(min\.(js|css)|map|snap|lock)$/i.test(name)) return true
  if (/^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|composer\.lock)$/i.test(name))
    return true
  if (/\.(bundle|chunk)\.(js|css)$/i.test(name)) return true

  if (!content) return false
  const lines = content.split("\n")
  if (lines.length === 0) return false

  // Minified code: very few lines but huge content, or extremely long lines.
  const avgLineLength = content.length / lines.length
  if (avgLineLength > 400) return true
  if (lines.some((l) => l.length > 5000)) return true

  return false
}

export type FileAnalysis = {
  tokens: number
  generated: boolean
}

// Analyze extracted content once (called when extraction completes),
// so the UI can show per-file token cost without re-tokenizing on render.
export function analyzeContent(name: string, content: string): FileAnalysis {
  return {
    tokens: countTokens(content),
    generated: isProbablyGenerated(name, content),
  }
}

export function formatTokens(tokens: number): string {
  if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}k`
  return String(tokens)
}
