import { NextResponse } from "next/server"
import { parseGitHubRepoInput } from "@/lib/github"

const MAX_ZIP_BYTES = 25 * 1024 * 1024 // 25 MB

function buildCandidateUrls(owner: string, repo: string, branch?: string): string[] {
  if (!branch) {
    // `codeload.github.com/.../zip/HEAD` resolves the default branch directly
    // without hitting api.github.com's 60 req/hr shared-IP rate limit.
    return [`https://codeload.github.com/${owner}/${repo}/zip/HEAD`]
  }
  const encoded = branch
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/")
  return [
    `https://codeload.github.com/${owner}/${repo}/zip/refs/heads/${encoded}`,
    `https://codeload.github.com/${owner}/${repo}/zip/refs/tags/${encoded}`,
  ]
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const rawRepo = searchParams.get("repo") ?? ""
  const parsed = parseGitHubRepoInput(rawRepo)

  if (!parsed) {
    return NextResponse.json(
      { error: "Invalid GitHub repository URL or owner/repo format." },
      { status: 400 },
    )
  }

  const urls = buildCandidateUrls(parsed.owner, parsed.repo, parsed.branch)

  try {
    let upstream: Response | null = null
    for (const url of urls) {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "ctxpack",
        },
        redirect: "follow",
        cache: "no-store",
      })
      upstream = res
      if (res.ok || res.status !== 404) break
    }

    if (!upstream || !upstream.ok) {
      const code = upstream?.status ?? 502
      const status = code === 404 ? 404 : 502
      const msg =
        code === 404
          ? "Repository or branch not found (must be public)."
          : code === 429 || code === 403
            ? "GitHub temporarily limited this request. Try again shortly."
            : `GitHub returned status ${code}.`
      return NextResponse.json({ error: msg }, { status })
    }

    const contentLength = Number(upstream.headers.get("content-length") ?? "0")
    if (contentLength > MAX_ZIP_BYTES) {
      return NextResponse.json(
        { error: "Repository archive exceeds the 25 MB limit." },
        { status: 413 },
      )
    }

    if (!upstream.body) {
      return NextResponse.json(
        { error: "Empty response from GitHub." },
        { status: 502 },
      )
    }

    // Stream directly so large archives don't consume Worker RAM.
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${parsed.repo}.zip"`,
      },
    })
  } catch {
    return NextResponse.json(
      { error: "Could not reach GitHub. Check your network connection." },
      { status: 502 },
    )
  }
}
