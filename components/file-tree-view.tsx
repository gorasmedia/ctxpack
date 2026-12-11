"use client"

import { useState } from "react"
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FileText,
  FileCode,
  FileImage,
  File as FileIcon,
  X,
  ScanText,
  Loader2,
  AlertCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useI18n } from "@/components/language-provider"
import { formatTokens } from "@/lib/file-analysis"
import type { ExtractedFile, FileCategory } from "@/lib/file-extract"
import type { FileTreeNode, FolderNode } from "@/lib/file-tree"
import { cn } from "@/lib/utils"

function MiniCategoryIcon({ category }: { category: FileCategory }) {
  const className = "size-3.5 shrink-0"
  if (category === "image") return <FileImage className={cn(className, "text-chart-2")} />
  if (category === "pdf") return <FileText className={cn(className, "text-chart-5")} />
  if (category === "docx") return <FileText className={cn(className, "text-chart-1")} />
  if (category === "pptx") return <FileText className={cn(className, "text-chart-3")} />
  if (category === "text") return <FileCode className={cn(className, "text-primary")} />
  return <FileIcon className={cn(className, "text-muted-foreground")} />
}

type FileTreeViewProps = {
  nodes: FileTreeNode[]
  totalSelectedTokens: number
  onToggle: (id: string) => void
  onToggleMany: (ids: string[], selected: boolean) => void
  onRemove: (id: string) => void
  onOcr: (id: string) => void
}

function FolderRow({
  node,
  depth,
  totalSelectedTokens,
  onToggle,
  onToggleMany,
  onRemove,
  onOcr,
}: {
  node: FolderNode
  depth: number
  totalSelectedTokens: number
  onToggle: (id: string) => void
  onToggleMany: (ids: string[], selected: boolean) => void
  onRemove: (id: string) => void
  onOcr: (id: string) => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(depth < 2)

  const allSelected =
    node.totalFiles > 0 && node.selectedFiles === node.totalFiles
  const someSelected = node.selectedFiles > 0 && !allSelected

  return (
    <li>
      <div
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-muted/50"
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
      >
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex size-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label={open ? `Collapse ${node.name}` : `Expand ${node.name}`}
        >
          {open ? (
            <ChevronDown className="size-3.5" />
          ) : (
            <ChevronRight className="size-3.5" />
          )}
        </button>

        <Checkbox
          checked={allSelected ? true : someSelected ? "indeterminate" : false}
          disabled={node.fileIds.length === 0}
          onCheckedChange={() => onToggleMany(node.fileIds, !allSelected)}
          aria-label={t.uploader.includeAria(node.path)}
        />

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          {open ? (
            <FolderOpen className="size-3.5 shrink-0 text-primary/80" />
          ) : (
            <Folder className="size-3.5 shrink-0 text-primary/80" />
          )}
          <span className="truncate text-xs font-medium text-foreground">
            {node.name}
          </span>
        </button>

        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
          {node.selectedFiles}/{node.totalFiles}
        </span>
        {node.totalTokens > 0 && (
          <span className="shrink-0 font-mono text-[11px] text-primary/80">
            {formatTokens(node.totalTokens)}
          </span>
        )}
      </div>

      {open && (
        <ul className="flex flex-col">
          {node.children.map((child) =>
            child.kind === "folder" ? (
              <FolderRow
                key={child.path}
                node={child}
                depth={depth + 1}
                totalSelectedTokens={totalSelectedTokens}
                onToggle={onToggle}
                onToggleMany={onToggleMany}
                onRemove={onRemove}
                onOcr={onOcr}
              />
            ) : (
              <LeafRow
                key={child.file.id}
                file={child.file}
                depth={depth + 1}
                totalSelectedTokens={totalSelectedTokens}
                onToggle={onToggle}
                onRemove={onRemove}
                onOcr={onOcr}
              />
            ),
          )}
        </ul>
      )}
    </li>
  )
}

function LeafRow({
  file,
  depth,
  totalSelectedTokens,
  onToggle,
  onRemove,
  onOcr,
}: {
  file: ExtractedFile
  depth: number
  totalSelectedTokens: number
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onOcr: (id: string) => void
}) {
  const { t } = useI18n()
  const share =
    file.selected && totalSelectedTokens > 0 && typeof file.tokens === "number"
      ? Math.round((file.tokens / totalSelectedTokens) * 100)
      : 0

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted/40",
          !file.selected && "opacity-50",
        )}
        style={{ paddingLeft: `${depth * 14 + 26}px` }}
      >
        <Checkbox
          checked={file.selected}
          onCheckedChange={() => onToggle(file.id)}
          disabled={file.status !== "done"}
          aria-label={t.uploader.includeAria(file.path || file.name)}
        />
        <MiniCategoryIcon category={file.category} />
        <span
          className="min-w-0 flex-1 truncate text-xs text-foreground"
          title={file.path || file.name}
        >
          {file.name}
        </span>

        {file.generated && (
          <span className="rounded bg-chart-3/20 px-1 py-0.5 text-[9px] font-medium uppercase text-chart-3">
            {t.uploader.generatedBadge}
          </span>
        )}

        {file.status === "extracting" && (
          <Loader2 className="size-3 shrink-0 animate-spin text-muted-foreground" />
        )}
        {file.status === "error" && (
          <AlertCircle
            className="size-3.5 shrink-0 text-destructive"
            aria-label={file.error || t.uploader.statusError}
          />
        )}

        {typeof file.tokens === "number" && (
          <span className="shrink-0 font-mono text-[11px] text-primary/80">
            {formatTokens(file.tokens)}
            {share >= 5 ? ` (${share}%)` : ""}
          </span>
        )}

        {file.category === "image" && file.status === "pending" && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-6 gap-1 px-2 text-[11px]"
            onClick={() => onOcr(file.id)}
          >
            <ScanText className="size-3" />
            OCR
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6 shrink-0 text-muted-foreground opacity-60 hover:text-destructive group-hover:opacity-100"
          onClick={() => onRemove(file.id)}
          aria-label={t.uploader.removeAria(file.path || file.name)}
        >
          <X className="size-3.5" />
        </Button>
      </div>
    </li>
  )
}

export function FileTreeView({
  nodes,
  totalSelectedTokens,
  onToggle,
  onToggleMany,
  onRemove,
  onOcr,
}: FileTreeViewProps) {
  return (
    <ul className="flex max-h-[420px] flex-col overflow-y-auto rounded-lg border border-border bg-card p-1.5">
      {nodes.map((node) =>
        node.kind === "folder" ? (
          <FolderRow
            key={node.path}
            node={node}
            depth={0}
            totalSelectedTokens={totalSelectedTokens}
            onToggle={onToggle}
            onToggleMany={onToggleMany}
            onRemove={onRemove}
            onOcr={onOcr}
          />
        ) : (
          <LeafRow
            key={node.file.id}
            file={node.file}
            depth={0}
            totalSelectedTokens={totalSelectedTokens}
            onToggle={onToggle}
            onRemove={onRemove}
            onOcr={onOcr}
          />
        ),
      )}
    </ul>
  )
}
