import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { buildContext, computeFenceDelimiter } from "../build-context"
import { splitContextIntoChunks } from "../chunk-context"
import { formatTokens, isProbablyGenerated } from "../file-analysis"
import {
  extractDocxXmlText,
  extractPptxSlideXmlText,
  isBinaryBuffer,
} from "../file-extract"
import { buildInteractiveTree } from "../file-tree"
import { parseGitHubRepoInput, parseGitHubTarget } from "../github"
import { matchesGitignore, parseGitignore } from "../gitignore"
import { DICTIONARIES, LOCALES, detectBrowserLocale } from "../i18n"
import { MODEL_TARGETS, estimateInputCost, formatUsd } from "../models"
import { isIgnoredPath } from "../read-dropped-entries"
import { redactSecrets, scanSecrets } from "../secret-scanner"
import { extractSkeleton } from "../skeleton"
import { getInstructionTemplates } from "../templates"
import type { ExtractedFile } from "../file-extract"

function makeFile(overrides: Partial<ExtractedFile> = {}): ExtractedFile {
  return {
    id: "1",
    name: "index.ts",
    path: "src/index.ts",
    size: 100,
    type: "text/plain",
    category: "text",
    content: "export const x = 1\n\nexport const y = 2",
    status: "done",
    selected: true,
    ...overrides,
  }
}

describe("computeFenceDelimiter", () => {
  it("uses 3 backticks when content has no backticks", () => {
    expect(computeFenceDelimiter("const a = 1")).toBe("```")
  })

  it("uses 4 backticks when content contains triple backticks", () => {
    expect(computeFenceDelimiter("```ts\nconst a = 1\n```")).toBe("````")
  })

  it("uses 5 backticks when content contains 4-backtick fences", () => {
    expect(computeFenceDelimiter("````md\n```ts\n```\n````")).toBe("`````")
  })
})

describe("buildContext", () => {
  it("returns empty string when instructions and usable files are empty", () => {
    expect(buildContext("   ", [])).toBe("")
    expect(
      buildContext("", [makeFile({ selected: false }), makeFile({ status: "error" })]),
    ).toBe("")
  })

  it("includes instructions, project tree, and file blocks", () => {
    const out = buildContext("Review this code.", [makeFile()])
    expect(out).toContain("# INSTRUCTIONS\n\nReview this code.")
    expect(out).toContain("# PROJECT STRUCTURE")
    expect(out).toContain("└── src")
    expect(out).toContain("└── index.ts")
    expect(out).toContain("# PROJECT FILES (1)")
    expect(out).toContain("## src/index.ts\n\n```ts\nexport const x = 1")
  })

  it("uses dynamic fences for markdown files containing triple backticks", () => {
    const mdFile = makeFile({
      name: "README.md",
      path: "README.md",
      content: "# Title\n\n```bash\npnpm dev\n```",
    })
    const out = buildContext("", [mdFile], { includeTree: false })
    expect(out).toContain("## README.md\n\n````markdown\n# Title")
    expect(out.endsWith("\n````")).toBe(true)
  })

  it("minifies blank lines and trailing spaces when minifyCode is enabled", () => {
    const f = makeFile({ content: "const a = 1   \n\n\nconst b = 2  " })
    const out = buildContext("", [f], { includeTree: false, minifyCode: true })
    expect(out).toContain("```ts\nconst a = 1\nconst b = 2\n```")
  })

  it("truncates long files when maxLinesPerFile is set", () => {
    const lines = Array.from({ length: 10 }, (_, i) => `line ${i + 1}`).join("\n")
    const out = buildContext("", [makeFile({ content: lines })], {
      includeTree: false,
      maxLinesPerFile: 3,
    })
    expect(out).toContain("line 1\nline 2\nline 3")
    expect(out).toContain("[... truncated: 7 lines omitted ...]")
  })
})

describe("file-analysis", () => {
  it("detects lockfiles, minified bundles, and ultra-long lines as generated", () => {
    expect(isProbablyGenerated("pnpm-lock.yaml", "lockfileVersion: 9")).toBe(true)
    expect(isProbablyGenerated("app.min.js", "var a=1;")).toBe(true)
    expect(isProbablyGenerated("bundle.js", "a".repeat(6000))).toBe(true)
    expect(isProbablyGenerated("index.ts", "export const ok = true\n")).toBe(false)
  })

  it("formats token counts cleanly", () => {
    expect(formatTokens(420)).toBe("420")
    expect(formatTokens(1500)).toBe("1.5k")
  })
})

describe("isBinaryBuffer", () => {
  it("accepts plain UTF-8 text", () => {
    const bytes = new TextEncoder().encode("Hello, ctxpack!\nLine 2\tindented.")
    expect(isBinaryBuffer(bytes)).toBe(false)
  })

  it("rejects buffers containing NUL bytes", () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x0a])
    expect(isBinaryBuffer(bytes)).toBe(true)
  })
})

describe("isIgnoredPath", () => {
  it("ignores noisy directories anywhere in the path", () => {
    expect(isIgnoredPath("project/node_modules/pkg/index.js")).toBe(true)
    expect(isIgnoredPath(".git/HEAD")).toBe(true)
    expect(isIgnoredPath("project/src/app/page.tsx")).toBe(false)
  })
})

describe("i18n", () => {
  it("detects browser locale with English fallback", () => {
    expect(detectBrowserLocale("es-ES")).toBe("es")
    expect(detectBrowserLocale("es-MX")).toBe("es")
    expect(detectBrowserLocale("ro-RO")).toBe("ro")
    expect(detectBrowserLocale("en-US")).toBe("en")
    expect(detectBrowserLocale("fr-FR")).toBe("en")
    expect(detectBrowserLocale(undefined)).toBe("en")
  })

  it("provides localized dictionaries and templates for all supported locales", () => {
    for (const loc of LOCALES) {
      const dict = DICTIONARIES[loc.code]
      expect(dict.header.subtitle.length).toBeGreaterThan(0)
      expect(dict.preview.title.length).toBeGreaterThan(0)
      const templates = getInstructionTemplates(loc.code)
      expect(templates.length).toBe(6)
      expect(templates.find((item) => item.id === "code-review")?.content.length).toBeGreaterThan(20)
    }
  })
})

describe("secret-scanner", () => {
  it("detects and redacts API keys and env secrets without double counting", () => {
    const fakeOpenAi = ["sk", "proj", "abc1234567890123456789012345"].join("-")
    const fakeAws = ["AKIA", "IOSFODNN7EXAMPLE"].join("")
    const sample = [
      `OPENAI_API_KEY=${fakeOpenAi}`,
      "DB_PASSWORD=super_secret_password_99",
      `AWS_KEY=${fakeAws}`,
      "EXAMPLE_API_KEY=your_api_key",
    ].join("\n")

    const scan = scanSecrets(sample)
    expect(scan.count).toBe(3)

    const redacted = redactSecrets(sample)
    expect(redacted).toContain("OPENAI_API_KEY=[REDACTED]")
    expect(redacted).toContain("DB_PASSWORD=[REDACTED]")
    expect(redacted).toContain("AWS_KEY=[REDACTED]")
    expect(redacted).toContain("EXAMPLE_API_KEY=your_api_key")
    expect(redacted).not.toContain(fakeOpenAi)
    expect(redacted).not.toContain("super_secret_password_99")
  })
})

describe("XML context export & redaction", () => {
  it("generates well-structured XML and redacts secrets when enabled", () => {
    const fakeStripe = ["sk", "live", "51Abcdefghijklmnopqrstuvwxyz12"].join("_")
    const f = makeFile({
      name: ".env",
      path: "config/.env",
      content: `STRIPE_SECRET_KEY=${fakeStripe}`,
    })
    const xml = buildContext("Check config", [f], {
      format: "xml",
      redactSecrets: true,
    })
    expect(xml).toContain("<context>")
    expect(xml).toContain("<instructions>\nCheck config\n</instructions>")
    expect(xml).toContain('<file path="config/.env">')
    expect(xml).toContain("STRIPE_SECRET_KEY=[REDACTED]")
    expect(xml).not.toContain(fakeStripe)
    expect(xml.endsWith("</context>")).toBe(true)
  })
})

describe("extractDocxXmlText", () => {
  it("extracts paragraphs, tabs, breaks, and decodes XML entities", () => {
    const xml = `
      <w:document><w:body>
        <w:p><w:r><w:t>Hello &amp; welcome</w:t></w:r><w:r><w:tab/><w:t>ctxpack</w:t></w:r></w:p>
        <w:p><w:r><w:t>Line 1</w:t><w:br/><w:t>Line 2 &lt;ok&gt;</w:t></w:r></w:p>
      </w:body></w:document>
    `
    expect(extractDocxXmlText(xml)).toBe(
      "Hello & welcome\tctxpack\n\nLine 1\nLine 2 <ok>",
    )
  })
})

describe("gitignore", () => {
  it("matches globs, directories, and negation rules", () => {
    const rules = parseGitignore(`
      # Comments
      *.log
      !important.log
      build/
      src/**/*.generated.ts
    `)
    expect(matchesGitignore("debug.log", rules)).toBe(true)
    expect(matchesGitignore("important.log", rules)).toBe(false)
    expect(matchesGitignore("build/output.js", rules)).toBe(true)
    expect(matchesGitignore("src/api/schema.generated.ts", rules)).toBe(true)
    expect(matchesGitignore("src/api/client.ts", rules)).toBe(false)
  })
})

describe("parseGitHubRepoInput", () => {
  it("parses valid URLs and owner/repo formats", () => {
    expect(parseGitHubRepoInput("vercel/next.js")).toEqual({
      owner: "vercel",
      repo: "next.js",
      branch: undefined,
    })
    expect(parseGitHubRepoInput("vercel/next.js@canary")).toEqual({
      owner: "vercel",
      repo: "next.js",
      branch: "canary",
    })
    expect(
      parseGitHubRepoInput("https://github.com/vercel/next.js/tree/canary/"),
    ).toEqual({
      owner: "vercel",
      repo: "next.js",
      branch: "canary",
    })
  })

  it("rejects non-GitHub hosts and traversal attempts", () => {
    expect(parseGitHubRepoInput("https://evil.com/owner/repo")).toBeNull()
    expect(parseGitHubRepoInput("../secret/repo")).toBeNull()
    expect(parseGitHubRepoInput("owner/repo@../main")).toBeNull()
    expect(parseGitHubRepoInput("")).toBeNull()
  })
})

describe("buildInteractiveTree", () => {
  it("groups nested files into folders with accurate counts and token totals", () => {
    const files = [
      makeFile({ id: "1", name: "a.ts", path: "src/a.ts", tokens: 300, selected: true }),
      makeFile({ id: "2", name: "b.ts", path: "src/utils/b.ts", tokens: 500, selected: false }),
      makeFile({ id: "3", name: "README.md", path: "README.md", tokens: 100, selected: true }),
    ]
    const tree = buildInteractiveTree(files)
    expect(tree).toHaveLength(2)
    expect(tree[0].kind).toBe("folder")
    if (tree[0].kind === "folder") {
      expect(tree[0].name).toBe("src")
      expect(tree[0].totalFiles).toBe(2)
      expect(tree[0].selectedFiles).toBe(1)
      expect(tree[0].totalTokens).toBe(800)
      expect(tree[0].fileIds).toEqual(["2", "1"])
    }
    expect(tree[1].kind).toBe("file")
  })
})

describe("cost estimation", () => {
  it("computes and formats USD input token cost", () => {
    const claude = MODEL_TARGETS.find((m) => m.id === "claude")!
    expect(estimateInputCost(100_000, claude)).toBeCloseTo(0.5)
    expect(formatUsd(0)).toBe("$0.00")
    expect(formatUsd(0.0002)).toBe("<$0.001")
    expect(formatUsd(0.0045)).toBe("$0.0045")
    expect(formatUsd(0.5)).toBe("$0.500")
  })
})

describe("parseGitHubTarget (PR & commit)", () => {
  it("parses pull request and commit URLs", () => {
    expect(
      parseGitHubTarget("https://github.com/vercel/next.js/pull/12345"),
    ).toEqual({
      kind: "pull",
      owner: "vercel",
      repo: "next.js",
      number: 12345,
    })
    expect(
      parseGitHubTarget("https://github.com/vercel/next.js/commit/a1b2c3d4"),
    ).toEqual({
      kind: "commit",
      owner: "vercel",
      repo: "next.js",
      sha: "a1b2c3d4",
    })
  })
})

describe("extractSkeleton", () => {
  it("keeps imports, types, and signatures while collapsing function bodies", () => {
    const bigTs = [
      'import { foo } from "./foo"',
      "export interface User {",
      "  id: string",
      "  name: string",
      "}",
      "export function compute(u: User): number {",
      ...Array.from({ length: 30 }, (_, i) => `  const v${i} = ${i} * 2`),
      "  return 42",
      "}",
    ].join("\n")

    const skel = extractSkeleton(bigTs, "user.ts")
    expect(skel).toContain('import { foo } from "./foo"')
    expect(skel).toContain("export interface User")
    expect(skel).toContain("export function compute(u: User): number { /* ... */ }")
    expect(skel).not.toContain("const v15")
  })
})

describe("splitContextIntoChunks", () => {
  it("splits large contexts cleanly with Part headers", () => {
    const doc = [
      "# PROJECT FILES (3)",
      "## a.ts\n\n" + "a".repeat(80),
      "## b.ts\n\n" + "b".repeat(80),
      "## c.ts\n\n" + "c".repeat(80),
    ].join("\n\n")

    const parts = splitContextIntoChunks(doc, 140)
    expect(parts.length).toBeGreaterThanOrEqual(2)
    expect(parts[0]).toContain(`[Part 1/${parts.length}`)
    expect(parts[parts.length - 1]).toContain(`[Part ${parts.length}/${parts.length}`)
  })
})

describe("extractPptxSlideXmlText", () => {
  it("extracts DrawingML paragraphs and decodes entities", () => {
    const xml = `
      <p:sld><p:cSld><p:spTree><p:sp><p:txBody>
        <a:p><a:r><a:t>Slide Title &amp; Overview</a:t></a:r></a:p>
        <a:p><a:r><a:t>Point 1</a:t></a:r></a:p>
      </p:txBody></p:sp></p:spTree></p:cSld></p:sld>
    `
    expect(extractPptxSlideXmlText(xml)).toBe("Slide Title & Overview\nPoint 1")
  })
})

describe("CLI (bin/ctxpack.mjs)", () => {
  it("packs a directory with .gitignore filtering, XML format, and secret redaction", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ctxpack-cli-"))
    try {
      const fakeKey = ["sk", "proj", "xyz1234567890123456789012345"].join("-")
      fs.writeFileSync(path.join(tmpDir, ".gitignore"), "ignored.log\n")
      fs.writeFileSync(path.join(tmpDir, "ignored.log"), "should not appear")
      fs.writeFileSync(
        path.join(tmpDir, "app.ts"),
        `export const key = "${fakeKey}"\nexport const ok = true\n`,
      )

      const stdout = execFileSync(
        process.execPath,
        [path.resolve("bin/ctxpack.mjs"), tmpDir, "--xml", "--redact"],
        { encoding: "utf8" },
      )

      expect(stdout).toContain("<context>")
      expect(stdout).toContain('<file path="app.ts">')
      expect(stdout).toContain("[REDACTED]")
      expect(stdout).not.toContain(fakeKey)
      expect(stdout).not.toContain("should not appear")
      expect(stdout).not.toContain('path="ignored.log"')
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })
})
