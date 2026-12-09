export type ModelTarget = {
  id: string
  label: string
  contextWindow: number
}

// Approximate context windows for current flagship models (input tokens).
export const MODEL_TARGETS: ModelTarget[] = [
  { id: "gpt-6", label: "OpenAI GPT-6.2 Astra", contextWindow: 1_050_000 },
  { id: "claude", label: "Anthropic Claude Opus 5.5", contextWindow: 1_000_000 },
  { id: "gemini", label: "Google Gemini 4 Argon", contextWindow: 1_048_576 },
  { id: "llama", label: "Meta Llama 4 Scout", contextWindow: 10_000_000 },
  { id: "deepseek", label: "DeepSeek V4 Pro", contextWindow: 1_000_000 },
  { id: "qwen", label: "Alibaba Qwen3.8-Max", contextWindow: 1_000_000 },
]

export function getModel(id: string): ModelTarget {
  return MODEL_TARGETS.find((m) => m.id === id) ?? MODEL_TARGETS[0]
}
