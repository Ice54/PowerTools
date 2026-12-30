# Contributing to PowerTools

Thanks for helping improve **PowerTools** (**Husk · Folio · Cull**). This repository houses two local-first web + Electron desktop utilities while linking to companion repository [`Ice54/Husk`](https://github.com/Ice54/Husk):

- **`pdf-studio/` (Folio)** — 38-tool offline PDF suite (Web + Electron).
- **`clean-sweep/` (Cull)** — Batch uninstaller and leftover cleaner (Web Preview + Electron).
- **`portal/`** — Static landing page deployed to GitHub Pages (`https://ice54.github.io/PowerTools/`).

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

## Architecture & safety rules

- **Client-side / local-first first:** Neither Folio nor Cull may upload user documents or scan inventories to our own servers. Optional AI features in Folio call only the user-supplied endpoint/key (Gemini, OpenAI, or local Ollama).
- **Electron security boundary:** Keep `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on `BrowserWindow` instances. Pass only narrow IPC wrappers via `preload.js`.
- **Command & path validation:** In Cull (`clean-sweep/desktop/main.js`), validate paths and arguments carefully, block critical system/home directories from deletion, and default leftover cleanup to OS Trash / Recycle Bin.
- **Stable URLs & release tags:** Do not rename folder paths (`pdf-studio/`, `clean-sweep/`) or git tag prefixes (`pdf-studio-v*`, `clean-sweep-v*`).

## Before opening a PR

- Run `npm run lint` and `npm run build` for any modified web workspace.
- Run `node --check main.js && node --check preload.js` for any modified Electron desktop folder.
- Keep `CHANGELOG.md` and `README.md` accurate when features or versions change.

Use the issue templates for bugs and feature requests, and see [`SECURITY.md`](SECURITY.md) for private vulnerability reporting.
