export type ModelTarget = {
  id: string
  label: string
  contextWindow: number
  // Approximate USD per 1M input tokens (standard API pricing).
  inputPricePer1M: number
}

// Approximate context windows and input pricing for current flagship models.
export const MODEL_TARGETS: ModelTarget[] = [
  { id: "gpt-6", label: "OpenAI GPT-6.2 Astra", contextWindow: 1_050_000, inputPricePer1M: 2.5 },
  { id: "claude", label: "Anthropic Claude Opus 5.5", contextWindow: 1_000_000, inputPricePer1M: 5.0 },
  { id: "gemini", label: "Google Gemini 4 Argon", contextWindow: 1_048_576, inputPricePer1M: 1.25 },
  { id: "llama", label: "Meta Llama 4 Scout", contextWindow: 10_000_000, inputPricePer1M: 0.2 },
  { id: "deepseek", label: "DeepSeek V4 Pro", contextWindow: 1_000_000, inputPricePer1M: 0.27 },
  { id: "qwen", label: "Alibaba Qwen3.8-Max", contextWindow: 1_000_000, inputPricePer1M: 0.4 },
]

export function getModel(id: string): ModelTarget {
  return MODEL_TARGETS.find((m) => m.id === id) ?? MODEL_TARGETS[0]
}

export function estimateInputCost(tokens: number, model: ModelTarget): number {
  if (tokens <= 0 || model.inputPricePer1M <= 0) return 0
  return (tokens / 1_000_000) * model.inputPricePer1M
}

export function formatUsd(cost: number): string {
  if (cost <= 0) return "$0.00"
  if (cost < 0.001) return "<$0.001"
  if (cost < 0.01) return `$${cost.toFixed(4)}`
  return `$${cost.toFixed(3)}`
}
