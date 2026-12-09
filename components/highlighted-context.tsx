"use client"

import { useMemo, useRef } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { cn } from "@/lib/utils"

type LineKind = "h1" | "h2" | "fence" | "divider" | "code" | "text"

function classify(line: string, fenceLen: number): { kind: LineKind; nextFenceLen: number } {
  const fenceMatch = line.match(/^(`{3,})(.*)$/)
  if (fenceLen === 0 && fenceMatch) {
    return { kind: "fence", nextFenceLen: fenceMatch[1].length }
  }
  if (fenceLen > 0) {
    if (fenceMatch && fenceMatch[1].length >= fenceLen && fenceMatch[2].trim() === "") {
      return { kind: "fence", nextFenceLen: 0 }
    }
    return { kind: "code", nextFenceLen: fenceLen }
  }
  if (line.startsWith("# ")) return { kind: "h1", nextFenceLen: 0 }
  if (line.startsWith("## ")) return { kind: "h2", nextFenceLen: 0 }
  if (line.trim() === "---") return { kind: "divider", nextFenceLen: 0 }
  return { kind: "text", nextFenceLen: 0 }
}

const KIND_CLASS: Record<LineKind, string> = {
  h1: "text-primary font-semibold",
  h2: "text-accent-foreground font-medium",
  fence: "text-muted-foreground",
  divider: "text-border",
  code: "text-foreground/90",
  text: "text-foreground/80",
}

// Approx line height in px (font-size 13px, leading-relaxed ~1.625).
const LINE_HEIGHT = 21

export function HighlightedContext({ context }: { context: string }) {
  const parentRef = useRef<HTMLDivElement>(null)

  // Pre-classify every line once. This is cheap even for large files
  // because it's a single linear pass with no DOM work.
  const lines = useMemo(() => {
    const out: { text: string; kind: LineKind }[] = []
    let fenceLen = 0
    for (const raw of context.split("\n")) {
      const { kind, nextFenceLen } = classify(raw, fenceLen)
      fenceLen = nextFenceLen
      out.push({ text: raw, kind })
    }
    return out
  }, [context])

  // Virtualize with dynamic row measurement so wrapped long lines never overlap.
  const virtualizer = useVirtualizer({
    count: lines.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => LINE_HEIGHT,
    overscan: 20,
  })

  return (
    <div
      ref={parentRef}
      className="h-[380px] overflow-auto px-4 py-4 font-mono text-[13px] leading-relaxed"
    >
      <div
        style={{ height: virtualizer.getTotalSize(), position: "relative" }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const line = lines[item.index]
          return (
            <div
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              className={cn(
                "absolute left-0 top-0 w-full whitespace-pre-wrap break-words",
                KIND_CLASS[line.kind],
              )}
              style={{ transform: `translateY(${item.start}px)` }}
            >
              {line.text || "\u00A0"}
            </div>
          )
        })}
      </div>
    </div>
  )
}
