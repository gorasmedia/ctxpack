<div align="center">
  <img src="public/icon.svg" alt="ctxpack logo" width="64" height="64" />
  <h1>ctxpack</h1>
  <p>
    <strong>Pack code, folders, docs, or public GitHub repos & PRs into clean LLM context — in your browser or terminal.</strong>
  </p>

  <p>
    <a href="https://ctxpack.itonedev.com">
      <img src="https://img.shields.io/badge/Live-ctxpack.itonedev.com-0ea5e9?style=flat-square" alt="Live Demo" />
    </a>
    <a href="https://github.com/gorasmedia/ctxpack/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/gorasmedia/ctxpack/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" />
    </a>
    <img src="https://img.shields.io/badge/Version-1.0.0-6366f1?style=flat-square" alt="Version 1.0.0" />
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-22c55e?style=flat-square" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  </p>

  <p>
    <a href="https://ctxpack.itonedev.com">Try it live</a> ·
    <a href="#cli-usage">CLI</a> ·
    <a href="docs/architecture.md">Architecture</a> ·
    <a href="CONTRIBUTING.md">Contributing</a> ·
    <a href="https://github.com/gorasmedia/ctxpack/issues">Issues</a>
  </p>
</div>

---

## Why ctxpack?

Not everyone wants an autonomous AI IDE deciding what gets sent to a model. **ctxpack** is built for developers who prefer working in web chats (ChatGPT, Claude, Gemini, DeepSeek, Qwen, Llama, or any other LLM) and want **full manual control** over the exact files, lines, and tokens included in their prompt.

- **100% client-side processing** — files, PDFs, DOCX, PPTX, ZIPs, OCR, secret scanning, and BPE tokenization all run locally in your browser. Nothing is stored on a server.
- **Zero copy-paste friction** — drop a folder, upload an archive, or paste a public GitHub repo / PR / commit URL and get a clean, structured prompt in seconds.

## Features

| Area | Capabilities |
|---|---|
| **Ingestion** | Drag & drop files/folders, folder picker (`webkitdirectory`), `.zip`, `.pdf` (`pdfjs-dist`), `.docx` & `.pptx` (`jszip`), images with on-demand OCR (`tesseract.js`), and direct GitHub import for public repos (`owner/repo`, `owner/repo@branch`), Pull Requests (`.../pull/123`), and commits (`.../commit/<sha>`) |
| **Smart Filtering** | Interactive **folder tree** with directory-level checkboxes + flat list view, automatic `.gitignore` parsing, skips `node_modules`/`.git`/build directories, binary byte detection, generated-file heuristics (lockfiles, minified bundles), search filter, and one-click extension toggles |
| **Security & Privacy** | Client-side secret scanner (OpenAI, Anthropic, Google, AWS, GitHub, Stripe, Slack, PEM private keys, `.env` secrets) with one-click `[REDACTED]` masking |
| **Smart Output** | **Markdown** (dynamic backtick fences safe for nested `.md` files) and **XML** (`<context><file path="...">`), **Skeleton mode** (signatures/types only for ~70–85% token reduction), **Auto-chunking** (`Copy 1/N..N/N`), optional ASCII tree, whitespace minification, configurable line truncation (`100` / `200` / `500`), copy (`Ctrl/Cmd + Shift + C`), or download (`.md` / `.xml`) |
| **Token & Cost Budget** | Real `cl100k_base` BPE counting in a Web Worker (`gpt-tokenizer`), per-file token share bars, estimated input cost (`$ USD`) across major LLMs, and virtualized preview (`@tanstack/react-virtual`) |
| **Workflow & UX** | URL deep linking (`?repo=owner/repo&format=xml`), IndexedDB local session persistence across refreshes, Light/Dark theme toggle, **English / Español / Română** UI, localized + custom saved prompt templates, and zero-dependency CLI (`bin/ctxpack.mjs`) |

## CLI Usage

Run `ctxpack` directly from your terminal on any local directory (requires Node 22+, zero extra dependencies):

```bash
# Output Markdown to stdout (pipe straight to clipboard)
node bin/ctxpack.mjs . --redact | pbcopy

# Output XML with Skeleton compression and stats
node bin/ctxpack.mjs ./src --xml --skeleton --redact --stats -o context.xml

# See all flags
node bin/ctxpack.mjs --help
```

Supported flags: `--xml`, `--redact`, `--skeleton`, `--minify`, `--max-lines <N>`, `--no-tree`, `--include-generated`, `-i <instructions>`, `-o <file>`, `--stats`.

## URL Deep Linking

Share direct links that pre-load any public repository:

```text
https://ctxpack.itonedev.com/?repo=gorasmedia/ctxpack&format=xml
```

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **UI**: Tailwind CSS 4, Radix UI primitives, Lucide icons, Sonner toasts
- **Processing**: `gpt-tokenizer` (Web Worker), `pdfjs-dist`, `jszip`, `tesseract.js`, `@tanstack/react-virtual`
- **Testing**: Vitest

## Getting Started

Requires **Node.js 22+** and **pnpm**.

```bash
git clone https://github.com/gorasmedia/ctxpack.git
cd ctxpack
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start Next.js dev server |
| `pnpm typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `pnpm test` | Run Vitest unit & CLI test suite |
| `pnpm build` | Build production bundle |
| `pnpm start` | Start production server |

## Architecture

See [docs/architecture.md](docs/architecture.md) for the full pipeline diagram, module breakdown, and design decisions.

## License

[MIT](LICENSE)
