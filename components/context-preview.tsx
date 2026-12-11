"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  Copy,
  Check,
  Download,
  FileStack,
  AlertTriangle,
  ListTree,
  Minimize2,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Braces,
  SplitSquareVertical,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ContextFormat } from "@/lib/build-context"
import { splitContextIntoChunks } from "@/lib/chunk-context"
import { MODEL_TARGETS, estimateInputCost, formatUsd, getModel } from "@/lib/models"
import { HighlightedContext } from "@/components/highlighted-context"
import { useI18n } from "@/components/language-provider"
import { useTokenCount } from "@/hooks/use-token-count"
import { cn } from "@/lib/utils"

type ContextPreviewProps = {
  context: string
  format: ContextFormat
  onFormatChange: (format: ContextFormat) => void
  secretCount: number
  redactSecrets: boolean
  onRedactSecretsChange: (value: boolean) => void
  modelId: string
  onModelChange: (id: string) => void
  includeTree: boolean
  onIncludeTreeChange: (value: boolean) => void
  minifyCode: boolean
  onMinifyCodeChange: (value: boolean) => void
  skeletonMode: boolean
  onSkeletonModeChange: (value: boolean) => void
  truncate: boolean
  onTruncateChange: (value: boolean) => void
  maxLines: number
  onMaxLinesChange: (lines: number) => void
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-mono text-sm font-semibold text-foreground">{value}</span>
      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
    </div>
  )
}

function OptionToggle({
  icon: Icon,
  label,
  checked,
  onChange,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <Icon className="size-3.5 text-muted-foreground" />
      <span className="text-xs text-foreground">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} className="ml-1 scale-90" />
    </label>
  )
}

export function ContextPreview({
  context,
  format,
  onFormatChange,
  secretCount,
  redactSecrets,
  onRedactSecretsChange,
  modelId,
  onModelChange,
  includeTree,
  onIncludeTreeChange,
  minifyCode,
  onMinifyCodeChange,
  skeletonMode,
  onSkeletonModeChange,
  truncate,
  onTruncateChange,
  maxLines,
  onMaxLinesChange,
}: ContextPreviewProps) {
  const { t, numberLocale } = useI18n()
  const [copied, setCopied] = useState(false)
  const [splitEnabled, setSplitEnabled] = useState(false)
  const [chunkChars, setChunkChars] = useState(30_000)
  const [copiedParts, setCopiedParts] = useState<Set<number>>(new Set())
  const isEmpty = context.trim().length === 0

  const chunks = useMemo(
    () => (splitEnabled ? splitContextIntoChunks(context, chunkChars) : []),
    [splitEnabled, context, chunkChars],
  )

  useEffect(() => {
    setCopiedParts(new Set())
  }, [context, chunkChars, splitEnabled])

  const copyText = useCallback(
    async (text: string) => {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const textarea = document.createElement("textarea")
        textarea.value = text
        textarea.style.position = "fixed"
        textarea.style.opacity = "0"
        document.body.appendChild(textarea)
        textarea.select()
        const ok = document.execCommand("copy")
        document.body.removeChild(textarea)
        if (!ok) throw new Error("Copy command failed")
      }
    },
    [],
  )

  const handleCopy = useCallback(async () => {
    if (isEmpty) return
    try {
      await copyText(context)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error(t.preview.copyError)
    }
  }, [context, copyText, isEmpty, t.preview.copyError])

  const handleCopyPart = useCallback(
    async (index: number) => {
      const part = chunks[index]
      if (!part) return
      try {
        await copyText(part)
        setCopiedParts((prev) => new Set(prev).add(index))
      } catch {
        toast.error(t.preview.copyError)
      }
    },
    [chunks, copyText, t.preview.copyError],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "c") {
        if (!isEmpty) {
          e.preventDefault()
          void handleCopy()
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [handleCopy, isEmpty])

  const handleDownload = () => {
    if (isEmpty) return
    const isXml = format === "xml"
    const blob = new Blob([context], {
      type: isXml ? "application/xml" : "text/markdown",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = isXml ? "context.xml" : "context.md"
    a.click()
    URL.revokeObjectURL(url)
  }

  const chars = context.length
  const words = context.trim() ? context.trim().split(/\s+/).length : 0
  const tokens = useTokenCount(context)

  const model = getModel(modelId)
  const estCost = estimateInputCost(tokens, model)
  const usage = model.contextWindow > 0 ? tokens / model.contextWindow : 0
  const overLimit = tokens > model.contextWindow
  const nearLimit = usage >= 0.8 && !overLimit

  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <FileStack className="size-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">{t.preview.title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={t.preview.formatLabel}
            className="flex items-center rounded-md border border-border bg-muted/40 p-0.5"
          >
            <button
              type="button"
              onClick={() => onFormatChange("markdown")}
              className={cn(
                "rounded px-2 py-1 font-mono text-[11px] font-medium transition-colors",
                format === "markdown"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              MD
            </button>
            <button
              type="button"
              onClick={() => onFormatChange("xml")}
              className={cn(
                "rounded px-2 py-1 font-mono text-[11px] font-medium transition-colors",
                format === "xml"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              XML
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={handleDownload}
            disabled={isEmpty}
          >
            <Download className="size-3.5" />
            {format === "xml" ? ".xml" : ".md"}
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={handleCopy}
            disabled={isEmpty}
            title={t.preview.copyShortcutTitle}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? t.preview.copied : t.preview.copy}
          </Button>
        </div>
      </div>

      {secretCount > 0 && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 border-b border-border px-4 py-2.5",
            redactSecrets ? "bg-chart-2/10" : "bg-destructive/10",
          )}
        >
          <div className="flex items-center gap-2 text-xs">
            {redactSecrets ? (
              <ShieldCheck className="size-4 shrink-0 text-chart-2" />
            ) : (
              <ShieldAlert className="size-4 shrink-0 text-destructive" />
            )}
            <span className="text-foreground/90">
              {redactSecrets
                ? t.preview.secretsRedacted(secretCount)
                : t.preview.secretsDetected(secretCount)}
            </span>
          </div>
          <Button
            type="button"
            variant={redactSecrets ? "ghost" : "destructive"}
            size="sm"
            className="h-7 shrink-0 text-xs"
            onClick={() => onRedactSecretsChange(!redactSecrets)}
          >
            {redactSecrets ? t.preview.showOriginal : t.preview.redactSecrets}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 border-b border-border px-4 py-3">
        <OptionToggle
          icon={ListTree}
          label={t.preview.fileTree}
          checked={includeTree}
          onChange={onIncludeTreeChange}
        />
        <OptionToggle
          icon={Minimize2}
          label={t.preview.minifyCode}
          checked={minifyCode}
          onChange={onMinifyCodeChange}
        />
        <OptionToggle
          icon={Braces}
          label={t.preview.skeletonMode}
          checked={skeletonMode}
          onChange={onSkeletonModeChange}
        />
        <div className="flex items-center gap-2">
          <OptionToggle
            icon={Scissors}
            label={t.preview.truncate}
            checked={truncate}
            onChange={onTruncateChange}
          />
          {truncate && (
            <Select
              value={String(maxLines)}
              onValueChange={(v) => onMaxLinesChange(Number(v))}
            >
              <SelectTrigger className="h-7 w-[104px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[100, 200, 500].map((n) => (
                  <SelectItem key={n} value={String(n)} className="text-xs">
                    {n} {t.preview.linesUnit}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="flex items-center gap-2">
          <OptionToggle
            icon={SplitSquareVertical}
            label={t.preview.splitChunks}
            checked={splitEnabled}
            onChange={setSplitEnabled}
          />
          {splitEnabled && (
            <Select
              value={String(chunkChars)}
              onValueChange={(v) => setChunkChars(Number(v))}
            >
              <SelectTrigger className="h-7 w-[88px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[15_000, 30_000, 60_000].map((n) => (
                  <SelectItem key={n} value={String(n)} className="text-xs">
                    {n / 1000}k ch
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {splitEnabled && chunks.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-muted/30 px-4 py-2.5">
          {chunks.map((_, idx) => {
            const done = copiedParts.has(idx)
            return (
              <Button
                key={idx}
                type="button"
                variant={done ? "secondary" : "outline"}
                size="sm"
                className={cn(
                  "h-7 gap-1.5 font-mono text-xs",
                  done && "border-chart-2/50 text-chart-2",
                )}
                onClick={() => handleCopyPart(idx)}
              >
                {done ? (
                  <Check className="size-3" />
                ) : (
                  <Copy className="size-3" />
                )}
                {t.preview.copyPart(idx + 1, chunks.length)}
              </Button>
            )
          })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 border-b border-border px-4 py-3 sm:grid-cols-4">
        <Stat label={t.preview.tokens} value={tokens.toLocaleString(numberLocale)} />
        <Stat label={t.preview.estCost} value={formatUsd(estCost)} />
        <Stat label={t.preview.words} value={words.toLocaleString(numberLocale)} />
        <Stat label={t.preview.characters} value={chars.toLocaleString(numberLocale)} />
      </div>

      <div className="flex flex-col gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t.preview.contextWindow}
          </span>
          <Select value={modelId} onValueChange={onModelChange}>
            <SelectTrigger className="h-7 w-[180px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODEL_TARGETS.map((m) => (
                <SelectItem key={m.id} value={m.id} className="text-xs">
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Progress
          value={Math.min(usage * 100, 100)}
          className={cn(
            "h-1.5",
            overLimit && "[&>div]:bg-destructive",
            nearLimit && "[&>div]:bg-chart-3",
          )}
        />
        <div className="flex items-center justify-between text-[11px]">
          <span
            className={cn(
              "font-mono",
              overLimit ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {tokens.toLocaleString(numberLocale)} / {model.contextWindow.toLocaleString(numberLocale)}
          </span>
          <span className="font-mono text-muted-foreground">
            {Math.round(usage * 100)}%
          </span>
        </div>
        {overLimit && (
          <p className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertTriangle className="size-3.5 shrink-0" />
            {t.preview.overLimit}
          </p>
        )}
        {nearLimit && (
          <p className="flex items-center gap-1.5 text-xs text-chart-3">
            <AlertTriangle className="size-3.5 shrink-0" />
            {t.preview.nearLimit(Math.round(usage * 100))}
          </p>
        )}
      </div>

      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-16 text-center">
          <FileStack className="size-8 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            {t.preview.emptyState}
          </p>
        </div>
      ) : (
        <div className="flex-1">
          <HighlightedContext context={context} />
        </div>
      )}
    </div>
  )
}
