import { matchesGitignore, parseGitignore, type GitignoreRule } from "./gitignore"

export type FileCategory = "text" | "pdf" | "docx" | "pptx" | "image" | "other"

export type ExtractStatus = "pending" | "extracting" | "done" | "error"

export type ExtractedFile = {
  id: string
  name: string
  // Relative path (from a dropped folder or zip). Falls back to name.
  path: string
  size: number
  type: string
  category: FileCategory
  content: string
  status: ExtractStatus
  error?: string
  progress?: number
  // Whether this file is included in the generated context.
  selected: boolean
  // Real token cost of the extracted content (computed once, on extraction).
  tokens?: number
  // Heuristic flag: looks machine-generated (minified, lockfile, sourcemap).
  generated?: boolean
  // Kept in memory for the session so images can be OCR'd on demand.
  file?: File
}

// Common text / code extensions that browsers don't always report a mime type for.
const TEXT_EXTENSIONS = new Set([
  "txt", "md", "markdown", "mdx", "rtf", "log", "csv", "tsv",
  "json", "json5", "jsonc", "yaml", "yml", "toml", "ini", "env", "cfg", "conf",
  "xml", "html", "htm", "css", "scss", "sass", "less",
  "js", "jsx", "ts", "tsx", "mjs", "cjs", "vue", "svelte", "astro",
  "py", "rb", "php", "go", "rs", "java", "kt", "kts", "c", "h", "cpp", "hpp", "cc",
  "cs", "swift", "m", "scala", "clj", "ex", "exs", "erl", "hs", "lua", "pl", "r",
  "sh", "bash", "zsh", "fish", "ps1", "bat", "sql", "graphql", "gql", "proto",
  "dockerfile", "gitignore", "editorconfig", "prisma", "makefile", "gradle",
  "diff", "patch",
])

export function getExtension(name: string): string {
  const parts = name.split(".")
  if (parts.length < 2) return ""
  return parts.pop()!.toLowerCase()
}

export function categorizeFile(file: File): FileCategory {
  const ext = getExtension(file.name)
  if (file.type.startsWith("image/")) return "image"
  if (file.type === "application/pdf" || ext === "pdf") return "pdf"
  if (
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === "docx"
  ) {
    return "docx"
  }
  if (
    file.type ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    ext === "pptx"
  ) {
    return "pptx"
  }
  if (file.type.startsWith("text/") || TEXT_EXTENSIONS.has(ext)) return "text"
  if (file.type === "application/json" || file.type.includes("xml")) return "text"
  return "other"
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B"
  const units = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

// Inspect the leading bytes of a file to detect binary payloads (NUL bytes
// or a high ratio of non-printable control characters).
export function isBinaryBuffer(bytes: Uint8Array): boolean {
  const sampleLen = Math.min(bytes.length, 8192)
  if (sampleLen === 0) return false
  let suspicious = 0
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i]
    if (b === 0) return true
    if (b < 7 || (b > 13 && b < 32 && b !== 27)) {
      suspicious++
    }
  }
  return suspicious / sampleLen > 0.1
}

export async function readFileAsText(file: File): Promise<string> {
  const head = new Uint8Array(await file.slice(0, 8192).arrayBuffer())
  if (isBinaryBuffer(head)) {
    throw new Error("Binary file — unsupported for text extraction.")
  }
  const text = await file.text()
  return text
}

export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist")
  // Wire up the worker bundled with pdfjs-dist.
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString()

  const data = await file.arrayBuffer()
  const loadingTask = pdfjs.getDocument({ data })
  try {
    const doc = await loadingTask.promise
    const pages: string[] = []

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum)
      const textContent = await page.getTextContent()
      const pageText = textContent.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
      pages.push(`--- Page ${pageNum} ---\n${pageText}`)
    }

    return pages.join("\n\n").trim()
  } finally {
    await loadingTask.destroy()
  }
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
}

// Pure XML parser for WordprocessingML (`word/document.xml`) — extracts
// paragraphs, runs, tabs, and line breaks with zero external dependencies.
export function extractDocxXmlText(xml: string): string {
  const paragraphs: string[] = []
  for (const pMatch of xml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)) {
    const pBody = pMatch[1]
    let line = ""
    for (const token of pBody.matchAll(
      /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>/g,
    )) {
      if (token[1] !== undefined) {
        line += decodeXmlEntities(token[1])
      } else if (token[0].startsWith("<w:tab")) {
        line += "\t"
      } else if (token[0].startsWith("<w:br")) {
        line += "\n"
      }
    }
    const trimmed = line.trim()
    if (trimmed) paragraphs.push(trimmed)
  }
  return paragraphs.join("\n\n").trim()
}

export async function extractDocxText(file: File): Promise<string> {
  const JSZip = (await import("jszip")).default
  const zip = await JSZip.loadAsync(file)
  const docXml = zip.file("word/document.xml")
  if (!docXml) {
    throw new Error("Invalid .docx file (missing word/document.xml).")
  }
  const xml = await docXml.async("string")
  const text = extractDocxXmlText(xml)
  if (!text) {
    throw new Error("No readable text found in .docx document.")
  }
  return text
}

// Pure XML parser for DrawingML (`ppt/slides/slideN.xml`) — extracts text runs per paragraph.
export function extractPptxSlideXmlText(xml: string): string {
  const paragraphs: string[] = []
  for (const pMatch of xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)) {
    let line = ""
    for (const tMatch of pMatch[1].matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)) {
      line += decodeXmlEntities(tMatch[1])
    }
    const trimmed = line.trim()
    if (trimmed) paragraphs.push(trimmed)
  }
  return paragraphs.join("\n").trim()
}

export async function extractPptxText(file: File): Promise<string> {
  const JSZip = (await import("jszip")).default
  const zip = await JSZip.loadAsync(file)
  const slidePaths: { num: number; path: string }[] = []

  zip.forEach((relativePath, entry) => {
    if (entry.dir) return
    const match = relativePath.match(/^ppt\/slides\/slide(\d+)\.xml$/i)
    if (match) {
      slidePaths.push({ num: Number(match[1]), path: relativePath })
    }
  })

  if (slidePaths.length === 0) {
    throw new Error("Invalid .pptx file (no slides found).")
  }

  slidePaths.sort((a, b) => a.num - b.num)
  const slides: string[] = []
  for (const slide of slidePaths) {
    const entry = zip.file(slide.path)
    if (!entry) continue
    const xml = await entry.async("string")
    const text = extractPptxSlideXmlText(xml)
    if (text) {
      slides.push(`--- Slide ${slide.num} ---\n${text}`)
    }
  }

  if (slides.length === 0) {
    throw new Error("No readable text found in .pptx presentation.")
  }
  return slides.join("\n\n").trim()
}

export function isZip(file: File): boolean {
  return (
    file.type === "application/zip" ||
    file.type === "application/x-zip-compressed" ||
    getExtension(file.name) === "zip"
  )
}

// Folders / files we never want to pull out of an uploaded archive.
const ZIP_IGNORE = [
  "node_modules/", ".git/", "dist/", "build/", ".next/", "out/",
  ".cache/", "coverage/", "__pycache__/", ".venv/", "venv/",
  ".DS_Store", "package-lock.json", "pnpm-lock.yaml", "yarn.lock",
]

export type ZipEntry = { name: string; path: string; content: string }

// Extract readable text/code files from a zip. Binary, ignored, `.gitignore`-matched
// and oversized entries are skipped.
export async function extractZipTextFiles(file: File): Promise<ZipEntry[]> {
  const JSZip = (await import("jszip")).default
  const zip = await JSZip.loadAsync(file)
  const entries: ZipEntry[] = []

  // Detect a common top-level wrapper folder (standard in GitHub zipballs).
  const allPaths: string[] = []
  zip.forEach((relativePath, entry) => {
    if (!entry.dir) allPaths.push(relativePath)
  })
  const firstSegments = new Set(allPaths.map((p) => p.split("/")[0]))
  const stripPrefix =
    allPaths.length > 0 &&
    firstSegments.size === 1 &&
    allPaths.every((p) => p.includes("/"))
      ? `${allPaths[0].split("/")[0]}/`
      : ""

  // If a root `.gitignore` exists, parse its rules first.
  let gitignoreRules: GitignoreRule[] = []
  const gitignoreEntry = zip.file(`${stripPrefix}.gitignore`)
  if (gitignoreEntry) {
    try {
      gitignoreRules = parseGitignore(await gitignoreEntry.async("string"))
    } catch {
      // Ignore malformed .gitignore
    }
  }

  const tasks: Promise<void>[] = []
  zip.forEach((relativePath, entry) => {
    if (entry.dir) return
    const cleanPath = stripPrefix && relativePath.startsWith(stripPrefix)
      ? relativePath.slice(stripPrefix.length)
      : relativePath

    if (ZIP_IGNORE.some((ig) => cleanPath.includes(ig))) return
    if (cleanPath !== ".gitignore" && matchesGitignore(cleanPath, gitignoreRules)) {
      return
    }

    const ext = getExtension(cleanPath)
    const isText =
      TEXT_EXTENSIONS.has(ext) ||
      /(^|\/)(dockerfile|makefile|\.gitignore|\.env)/i.test(cleanPath)
    if (!isText) return

    tasks.push(
      (async () => {
        const content = await entry.async("string")
        // Skip huge single files (> ~200k chars) to stay responsive.
        if (content.length > 200_000) return
        const name = cleanPath.split("/").pop() || cleanPath
        entries.push({ name, path: cleanPath, content })
      })(),
    )
  })

  await Promise.all(tasks)
  return entries.sort((a, b) => a.path.localeCompare(b.path))
}

export type OcrLanguage = "eng" | "spa" | "ron" | "eng+spa" | "eng+ron"

export async function ocrImage(
  file: File,
  onProgress?: (progress: number) => void,
  lang: OcrLanguage = "eng",
): Promise<string> {
  const Tesseract = (await import("tesseract.js")).default
  const result = await Tesseract.recognize(file, lang, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text" && onProgress) {
        onProgress(m.progress)
      }
    },
  })
  return result.data.text.trim()
}
