// Recursively walk dropped DataTransferItems so dropping a whole folder
// yields all its files (with their relative paths preserved), not just the
// top level. Falls back to flat files when the entries API is unavailable.

type FileSystemEntryLike = {
  isFile: boolean
  isDirectory: boolean
  fullPath: string
  file?: (cb: (file: File) => void, err: (e: unknown) => void) => void
  createReader?: () => {
    readEntries: (
      cb: (entries: FileSystemEntryLike[]) => void,
      err: (e: unknown) => void,
    ) => void
  }
}

// Skip noisy directories we never want to pull from a dropped folder.
export const IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "out",
  ".cache",
  "coverage",
  "__pycache__",
  ".venv",
  "venv",
])

export function isIgnoredPath(path: string): boolean {
  return path.split("/").some((segment) => IGNORE_DIRS.has(segment))
}

function getFile(entry: FileSystemEntryLike): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file?.((file) => {
      // Preserve the folder-relative path for the file tree.
      Object.defineProperty(file, "webkitRelativePath", {
        value: entry.fullPath.replace(/^\//, ""),
        configurable: true,
      })
      resolve(file)
    }, reject)
  })
}

function readDir(entry: FileSystemEntryLike): Promise<FileSystemEntryLike[]> {
  return new Promise((resolve, reject) => {
    const reader = entry.createReader?.()
    if (!reader) return resolve([])
    const all: FileSystemEntryLike[] = []
    const readBatch = () => {
      reader.readEntries((batch) => {
        if (batch.length === 0) return resolve(all)
        all.push(...batch)
        readBatch() // readEntries returns in chunks; keep going until empty.
      }, reject)
    }
    readBatch()
  })
}

async function walk(entry: FileSystemEntryLike): Promise<File[]> {
  if (entry.isFile) {
    try {
      return [await getFile(entry)]
    } catch {
      return []
    }
  }
  if (entry.isDirectory) {
    const name = entry.fullPath.split("/").filter(Boolean).pop() ?? ""
    if (IGNORE_DIRS.has(name)) return []
    const children = await readDir(entry)
    const nested = await Promise.all(children.map(walk))
    return nested.flat()
  }
  return []
}

// Returns null when the entries API isn't supported so the caller can
// fall back to e.dataTransfer.files.
export async function readDroppedEntries(
  items: DataTransferItemList,
): Promise<File[] | null> {
  const entries: FileSystemEntryLike[] = []
  for (const item of Array.from(items)) {
    const getAsEntry = (
      item as DataTransferItem & {
        webkitGetAsEntry?: () => FileSystemEntryLike | null
      }
    ).webkitGetAsEntry
    if (typeof getAsEntry !== "function") return null
    const entry = getAsEntry.call(item)
    if (entry) entries.push(entry)
  }
  if (entries.length === 0) return null
  const files = await Promise.all(entries.map(walk))
  return files.flat()
}
