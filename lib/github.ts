export type ParsedGitHubRepo = {
  owner: string
  repo: string
  branch?: string
}

const SEGMENT_RE = /^[a-zA-Z0-9_.-]+$/
const BRANCH_RE = /^[a-zA-Z0-9_./-]+$/

// Accepts formats like:
// - "owner/repo"
// - "owner/repo@branch"
// - "https://github.com/owner/repo"
// - "https://github.com/owner/repo/tree/main"
export function parseGitHubRepoInput(input: string): ParsedGitHubRepo | null {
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

  return { owner, repo, branch }
}
