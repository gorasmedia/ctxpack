// Web Worker: counts BPE tokens off the main thread so large contexts
// don't block typing / scrolling. Falls back handled on the caller side.
import { encode } from "gpt-tokenizer"

type Req = { id: number; text: string }

self.onmessage = (e: MessageEvent<Req>) => {
  const { id, text } = e.data
  let tokens = 0
  try {
    tokens = encode(text).length
  } catch {
    // Rough fallback if encoding fails for any reason.
    tokens = Math.ceil(text.length / 4)
  }
  ;(self as unknown as Worker).postMessage({ id, tokens })
}
