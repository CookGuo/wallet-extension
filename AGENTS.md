# Repository Guidelines

## Project Structure & Module Organization
This repository is a Chrome Manifest V3 EVM wallet extension. Source code lives under `src/` and is split by runtime surface: `src/popup/` for the React UI, `src/background/` for the service worker and controllers, `src/content/` for the content script, `src/inpage/` for the injected provider bridge, and `src/shared/` for reusable types, constants, and stream utilities. Static extension assets live in `public/`, including `manifest.json`, `popup.html`, and icons. Build output is generated into `dist/`.

## Build, Test, and Development Commands
- `npm run dev`: runs Webpack in development watch mode for extension builds.
- `npm run build`: creates a production bundle in `dist/`.
- `npm run type-check`: runs strict TypeScript checks without emitting files.

Use `npm install` once before local work. Load the unpacked extension from `dist/` in Chrome after a build.

## Coding Style & Naming Conventions
Use TypeScript with strict types and prefer existing path aliases such as `@background/*` and `@shared/*`. Follow the surrounding file style rather than forcing one global format: many popup files omit semicolons, while some background files include them. Keep indentation to 2 spaces. Use `PascalCase` for React pages and controller classes (`TxConfirm.tsx`, `NetworkController.ts`), `camelCase` for functions and variables, and keep shared constants in `src/shared/constants/`.

## Testing Guidelines
There is currently no committed unit or E2E test framework. Until one is added, treat `npm run type-check` and a manual extension smoke test as required before opening a PR. At minimum, verify popup boot, vault lock/unlock, account switching, network changes, and one DApp connection or signing flow. If you add tests later, place them beside the relevant module or under a dedicated `tests/` directory and name them `*.test.ts` or `*.test.tsx`.

## Commit & Pull Request Guidelines
Recent history is inconsistent (`feat: dd`, unlabeled commits), so prefer short imperative commits with a type prefix such as `feat:`, `fix:`, or `chore:`. Keep each commit focused on one behavior change. PRs should include a clear summary, impacted flows, manual verification steps, linked issues if available, and screenshots for popup UI changes.

## Security & Configuration Tips
Do not commit mnemonics, private keys, or API keys. Review changes to `public/manifest.json`, permission handling, and background controllers carefully, since these directly affect wallet security and extension capabilities.
