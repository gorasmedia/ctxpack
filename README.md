# ctxpack

Pack local files, folders, archives, documents, or public GitHub repos into a single Markdown or XML prompt for LLMs — directly in the browser.

**Live:** https://ctxpack.itonedev.com

Everything runs client-side (file reading, PDF/DOCX/ZIP extraction, OCR, secret scanning, and BPE tokenization). The only server route is `/api/github`, a thin streaming proxy to fetch public GitHub zipballs without CORS issues.

## What it does

- **Input**: drag & drop files or folders, folder picker (`webkitdirectory`), `.zip` archives, `.pdf` (`pdfjs-dist`), `.docx` (`jszip`), images with on-demand OCR (`tesseract.js`), or public GitHub repos (`owner/repo`, `owner/repo@branch`, or full URL).
- **Noise filtering**: parses `.gitignore` automatically, skips `node_modules`/`.git`/build dirs, rejects binary files by inspecting leading bytes, flags lockfiles & minified bundles as generated (deselected by default), and lets you toggle files by extension.
- **Secret guard**: scans selected content for API keys (OpenAI, Anthropic, Google, AWS, GitHub, Stripe, Slack), PEM private keys, and `.env` secrets, with one-click `[REDACTED]` masking.
- **Output**:
  - **Markdown** with dynamic code fences (safe when packing `.md` files that already contain triple backticks) or **XML** (`<context><file path="...">`) for Claude/Anthropic.
  - Optional ASCII directory tree, whitespace minification, and per-file line truncation (`100` / `200` / `500` lines).
  - Copy (`Ctrl/Cmd + Shift + C`) or download (`.md` / `.xml`).
- **Token budget**: real `cl100k_base` BPE counting via Web Worker (`gpt-tokenizer`) against current model context windows, plus a virtualized preview (`@tanstack/react-virtual`).
- **Languages**: UI and preset templates in English, Spanish, and Romanian, plus custom templates saved in `localStorage`.

## Local development

Requires Node 22+ and pnpm.

```bash
pnpm install
pnpm dev
```

App runs on `http://localhost:3000`.

### Scripts

```bash
pnpm dev        # Next.js dev server
pnpm typecheck  # tsc --noEmit
pnpm test       # Vitest unit tests
pnpm build      # Standard Next.js production build
pnpm cf:build   # OpenNext bundle for Cloudflare Workers
pnpm preview    # Local Cloudflare Workers preview (workerd)
pnpm deploy     # Build and deploy to Cloudflare Workers
```

## Deploying to Cloudflare Workers

`ctxpack` is configured for Cloudflare Workers via `@opennextjs/cloudflare` (`wrangler.jsonc` + `open-next.config.ts`).

```bash
npx wrangler login
pnpm deploy
```

For CI / GitHub integration in Cloudflare Workers & Pages:
- Build command: `pnpm run cf:build`
- Deploy command: `npx wrangler deploy`

## Architecture

See [docs/architecture.md](docs/architecture.md) for the data flow, Worker/client split, and module layout.
