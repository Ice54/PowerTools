# Contributing to PowerTools

Thanks for helping improve **PowerTools** (**Husk · Folio · Cull**). This repository houses the PowerTools hub, two local-first web + Electron desktop utilities, and the all-tools installer while linking to companion repository [`Ice54/Husk`](https://github.com/Ice54/Husk):

- **`pdf-studio/` (Folio)** — 38-tool offline PDF suite (Web + Electron).
- **`clean-sweep/` (Cull)** — Batch uninstaller and leftover cleaner (Web Preview + Electron).
- **`portal/`** — Static landing page deployed to GitHub Pages (`https://ice54.github.io/PowerTools/`).
- **`installer/`** — All-tools Windows Inno Setup installer (Husk + Folio + Cull) with suite theme selection.
- **`tests/`** — Node unit tests for desktop helpers (suite theme contract and update checks).

## Prerequisites

- **Node.js 22+** (LTS)
- Web dependencies installed per sub-app (`pdf-studio/web`, `clean-sweep/web`)
- Electron packaging targets (`electron-builder`) for desktop builds

## Local development

### Folio (`pdf-studio/`)

```bash
cd pdf-studio/web
npm install
npm run dev       # local web server
npm run lint      # tsc --noEmit
npm run build     # production bundle -> dist/
```

Desktop wrapper:

```bash
cd pdf-studio/desktop
npm install
npm run prepare:web
npm start
```

### Cull (`clean-sweep/`)

```bash
cd clean-sweep/web
npm install
npm run dev       # local web preview
npm run lint      # tsc --noEmit
npm run build     # production bundle -> dist/
```

Desktop wrapper:

```bash
cd clean-sweep/desktop
npm install
npm run prepare:web
npm start
```

## All-tools installer

Build Folio/Cull with `npm run build:win` and Husk with `npm run dist:portable`, then run:

```bash
node installer/build-alltools.cjs
```

The installer writes `%APPDATA%\PowerTools\suite-theme.json` from the theme page. Husk, Folio, and Cull read that file on first launch only; a theme already saved inside an app is preserved. Folio/Cull map `powertools-obsidian` to dark and `powertools-alabaster` to light; `husk-amber` leaves Folio/Cull on their normal default. See [`installer/README.md`](installer/README.md) for signing hooks and SmartScreen notes.

## Architecture & safety rules

- **Client-side / local-first first:** Neither Folio nor Cull may upload user documents or scan inventories to our own servers. Optional AI features in Folio call only the user-supplied endpoint/key (Gemini, OpenAI, or local Ollama).
- **Electron security boundary:** Keep `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on `BrowserWindow` instances. Pass only narrow IPC wrappers via `preload.js`.
- **Suite theme contract:** Keep the `%APPDATA%\PowerTools\suite-theme.json` ids (`husk-amber`, `powertools-obsidian`, `powertools-alabaster`) and first-run-only behavior in sync across `pdf-studio/desktop/suite-theme.cjs`, `clean-sweep/desktop/suite-theme.cjs`, Husk's `electron/services/suite-theme.cjs`, and `installer/PowerToolsSuite.iss`.
- **In-app updates:** Folio and Cull check the GitHub releases API for `pdf-studio-v*` / `clean-sweep-v*` stable releases and only open GitHub release/download URLs through the validated `openRelease` IPC handler.
- **Command & path validation:** In Cull (`clean-sweep/desktop/main.js`), validate paths and arguments carefully, block critical system/home directories from deletion, and default leftover cleanup to OS Trash / Recycle Bin.
- **Stable URLs & release tags:** Do not rename folder paths (`pdf-studio/`, `clean-sweep/`) or git tag prefixes (`pdf-studio-v*`, `clean-sweep-v*`).

## Before opening a PR

- Run `npm test` at the repository root.
- Run `npm run lint` and `npm run build` for any modified web workspace.
- Run `node --check main.js && node --check preload.js` for any modified Electron desktop folder.
- Keep `CHANGELOG.md` and `README.md` accurate when features or versions change.
- Never commit signing certificates, passwords, or API keys. Optional signing secrets live in GitHub repository secrets (`WINDOWS_CERTIFICATE_BASE64`, `WINDOWS_CERTIFICATE_PASSWORD`) and local environment variables (`HUSK_SIGNTOOL_*`, `POWERTOOLS_SIGNTOOL_*`). Unsigned builds must keep working.

Use the issue templates for bugs and feature requests, and see [`SECURITY.md`](SECURITY.md) for private vulnerability reporting.
