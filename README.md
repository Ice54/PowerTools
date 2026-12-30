<div align="center">
  <img src="docs/assets/logo.svg" alt="PowerTools logo" width="88" height="88" />
  <h1>Husk · Folio · Cull</h1>
  <p><strong>Quiet, local-first web and desktop utilities.</strong><br />
  No accounts, no daily task limits, no paywalls, and no cloud uploads.</p>
  <p>
    <a href="https://github.com/Ice54/PowerTools/actions/workflows/ci.yml"><img src="https://github.com/Ice54/PowerTools/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
    <a href="https://github.com/Ice54/PowerTools/actions/workflows/pages.yml"><img src="https://github.com/Ice54/PowerTools/actions/workflows/pages.yml/badge.svg?branch=main" alt="Pages status" /></a>
    <a href="https://github.com/Ice54/PowerTools/releases"><img src="https://img.shields.io/badge/Folio-v1.1.0-a6b7c8?labelColor=131416" alt="Folio v1.1.0" /></a>
    <a href="https://github.com/Ice54/PowerTools/releases"><img src="https://img.shields.io/badge/Cull-v1.0.0-a6b7c8?labelColor=131416" alt="Cull v1.0.0" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/Ice54/PowerTools?color=a6b7c8&labelColor=131416" alt="MIT license" /></a>
    <img src="https://img.shields.io/badge/platform-Win%20%7C%20macOS%20%7C%20Linux-2a2d33?labelColor=131416" alt="Windows, macOS, and Linux" />
  </p>
  <img src="docs/assets/banner.svg" alt="Husk · Folio · Cull banner" width="100%" />
</div>

## Suite Overview

- **Website:** https://ice54.github.io/PowerTools/
- **Desktop Downloads & Checksums:** https://github.com/Ice54/PowerTools/releases

| Utility | Repository / Folder | Web App | Desktop App | Summary |
| :--- | :--- | :--- | :--- | :--- |
| **Folio** | [`pdf-studio/`](./pdf-studio/) | [Launch →](https://ice54.github.io/PowerTools/pdf-studio/) | [v1.1.0 →](https://github.com/Ice54/PowerTools/releases/tag/pdf-studio-v1.1.0) | **38-tool offline PDF suite** (`v1.1.0`): PowerPoint/Word/Excel/URL/PDF-A conversion, N-Up, Grayscale, max-size split, per-word OCR, optional BYOK AI (or local Ollama) Translate &amp; Chat, Windows Explorer right-click menu, workflows, and reader. |
| **Cull** | [`clean-sweep/`](./clean-sweep/) | [Launch →](https://ice54.github.io/PowerTools/clean-sweep/) | [v1.0.0 →](https://github.com/Ice54/PowerTools/releases/tag/clean-sweep-v1.0.0) | **Focused batch uninstaller** (`v1.0.0`): Multi-app removal queue, Store/AppX/Brew/Flatpak detection, deep leftover scanner, drag-and-drop uninstall, install monitor snapshots, floating crosshair overlay, startup manager, and junk cleaner. |
| **Husk** | [`Ice54/Husk`](https://github.com/Ice54/Husk) | — | [Releases →](https://github.com/Ice54/Husk/releases/latest) | **Game &amp; save backup** (companion repo): Versioned plain-folder backups for PC games, saves, emulators, ROMs, and clips with SHA-256 verification and restore previews. |

---

## Direct Desktop Downloads

| App | Windows (`x64`) | macOS | Linux (`x64`) | Checksums |
| :--- | :--- | :--- | :--- | :--- |
| **Folio `v1.1.0`** | [Setup (`.exe`)](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-Setup-win-x64.exe) · [Portable](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-Portable-win-x64.exe) | [`.dmg`](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-mac.dmg) · [`.zip`](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-mac.zip) | [AppImage](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-linux-x64.AppImage) · [`.deb`](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-linux-x64.deb) | [`Folio-SHA256SUMS.txt`](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-SHA256SUMS.txt) |
| **Cull `v1.0.0`** | [Setup (`.exe`)](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-Setup-win-x64.exe) · [Portable](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-Portable-win-x64.exe) | [`.dmg`](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-mac.dmg) · [`.zip`](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-mac.zip) | [AppImage](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-linux-x64.AppImage) · [`.deb`](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-linux-x64.deb) | [`Cull-SHA256SUMS.txt`](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-SHA256SUMS.txt) |

---

## Release & Verification Guarantees

- **100% local execution:** Folio processes documents inside WebAssembly and JavaScript without uploading files. Optional AI features in Folio call only the provider endpoint or local Ollama server you configure.
- **Sandboxed Electron wrappers:** Desktop apps enforce `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` with narrow preload bridges.
- **Automated cross-platform builds:** GitHub Actions validates TypeScript, lint, and Electron script syntax on every push (`ci.yml`), builds Windows (`.exe` NSIS + portable), macOS (`.dmg` + `.zip`), and Linux (`.AppImage` + `.deb`) installers, and attaches `Folio-SHA256SUMS.txt` / `Cull-SHA256SUMS.txt` checksums to every release.
- **Versioned stable releases:** Pushes to `main` touching either tool (or `pdf-studio-v*` / `clean-sweep-v*` tags) publish full versioned releases derived from `package.json`; only explicit `-alpha`, `-beta`, `-rc`, or `-nightly` tags are marked as pre-releases.

---

## Repository Structure

Folder paths (`pdf-studio/`, `clean-sweep/`) and git tag prefixes (`pdf-studio-v*`, `clean-sweep-v*`) stay stable to preserve links and release history.

```text
PowerTools/
├── .github/
│   ├── ISSUE_TEMPLATE/              # Bug & feature templates + security advisory links
│   ├── PULL_REQUEST_TEMPLATE.md     # PR verification checklist
│   └── workflows/
│       ├── ci.yml                   # Syntax checks, TS lint, web builds, and npm audit
│       ├── pages.yml                # Builds portal + Folio + Cull for GitHub Pages
│       ├── release-pdf-studio.yml   # Folio nightly & tagged Win/macOS/Linux releases + SHA-256
│       └── release-clean-sweep.yml  # Cull nightly & tagged Win/macOS/Linux releases + SHA-256
├── docs/assets/                     # Suite logo & banner SVG assets
├── portal/                          # Landing site deployed to ice54.github.io/PowerTools/
├── pdf-studio/
│   ├── web/                         # Folio React + TypeScript + Vite web app (38 tools)
│   ├── desktop/                     # Folio Electron wrapper + right-click menu + URL->PDF
│   └── README.md                    # Complete Folio tool reference
├── clean-sweep/
│   ├── web/                         # Cull React + TypeScript + Vite desktop UI
│   ├── desktop/                     # Cull Electron uninstaller + leftover scanner
│   └── README.md                    # Complete Cull documentation
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
└── README.md
```

---

## Quick Development Commands

```bash
# Folio web UI (pdf-studio/web)
cd pdf-studio/web && npm install && npm run lint && npm run build

# Cull web UI (clean-sweep/web)
cd clean-sweep/web && npm install && npm run lint && npm run build
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for desktop packaging instructions and [`SECURITY.md`](SECURITY.md) for private vulnerability reporting.
