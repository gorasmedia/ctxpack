"use client"

import { useEffect, useRef, useState } from "react"
import { countTokens as countTokensSync } from "@/lib/build-context"

// Counts tokens off the main thread via a Web Worker. Small contexts are
// counted synchronously (worker round-trip isn't worth it); large ones are
// offloaded so typing and scrolling stay smooth.
const OFFLOAD_THRESHOLD = 20_000 // chars

export function useTokenCount(text: string): number {
  const [tokens, setTokens] = useState(() =>
    text.length < OFFLOAD_THRESHOLD ? countTokensSync(text) : 0,
  )
  const workerRef = useRef<Worker | null>(null)
  const reqId = useRef(0)

  // Lazily create the worker once, on the client only.
  useEffect(() => {
    if (typeof Worker === "undefined") return
    const worker = new Worker(
      new URL("../lib/token-worker.ts", import.meta.url),
      { type: "module" },
    )
    worker.onmessage = (e: MessageEvent<{ id: number; tokens: number }>) => {
      // Ignore stale responses from superseded requests.
      if (e.data.id === reqId.current) setTokens(e.data.tokens)
    }
    workerRef.current = worker
    return () => worker.terminate()
  }, [])

  useEffect(() => {
    // Small inputs: count inline for instant feedback.
    if (text.length < OFFLOAD_THRESHOLD) {
      setTokens(countTokensSync(text))
      return
    }
    // Large inputs: offload to the worker if we have one.
    const worker = workerRef.current
    if (!worker) {
      setTokens(countTokensSync(text))
      return
    }
    const id = ++reqId.current
    worker.postMessage({ id, text })
  }, [text])

  return tokens
}
