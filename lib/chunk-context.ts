// Split a large generated context into clean chunks respecting file/section
// boundaries whenever possible, so users can paste Part 1/N..N/N into chats
// with smaller paste limits.
export function splitContextIntoChunks(
  context: string,
  maxCharsPerChunk: number,
): string[] {
  const trimmed = context.trim()
  if (!trimmed || maxCharsPerChunk <= 0 || trimmed.length <= maxCharsPerChunk) {
    return trimmed ? [trimmed] : []
  }

  // Prefer splitting on file boundaries (Markdown `## ` or XML `<file `).
  const blocks = trimmed.split(/(?=\n## |\n<file |\n---\n)/)
  const rawChunks: string[] = []
  let current = ""

  const pushOversized = (block: string) => {
    const lines = block.split("\n")
    let buf = ""
    for (const line of lines) {
      if (buf.length + line.length + 1 > maxCharsPerChunk && buf) {
        rawChunks.push(buf.trim())
        buf = line
      } else {
        buf = buf ? `${buf}\n${line}` : line
      }
    }
    if (buf.trim()) rawChunks.push(buf.trim())
  }

  for (const block of blocks) {
    if (block.length > maxCharsPerChunk) {
      if (current.trim()) {
        rawChunks.push(current.trim())
        current = ""
      }
      pushOversized(block)
      continue
    }

    if (current.length + block.length > maxCharsPerChunk && current.trim()) {
      rawChunks.push(current.trim())
      current = block
    } else {
      current += block
    }
  }

  if (current.trim()) rawChunks.push(current.trim())
  if (rawChunks.length <= 1) return rawChunks

  const total = rawChunks.length
  return rawChunks.map(
    (chunk, idx) =>
      `[Part ${idx + 1}/${total} — wait for all parts before replying unless asked]\n\n${chunk}`,
  )
}
