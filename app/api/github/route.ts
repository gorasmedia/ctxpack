import { NextResponse } from "next/server"
import { parseGitHubTarget } from "@/lib/github"

const MAX_ZIP_BYTES = 25 * 1024 * 1024 // 25 MB
const MAX_DIFF_BYTES = 5 * 1024 * 1024 // 5 MB

function buildRepoZipUrls(owner: string, repo: string, branch?: string): string[] {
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
  const parsed = parseGitHubTarget(rawRepo)

  if (!parsed) {
    return NextResponse.json(
      { error: "Invalid GitHub URL (supports repo, PR, commit, or owner/repo)." },
      { status: 400 },
    )
  }

  try {
    // Pull Request or Commit diff — fetched directly via GitHub's public `.diff` endpoint.
    if (parsed.kind === "pull" || parsed.kind === "commit") {
      const diffUrl =
        parsed.kind === "pull"
          ? `https://github.com/${parsed.owner}/${parsed.repo}/pull/${parsed.number}.diff`
          : `https://github.com/${parsed.owner}/${parsed.repo}/commit/${parsed.sha}.diff`

      const filename =
        parsed.kind === "pull"
          ? `${parsed.repo}-pr-${parsed.number}.diff`
          : `${parsed.repo}-${parsed.sha.slice(0, 7)}.diff`

      const upstream = await fetch(diffUrl, {
        headers: { "User-Agent": "ctxpack" },
        redirect: "follow",
        cache: "no-store",
      })

      if (!upstream.ok) {
        const status = upstream.status === 404 ? 404 : 502
        const msg =
          upstream.status === 404
            ? "Pull request or commit not found (must be public)."
            : `GitHub returned status ${upstream.status}.`
        return NextResponse.json({ error: msg }, { status })
      }

      const text = await upstream.text()
      if (text.length > MAX_DIFF_BYTES) {
        return NextResponse.json(
          { error: "Diff exceeds the 5 MB limit." },
          { status: 413 },
        )
      }

      return new NextResponse(text, {
        status: 200,
        headers: {
          "Content-Type": "text/x-diff; charset=utf-8",
          "X-Ctxpack-Kind": "diff",
          "X-Ctxpack-Filename": filename,
        },
      })
    }

    // Public repository archive
    const urls = buildRepoZipUrls(parsed.owner, parsed.repo, parsed.branch)
    let upstream: Response | null = null
    for (const url of urls) {
      const res = await fetch(url, {
        headers: { "User-Agent": "ctxpack" },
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

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${parsed.repo}.zip"`,
        "X-Ctxpack-Kind": "zip",
      },
    })
  } catch {
    return NextResponse.json(
      { error: "Could not reach GitHub. Check your network connection." },
      { status: 502 },
    )
  }
}
