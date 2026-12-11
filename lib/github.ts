export type ParsedGitHubTarget =
  | { kind: "repo"; owner: string; repo: string; branch?: string }
  | { kind: "pull"; owner: string; repo: string; number: number }
  | { kind: "commit"; owner: string; repo: string; sha: string }

export type ParsedGitHubRepo = {
  owner: string
  repo: string
  branch?: string
}

const SEGMENT_RE = /^[a-zA-Z0-9_.-]+$/
const BRANCH_RE = /^[a-zA-Z0-9_./-]+$/
const SHA_RE = /^[0-9a-f]{7,40}$/i

// Accepts formats like:
// - "owner/repo" or "owner/repo@branch"
// - "https://github.com/owner/repo"
// - "https://github.com/owner/repo/tree/main"
// - "https://github.com/owner/repo/pull/123"
// - "https://github.com/owner/repo/commit/abc1234"
export function parseGitHubTarget(input: string): ParsedGitHubTarget | null {
  const trimmed = input.trim().replace(/\/+$/, "")
  if (!trimmed) return null

  let owner = ""
  let repo = ""
  let branch: string | undefined

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed)
      if (!/^(www\.)?github\.com$/i.test(url.hostname)) return null
      const parts = url.pathname.split("/").filter(Boolean)
      if (parts.length < 2) return null
      owner = parts[0]
      repo = parts[1].replace(/\.git$/i, "")

      if (!SEGMENT_RE.test(owner) || !SEGMENT_RE.test(repo)) return null
      if (owner === "." || owner === ".." || repo === "." || repo === "..") {
        return null
      }

      if (parts[2] === "pull" && parts[3] && /^\d+$/.test(parts[3])) {
        return { kind: "pull", owner, repo, number: Number(parts[3]) }
      }
      if (parts[2] === "commit" && parts[3] && SHA_RE.test(parts[3])) {
        return { kind: "commit", owner, repo, sha: parts[3] }
      }
      if (parts[2] === "tree" && parts.length >= 4) {
        branch = parts.slice(3).join("/")
      }
    } catch {
      return null
    }
  } else {
    const cleaned = trimmed.replace(/^github\.com\//i, "")
    const [repoPart, branchPart] = cleaned.split("@")
    const parts = repoPart.split("/").filter(Boolean)
    if (parts.length !== 2) return null
    owner = parts[0]
    repo = parts[1].replace(/\.git$/i, "")
    branch = branchPart?.trim() || undefined
  }

  if (!SEGMENT_RE.test(owner) || !SEGMENT_RE.test(repo)) return null
  if (owner === "." || owner === ".." || repo === "." || repo === "..") {
    return null
  }
  if (branch && (!BRANCH_RE.test(branch) || branch.includes(".."))) {
    return null
  }

  return { kind: "repo", owner, repo, branch }
}

// Backwards-compatible wrapper for repository-only callers.
export function parseGitHubRepoInput(input: string): ParsedGitHubRepo | null {
  const parsed = parseGitHubTarget(input)
  if (!parsed || parsed.kind !== "repo") return null
  return { owner: parsed.owner, repo: parsed.repo, branch: parsed.branch }
}
