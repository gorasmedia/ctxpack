export type SecretScanResult = {
  count: number
  types: string[]
}

type SecretRule = {
  name: string
  // Regex must have the global flag; if `valueGroup` is set, only that
  // capture group is redacted while keeping the prefix (e.g. `API_KEY=`).
  pattern: () => RegExp
  valueGroup?: number
}

const PLACEHOLDER_RE =
  /^(?:your[-_]?.*|changeme|example|placeholder|dummy|test[-_]?key|xxx+|\*+|\[redacted\]|<.*>)$/i

const SECRET_RULES: SecretRule[] = [
  {
    name: "Private Key",
    pattern: () =>
      /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
  },
  {
    name: "Anthropic API Key",
    pattern: () => /\bsk-ant-[a-zA-Z0-9_-]{20,}\b/g,
  },
  {
    name: "OpenAI API Key",
    pattern: () => /\bsk-(?:proj-|svcacct-)?[a-zA-Z0-9_-]{20,}\b/g,
  },
  {
    name: "Google API Key",
    pattern: () => /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    name: "AWS Access Key",
    pattern: () => /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    name: "GitHub Token",
    pattern: () => /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b/g,
  },
  {
    name: "Stripe Live Key",
    pattern: () => /\b(?:sk|rk)_live_[0-9a-zA-Z]{24,}\b/g,
  },
  {
    name: "Slack Token",
    pattern: () => /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
  },
  {
    name: "Env Secret",
    pattern: () =>
      /^(\s*(?:export\s+)?[A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|ACCESS_KEY|AUTH_KEY)[A-Z0-9_]*\s*=\s*)(["']?)([^\s"'#\r\n]{8,})\2/gm,
    valueGroup: 3,
  },
]

const REDACTED = "[REDACTED]"

export function scanSecrets(text: string): SecretScanResult {
  if (!text) return { count: 0, types: [] }

  let count = 0
  const types = new Set<string>()
  // Track already-matched spans so an env line containing `sk-...` isn't double-counted.
  const ranges: [number, number][] = []

  const overlaps = (start: number, end: number) =>
    ranges.some(([s, e]) => start < e && end > s)

  for (const rule of SECRET_RULES) {
    const re = rule.pattern()
    for (const match of text.matchAll(re)) {
      const idx = match.index ?? 0
      const full = match[0]
      if (rule.valueGroup) {
        const val = match[rule.valueGroup] ?? ""
        if (!val || PLACEHOLDER_RE.test(val)) continue
      }
      if (overlaps(idx, idx + full.length)) continue
      ranges.push([idx, idx + full.length])
      count++
      types.add(rule.name)
    }
  }

  return { count, types: [...types] }
}

export function redactSecrets(text: string): string {
  if (!text) return text

  let output = text
  for (const rule of SECRET_RULES) {
    const re = rule.pattern()
    if (rule.valueGroup) {
      output = output.replace(
        re,
        (full, prefix: string, quote: string, val: string) => {
          if (!val || PLACEHOLDER_RE.test(val)) return full
          return `${prefix}${quote}${REDACTED}${quote}`
        },
      )
    } else {
      output = output.replace(re, REDACTED)
    }
  }
  return output
}
