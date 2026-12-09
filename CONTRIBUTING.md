# Contributing to ctxpack

Contributions, bug reports, and feature ideas are welcome.

## Development setup

1. Fork and clone the repository.
2. Install dependencies with pnpm (`Node 22+`):
   ```bash
   pnpm install
   ```
3. Start the dev server:
   ```bash
   pnpm dev
   ```

## Before opening a pull request

Make sure all checks pass locally:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Guidelines

- Keep processing client-side whenever possible so user files never leave the browser.
- Add unit tests in `lib/__tests__/ctxpack.test.ts` for any pure logic changes (`lib/*`).
- If you add UI copy, update all three locales (`en`, `es`, `ro`) in `lib/i18n.ts`.
