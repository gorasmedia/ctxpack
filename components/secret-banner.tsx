"use client"

import { ShieldAlert, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/language-provider"
import { cn } from "@/lib/utils"

type SecretBannerProps = {
  count: number
  redacted: boolean
  onToggle: (redacted: boolean) => void
}

export function SecretBanner({ count, redacted, onToggle }: SecretBannerProps) {
  const { t } = useI18n()
  if (count <= 0) return null

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-border px-4 py-2.5",
        redacted ? "bg-chart-2/10" : "bg-destructive/10",
      )}
    >
      <div className="flex items-center gap-2 text-xs">
        {redacted ? (
          <ShieldCheck className="size-4 shrink-0 text-chart-2" />
        ) : (
          <ShieldAlert className="size-4 shrink-0 text-destructive" />
        )}
        <span className="text-foreground/90">
          {redacted
            ? t.preview.secretsRedacted(count)
            : t.preview.secretsDetected(count)}
        </span>
      </div>
      <Button
        type="button"
        variant={redacted ? "ghost" : "destructive"}
        size="sm"
        className="h-7 shrink-0 text-xs"
        onClick={() => onToggle(!redacted)}
      >
        {redacted ? t.preview.showOriginal : t.preview.redactSecrets}
      </Button>
    </div>
  )
}
