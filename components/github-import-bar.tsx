"use client"

import { useState } from "react"
import { GitBranch, Link2, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/components/language-provider"

type GitHubImportBarProps = {
  onImport: (repoInput: string) => Promise<boolean>
  lastRepo?: string
  shareFormat: string
}

export function GitHubImportBar({
  onImport,
  lastRepo,
  shareFormat,
}: GitHubImportBarProps) {
  const { t } = useI18n()
  const [repoInput, setRepoInput] = useState("")
  const [importing, setImporting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!repoInput.trim() || importing) return
    setImporting(true)
    try {
      const ok = await onImport(repoInput)
      if (ok) setRepoInput("")
    } finally {
      setImporting(false)
    }
  }

  const handleShare = async () => {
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

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <div className="relative flex-1">
        <GitBranch className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={repoInput}
          onChange={(e) => setRepoInput(e.target.value)}
          placeholder={t.uploader.githubPlaceholder}
          className="h-8 pl-8 text-xs"
          disabled={importing}
        />
      </div>
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        className="h-8 shrink-0 gap-1.5 text-xs"
        disabled={!repoInput.trim() || importing}
      >
        {importing && <Loader2 className="size-3.5 animate-spin" />}
        {importing ? t.uploader.githubImporting : t.uploader.githubImport}
      </Button>
      {lastRepo && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 gap-1.5 text-xs"
          onClick={handleShare}
          title={t.uploader.shareLink}
        >
          <Link2 className="size-3.5" />
          <span className="hidden sm:inline">{t.uploader.shareLink}</span>
        </Button>
      )}
    </form>
  )
}
