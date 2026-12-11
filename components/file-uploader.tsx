"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import {
  Upload,
  FolderOpen,
  FileText,
  FileCode,
  FileImage,
  File as FileIcon,
  X,
  Loader2,
  ScanText,
  AlertCircle,
  CheckCircle2,
  Search,
  GitBranch,
  List,
  FolderTree,
  Link2,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FileTreeView } from "@/components/file-tree-view"
import { useI18n } from "@/components/language-provider"
import { isIgnoredPath, readDroppedEntries } from "@/lib/read-dropped-entries"
import { formatTokens } from "@/lib/file-analysis"
import { buildInteractiveTree } from "@/lib/file-tree"
import { cn } from "@/lib/utils"
import {
  type ExtractedFile,
  type FileCategory,
  type OcrLanguage,
  formatBytes,
  getExtension,
} from "@/lib/file-extract"

function CategoryIcon({ category }: { category: FileCategory }) {
  const className = "size-4 shrink-0"
  if (category === "image") return <FileImage className={cn(className, "text-chart-2")} />
  if (category === "pdf") return <FileText className={cn(className, "text-chart-5")} />
  if (category === "docx") return <FileText className={cn(className, "text-chart-1")} />
  if (category === "pptx") return <FileText className={cn(className, "text-chart-3")} />
  if (category === "text") return <FileCode className={cn(className, "text-primary")} />
  return <FileIcon className={cn(className, "text-muted-foreground")} />
}

function StatusBadge({ file }: { file: ExtractedFile }) {
  const { t, numberLocale } = useI18n()

  if (file.status === "extracting") {
    return (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="size-3 animate-spin" />
        {file.category === "image" ? t.uploader.statusOcr : t.uploader.statusProcessing}
      </span>
    )
  }
  if (file.status === "done") {
    return (
      <span className="flex items-center gap-1 text-xs text-chart-2">
        <CheckCircle2 className="size-3" />
        {file.content.length.toLocaleString(numberLocale)} {t.uploader.chars}
      </span>
    )
  }
  if (file.status === "error") {
    return (
      <span className="flex items-center gap-1 text-xs text-destructive">
        <AlertCircle className="size-3" />
        {t.uploader.statusError}
      </span>
    )
  }
  return <span className="text-xs text-muted-foreground">{t.uploader.statusWaiting}</span>
}

type FileUploaderProps = {
  files: ExtractedFile[]
  onAddFiles: (files: File[]) => void
  onImportGitHub: (repoInput: string) => Promise<boolean>
  lastRepo?: string
  shareFormat: string
  onRemove: (id: string) => void
  onClear: () => void
  onOcr: (id: string) => void
  ocrLang: OcrLanguage
  onOcrLangChange: (lang: OcrLanguage) => void
  onToggle: (id: string) => void
  onToggleMany: (ids: string[], selected: boolean) => void
  onToggleExtension: (ext: string, selected: boolean) => void
  onSelectAll: (selected: boolean) => void
  generatedCount: number
  onRemoveGenerated: () => void
}

const OCR_LANGUAGES: { value: OcrLanguage; label: string }[] = [
  { value: "eng", label: "English" },
  { value: "spa", label: "Español" },
  { value: "ron", label: "Română" },
  { value: "eng+spa", label: "EN + ES" },
  { value: "eng+ron", label: "EN + RO" },
]

export function FileUploader({
  files,
  onAddFiles,
  onImportGitHub,
  lastRepo,
  shareFormat,
  onRemove,
  onClear,
  onOcr,
  ocrLang,
  onOcrLangChange,
  onToggle,
  onToggleMany,
  onToggleExtension,
  onSelectAll,
  generatedCount,
  onRemoveGenerated,
}: FileUploaderProps) {
  const { t } = useI18n()
  const [dragActive, setDragActive] = useState(false)
  const [search, setSearch] = useState("")
  const [viewMode, setViewMode] = useState<"auto" | "list" | "tree">("auto")
  const [repoInput, setRepoInput] = useState("")
  const [importingRepo, setImportingRepo] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)

  const handleGitHubSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!repoInput.trim() || importingRepo) return
    setImportingRepo(true)
    try {
      const ok = await onImportGitHub(repoInput)
      if (ok) setRepoInput("")
    } finally {
      setImportingRepo(false)
    }
  }

  const handleShareRepo = async () => {
    if (!lastRepo) return
    const url = new URL(window.location.href)
    url.searchParams.set("repo", lastRepo)
    if (shareFormat === "xml") {
      url.searchParams.set("format", "xml")
    } else {
      url.searchParams.delete("format")
    }
    try {
      await navigator.clipboard.writeText(url.toString())
      toast.success(t.uploader.linkCopied)
    } catch {
      toast.error(t.preview.copyError)
    }
  }

  const hasFolders = useMemo(
    () => files.some((f) => (f.path || f.name).includes("/")),
    [files],
  )
  const effectiveView: "list" | "tree" =
    viewMode === "auto" ? (hasFolders && !search.trim() ? "tree" : "list") : viewMode

  const totalSelectedTokens = useMemo(
    () =>
      files.reduce(
        (sum, f) => sum + (f.selected && f.status === "done" ? (f.tokens ?? 0) : 0),
        0,
      ),
    [files],
  )

  // Group done files by extension so users can toggle entire file types (e.g. .svg, .json).
  const extensionGroups = useMemo(() => {
    const map = new Map<string, { total: number; selected: number }>()
    for (const f of files) {
      if (f.status !== "done") continue
      const ext = getExtension(f.name) || "other"
      const prev = map.get(ext) ?? { total: 0, selected: 0 }
      prev.total++
      if (f.selected) prev.selected++
      map.set(ext, prev)
    }
    return [...map.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 8)
  }, [files])

  // Show the heaviest files first so the user sees what to trim.
  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase()
    const base = q
      ? files.filter(
          (f) =>
            f.name.toLowerCase().includes(q) ||
            f.path.toLowerCase().includes(q),
        )
      : files
    return [...base].sort((a, b) => (b.tokens ?? 0) - (a.tokens ?? 0))
  }, [files, search])

  const treeNodes = useMemo(
    () => (effectiveView === "tree" ? buildInteractiveTree(filteredFiles) : []),
    [effectiveView, filteredFiles],
  )

  const hasImages = files.some((f) => f.category === "image")
  const doneCount = files.filter((f) => f.status === "done").length
  const selectedDoneCount = files.filter(
    (f) => f.status === "done" && f.selected,
  ).length
  const allSelected = doneCount > 0 && selectedDoneCount === doneCount

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      setDragActive(false)
      // Prefer the entries API so dropping a folder recurses into it.
      const fromEntries = await readDroppedEntries(e.dataTransfer.items)
      const dropped = fromEntries ?? Array.from(e.dataTransfer.files)
      if (dropped.length) onAddFiles(dropped)
    },
    [onAddFiles],
  )

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            fileInputRef.current?.click()
          }
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-8 text-center transition-colors hover:border-primary/60 hover:bg-muted/50",
          dragActive && "border-primary bg-primary/10",
        )}
      >
        <div className="flex size-11 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Upload className="size-5" />
        </div>
        <p className="text-sm font-medium text-foreground">
          {t.uploader.dropTitle}
        </p>
        <p className="text-xs text-muted-foreground">
          {t.uploader.dropSubtitle}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={(e) => {
              e.stopPropagation()
              fileInputRef.current?.click()
            }}
          >
            <Upload className="size-3.5" />
            {t.uploader.filesButton}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={(e) => {
              e.stopPropagation()
              folderInputRef.current?.click()
            }}
          >
            <FolderOpen className="size-3.5" />
            {t.uploader.folderButton}
          </Button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? [])
            if (selected.length) onAddFiles(selected)
            e.target.value = ""
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          webkitdirectory=""
          className="hidden"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []).filter((f) => {
              const rel =
                (f as File & { webkitRelativePath?: string })
                  .webkitRelativePath || f.name
              return !isIgnoredPath(rel)
            })
            if (selected.length) onAddFiles(selected)
            e.target.value = ""
          }}
        />
      </div>

      <form onSubmit={handleGitHubSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <GitBranch className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder={t.uploader.githubPlaceholder}
            className="h-8 pl-8 text-xs"
            disabled={importingRepo}
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          className="h-8 shrink-0 gap-1.5 text-xs"
          disabled={!repoInput.trim() || importingRepo}
        >
          {importingRepo && <Loader2 className="size-3.5 animate-spin" />}
          {importingRepo ? t.uploader.githubImporting : t.uploader.githubImport}
        </Button>
        {lastRepo && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 gap-1.5 text-xs"
            onClick={handleShareRepo}
            title={t.uploader.shareLink}
          >
            <Link2 className="size-3.5" />
            <span className="hidden sm:inline">{t.uploader.shareLink}</span>
          </Button>
        )}
      </form>

      {files.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t.uploader.inContext(selectedDoneCount, files.length)}
            </p>
            <div className="flex items-center gap-1">
              {hasFolders && (
                <div className="mr-1 flex items-center rounded-md border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("tree")}
                    title={t.uploader.viewTree}
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[11px] transition-colors",
                      effectiveView === "tree"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <FolderTree className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    title={t.uploader.viewList}
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[11px] transition-colors",
                      effectiveView === "list"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <List className="size-3.5" />
                  </button>
                </div>
              )}
              {hasImages && (
                <Select
                  value={ocrLang}
                  onValueChange={(v) => onOcrLangChange(v as OcrLanguage)}
                >
                  <SelectTrigger
                    className="h-7 w-[116px] text-xs"
                    aria-label={t.uploader.ocrLanguageLabel}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OCR_LANGUAGES.map((l) => (
                      <SelectItem key={l.value} value={l.value} className="text-xs">
                        OCR: {l.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {doneCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => onSelectAll(!allSelected)}
                >
                  {allSelected ? t.uploader.deselectAll : t.uploader.selectAll}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground hover:text-destructive"
                onClick={onClear}
              >
                {t.uploader.clearAll}
              </Button>
            </div>
          </div>

          {files.length >= 5 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.uploader.filterPlaceholder}
                className="h-8 pl-8 text-xs"
              />
            </div>
          )}

          {extensionGroups.length >= 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {extensionGroups.map(([ext, stats]) => {
                const allExtSelected = stats.selected === stats.total
                return (
                  <button
                    key={ext}
                    type="button"
                    onClick={() => onToggleExtension(ext, !allExtSelected)}
                    className={cn(
                      "rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors",
                      allExtSelected
                        ? "border-primary/50 bg-primary/10 text-primary"
                        : stats.selected > 0
                          ? "border-border bg-muted/60 text-foreground"
                          : "border-border bg-muted/20 text-muted-foreground line-through opacity-70",
                    )}
                  >
                    .{ext} ({stats.selected}/{stats.total})
                  </button>
                )
              })}
            </div>
          )}

          {generatedCount > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-chart-3/40 bg-chart-3/10 px-3 py-2">
              <p className="text-xs text-foreground/90">
                {t.uploader.generatedWarning(generatedCount)}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 shrink-0 text-xs"
                onClick={onRemoveGenerated}
              >
                {t.uploader.excludeButton}
              </Button>
            </div>
          )}

          {effectiveView === "tree" ? (
            <FileTreeView
              nodes={treeNodes}
              totalSelectedTokens={totalSelectedTokens}
              onToggle={onToggle}
              onToggleMany={onToggleMany}
              onRemove={onRemove}
              onOcr={onOcr}
            />
          ) : (
            <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
              {filteredFiles.map((file) => {
                const displayPath = file.path || file.name
                const share =
                  file.selected &&
                  totalSelectedTokens > 0 &&
                  typeof file.tokens === "number"
                    ? Math.round((file.tokens / totalSelectedTokens) * 100)
                    : 0
                return (
                  <li
                    key={file.id}
                    className={cn(
                      "relative overflow-hidden rounded-lg border border-border bg-card px-3 py-2.5 transition-opacity",
                      !file.selected && "opacity-50",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={file.selected}
                        onCheckedChange={() => onToggle(file.id)}
                        disabled={file.status !== "done"}
                        aria-label={t.uploader.includeAria(displayPath)}
                      />
                      <CategoryIcon category={file.category} />
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-sm font-medium text-foreground"
                          title={displayPath}
                        >
                          {displayPath}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {formatBytes(file.size)}
                          </span>
                          {typeof file.tokens === "number" && (
                            <>
                              <span className="text-muted-foreground/40">·</span>
                              <span className="font-mono text-xs text-primary/80">
                                {formatTokens(file.tokens)} {t.uploader.tok}
                                {share >= 5 ? ` (${share}%)` : ""}
                              </span>
                            </>
                          )}
                          {file.generated && (
                            <span className="rounded bg-chart-3/20 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-chart-3">
                              {t.uploader.generatedBadge}
                            </span>
                          )}
                          <span className="text-muted-foreground/40">·</span>
                          <StatusBadge file={file} />
                        </div>
                      </div>

                      {file.category === "image" && file.status === "pending" && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="h-7 gap-1.5 text-xs"
                          onClick={() => onOcr(file.id)}
                        >
                          <ScanText className="size-3.5" />
                          {t.uploader.extractText}
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => onRemove(file.id)}
                        aria-label={t.uploader.removeAria(displayPath)}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>

                    {share > 0 && (
                      <div
                        className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-primary/60 transition-all"
                        style={{ width: `${Math.min(share, 100)}%` }}
                      />
                    )}

                    {file.status === "extracting" &&
                      file.category === "image" &&
                      typeof file.progress === "number" && (
                        <Progress
                          value={Math.round(file.progress * 100)}
                          className="mt-2 h-1"
                        />
                      )}

                    {file.status === "error" && file.error && (
                      <p className="mt-1.5 text-xs text-destructive">{file.error}</p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
