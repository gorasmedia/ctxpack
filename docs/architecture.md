# Architecture

`ctxpack` is intentionally client-heavy: user code never leaves the browser during normal file, folder, archive, PDF, DOCX, or OCR processing.

## Pipeline

```text
Drop / Picker / .zip / GitHub (/api/github)
        │
        ▼
Filtering (.gitignore + IGNORE_DIRS + binary byte check)
        │
        ▼
Extraction (text | pdfjs-dist | jszip DOCX/ZIP | tesseract.js OCR)
        │
        ▼
Per-file analysis (BPE tokens + generated-file heuristics)
        │
        ▼
Context builder (Markdown dynamic fences or XML + optional minify/truncate/redact)
        │
        ├─► Web Worker (lib/token-worker.ts) ──► Live token count & model window bar
        └─► Virtualized preview (components/highlighted-context.tsx)
```

## Key modules

| Path | Responsibility |
|---|---|
| `app/page.tsx` | Workspace state, file ingestion orchestration, `.gitignore` filtering, GitHub import handler |
| `app/api/github/route.ts` | Validates `owner/repo` strictly (SSRF guard), enforces 25 MB cap, streams GitHub zipball |
| `lib/file-extract.ts` | Categorization, binary buffer detection, PDF (`pdfjs-dist` v6), DOCX (`word/document.xml`), ZIP (with wrapper-dir stripping + `.gitignore`), OCR (`tesseract.js`) |
| `lib/gitignore.ts` | Zero-dependency `.gitignore` parser (`*`, `**`, directory rules, `!` negation) |
| `lib/build-context.ts` | Markdown (dynamic backtick fence calculation) and XML serializer, tree generator, minifier, truncator |
| `lib/secret-scanner.ts` | Regex-based secret scanner & `[REDACTED]` masker with placeholder exclusions |
| `lib/token-worker.ts` + `hooks/use-token-count.ts` | Off-thread BPE tokenization above 20k chars with stale-response cancellation |
| `lib/i18n.ts` + `components/language-provider.tsx` | Typed EN / ES / RO dictionaries, browser locale detection, `localStorage` persistence |

## Design choices

- **Dynamic Markdown fences**: `computeFenceDelimiter()` scans for the longest backtick run in a file and uses `max + 1` backticks, preventing `.md` files with code blocks from breaking the outer fence.
- **Dynamic virtual row sizing**: `HighlightedContext` attaches `virtualizer.measureElement` so long wrapped lines never overlap.
- **Streaming GitHub proxy**: `/api/github` returns `new NextResponse(upstream.body)` directly instead of buffering in memory, keeping server memory usage flat.
- **Lazy-loaded heavy decoders**: `pdfjs-dist`, `jszip`, and `tesseract.js` are dynamically imported only when a matching file is processed.
