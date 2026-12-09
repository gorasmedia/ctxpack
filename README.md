<div align="center">
  <img src="public/icon.svg" alt="ctxpack logo" width="64" height="64" />
  <h1>ctxpack</h1>
  <p>
    <strong>Pack code, folders, docs, or public GitHub repos into clean LLM context — directly in your browser.</strong>
  </p>

  <p>
    <a href="https://ctxpack.itonedev.com">
      <img src="https://img.shields.io/badge/Live-ctxpack.itonedev.com-0ea5e9?style=flat-square" alt="Live Demo" />
    </a>
    <a href="https://github.com/gorasmedia/ctxpack/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/gorasmedia/ctxpack/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-22c55e?style=flat-square" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/Cloudflare-Workers-f38020?style=flat-square&logo=cloudflare" alt="Cloudflare Workers" />
  </p>

  <p>
    <a href="https://ctxpack.itonedev.com">Try it live</a> ·
    <a href="docs/architecture.md">Architecture</a> ·
    <a href="CONTRIBUTING.md">Contributing</a> ·
    <a href="https://github.com/gorasmedia/ctxpack/issues">Issues</a>
  </p>
</div>

---

## Why ctxpack?

Not everyone wants an autonomous AI IDE deciding what gets sent to a model. **ctxpack** is built for developers who prefer working in web chats (ChatGPT, Claude, Gemini, DeepSeek, Qwen, Llama, or any other LLM) and want **full manual control** over the exact files, lines, and tokens included in their prompt.

- **100% client-side processing** — files, PDFs, DOCX, ZIPs, OCR, secret scanning, and BPE tokenization all run locally in your browser. Nothing is stored on a server.
- **Zero copy-paste friction** — drop a folder, upload an archive, or paste a public GitHub URL and get a clean, structured prompt in seconds.

## Features

| Area | Capabilities |
|---|---|
| **Ingestion** | Drag & drop files/folders, folder picker (`webkitdirectory`), `.zip`, `.pdf` (`pdfjs-dist`), `.docx` (`jszip`), images with on-demand OCR (`tesseract.js`), and direct public GitHub repo import (`owner/repo`, `owner/repo@branch`, or URL) |
| **Smart Filtering** | Automatic `.gitignore` parsing, skips `node_modules`/`.git`/build directories, binary byte detection, generated-file heuristics (lockfiles, minified bundles), search filter, and one-click extension toggles |
| **Security & Privacy** | Client-side secret scanner (OpenAI, Anthropic, Google, AWS, GitHub, Stripe, Slack, PEM private keys, `.env` secrets) with one-click `[REDACTED]` masking |
| **Output Formats** | **Markdown** (with dynamic backtick fences safe for nested `.md` files) and **XML** (`<context><file path="...">`), optional ASCII tree, whitespace minification, configurable line truncation (`100` / `200` / `500`), copy (`Ctrl/Cmd + Shift + C`), or download (`.md` / `.xml`) |
| **Token Budget** | Real `cl100k_base` BPE counting in a Web Worker (`gpt-tokenizer`), context-window tracking across major LLMs, and virtualized preview (`@tanstack/react-virtual`) |
| **i18n & Presets** | Full **English**, **Español**, and **Română** UI, localized prompt templates, custom saved templates (`localStorage`), and multilingual OCR |

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **UI**: Tailwind CSS 4, Radix UI primitives, Lucide icons, Sonner toasts
- **Processing**: `gpt-tokenizer` (Web Worker), `pdfjs-dist`, `jszip`, `tesseract.js`, `@tanstack/react-virtual`
- **Testing**: Vitest
- **Hosting**: Cloudflare Workers via `@opennextjs/cloudflare`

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
| `pnpm test` | Run Vitest unit test suite |
| `pnpm build` | Build standard Next.js production bundle |
| `pnpm cf:build` | Build Cloudflare Workers bundle (`@opennextjs/cloudflare`) |
| `pnpm preview` | Preview locally inside Cloudflare `workerd` runtime |
| `pnpm deploy` | Build and deploy to Cloudflare Workers |

## Deploying to Cloudflare Workers

```bash
npx wrangler login
pnpm deploy
```

For automated GitHub deployments in Cloudflare **Workers & Pages**:
- **Build command**: `pnpm run cf:build`
- **Deploy command**: `npx wrangler deploy`

> **Note on `/api/github`**: The only server route is a lightweight streaming proxy (`app/api/github/route.ts`) that fetches public archives from `codeload.github.com` (avoiding `api.github.com` shared-IP rate limits) with strict `owner/repo` validation and a 25 MB cap.

## Architecture

See [docs/architecture.md](docs/architecture.md) for the full pipeline diagram, module breakdown, and design decisions.

## License

[MIT](LICENSE)
