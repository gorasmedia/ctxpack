"use client"

import { Check, Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/language-provider"
import { cn } from "@/lib/utils"

type ChunkCopyBarProps = {
  total: number
  copiedParts: Set<number>
  onCopyPart: (index: number) => void
}

export function ChunkCopyBar({
  total,
  copiedParts,
  onCopyPart,
}: ChunkCopyBarProps) {
  const { t } = useI18n()
  if (total <= 1) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-muted/30 px-4 py-2.5">
      {Array.from({ length: total }, (_, idx) => {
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
            onClick={() => onCopyPart(idx)}
          >
            {done ? <Check className="size-3" /> : <Copy className="size-3" />}
            {t.preview.copyPart(idx + 1, total)}
          </Button>
        )
      })}
    </div>
  )
}
