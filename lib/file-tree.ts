import type { ExtractedFile } from "./file-extract"

export type FolderNode = {
  kind: "folder"
  name: string
  path: string
  children: FileTreeNode[]
  fileIds: string[]
  totalFiles: number
  selectedFiles: number
  totalTokens: number
}

export type FileLeafNode = {
  kind: "file"
  name: string
  path: string
  file: ExtractedFile
}

export type FileTreeNode = FolderNode | FileLeafNode

type MutableFolder = {
  name: string
  path: string
  folders: Map<string, MutableFolder>
  files: ExtractedFile[]
}

function finalizeFolder(dir: MutableFolder): FolderNode {
  const folderChildren = [...dir.folders.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(finalizeFolder)

  const fileChildren: FileLeafNode[] = [...dir.files]
    .sort((a, b) => (b.tokens ?? 0) - (a.tokens ?? 0))
    .map((file) => ({
      kind: "file",
      name: file.name,
      path: file.path || file.name,
      file,
    }))

  const fileIds: string[] = []
  let totalFiles = 0
  let selectedFiles = 0
  let totalTokens = 0

  for (const fc of folderChildren) {
    fileIds.push(...fc.fileIds)
    totalFiles += fc.totalFiles
    selectedFiles += fc.selectedFiles
    totalTokens += fc.totalTokens
  }
  for (const leaf of fileChildren) {
    if (leaf.file.status === "done") {
      fileIds.push(leaf.file.id)
      totalFiles++
      if (leaf.file.selected) selectedFiles++
    }
    totalTokens += leaf.file.tokens ?? 0
  }

  return {
    kind: "folder",
    name: dir.name,
    path: dir.path,
    children: [...folderChildren, ...fileChildren],
    fileIds,
    totalFiles,
    selectedFiles,
    totalTokens,
  }
}

export function buildInteractiveTree(files: ExtractedFile[]): FileTreeNode[] {
  const root: MutableFolder = {
    name: "",
    path: "",
    folders: new Map(),
    files: [],
  }

  for (const file of files) {
    const rawPath = (file.path || file.name).replace(/^\/+/, "")
    const segments = rawPath.split("/").filter(Boolean)
    if (segments.length <= 1) {
      root.files.push(file)
      continue
    }

    let current = root
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i]
      const nextPath = current.path ? `${current.path}/${seg}` : seg
      let child = current.folders.get(seg)
      if (!child) {
        child = { name: seg, path: nextPath, folders: new Map(), files: [] }
        current.folders.set(seg, child)
      }
      current = child
    }
    current.files.push(file)
  }

  return finalizeFolder(root).children
}
