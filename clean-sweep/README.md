<div align="center">
  <img src="../docs/assets/cull-logo.svg" alt="Cull logo" width="88" height="88" />
  <h1>Cull</h1>
  <p><strong>Stripped-back desktop batch uninstaller &amp; leftover cleaner.</strong><br />
  Part of the <a href="../README.md"><strong>Husk · Folio · Cull</strong></a> suite by Ice54.</p>
  <p>
    <a href="https://github.com/Ice54/PowerTools/releases"><img src="https://img.shields.io/badge/version-v1.0.0-a6b7c8?labelColor=131416" alt="Cull v1.0.0" /></a>
    <a href="https://ice54.github.io/PowerTools/clean-sweep/"><img src="https://img.shields.io/badge/web%20preview-live-a6b7c8?labelColor=131416" alt="Cull Web Preview" /></a>
    <img src="https://img.shields.io/badge/safety-trash%20default-b5545c?labelColor=131416" alt="Trash-first deletion safety" />
    <img src="https://img.shields.io/badge/platform-Win%20%7C%20macOS%20%7C%20Linux-2a2d33?labelColor=131416" alt="Windows, macOS, and Linux" />
  </p>
  <img src="../docs/assets/cull-banner.svg" alt="Cull banner" width="100%" />
</div>

## Quick Links & Direct Downloads

| Surface | Link | Notes |
| :--- | :--- | :--- |
| **Windows (`x64`)** | [Setup (`.exe`)](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-Setup-win-x64.exe) · [Portable (`.exe`)](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-Portable-win-x64.exe) | NSIS installer or standalone portable executable |
| **macOS** | [Disk Image (`.dmg`)](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-mac.dmg) · [Archive (`.zip`)](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-mac.zip) | Drag-to-Applications disk image or zip bundle |
| **Linux (`x64`)** | [AppImage](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-linux-x64.AppImage) · [Debian / Ubuntu (`.deb`)](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-linux-x64.deb) | Universal AppImage or APT package |
| **Web Preview** | [Open Interactive Preview →](https://ice54.github.io/PowerTools/clean-sweep/) | Full UI preview right in your browser |
| **Checksums & Notes** | [`Cull-SHA256SUMS.txt`](https://github.com/Ice54/PowerTools/releases/download/clean-sweep-v1.0.0/Cull-SHA256SUMS.txt) · [Release `v1.0.0` →](https://github.com/Ice54/PowerTools/releases/tag/clean-sweep-v1.0.0) | SHA-256 verification file attached to release |

## Core Capabilities

- **Multi-App Batch Pipelines** — Queue multiple programs, run standard or forced uninstalls, and inspect leftovers in one sweep.
- **Deep Leftover Scanner** — Finds orphaned AppData folders, caches, logs, and Registry keys left behind after standard uninstallers finish.
- **Store / Package Detection** — Surfaces Windows Registry entries, Store/AppX packages, Homebrew formulas/casks, Linux packages, and Flatpak apps.
- **Install Monitor** — Capture filesystem &amp; registry snapshots before and after installing software so nothing hides later.
- **Hunter Mode** — Compact floating overlay (`Ctrl`/`Pick App`) or drag-and-drop executable inspection to target apps directly.
- **Startup &amp; Junk Cleaner** — Toggle login startup entries cleanly and reclaim temporary cache/build space.
- **In-app updates** ? Settings ? **About & Updates** (and Help ? Check for Updates) checks PowerTools GitHub releases, shows release notes, and links to the installer or release page. Fresh profiles also inherit the suite theme chosen by the PowerTools all-tools installer; saved in-app themes always win.

---

## Safety &amp; Sandboxing

- **Trash by default:** Leftover removal moves items to your OS **Trash / Recycle Bin** so accidental deletions stay recoverable.
- **Protected root guards:** Permanent deletion refuses system roots, home directories, and critical OS paths.
- **Manifest exports:** Save JSON/CSV cleanup reports (`cull-report-*.json`, `cull-history-*.csv`) and settings backups (`cull-settings.json`) anytime.
- **Sandboxed Electron shell:** Enforces `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.

---

## Structure

- `web/` — React + TypeScript + Vite + Tailwind CSS v4 UI (interactive browser preview and bundled renderer).
- `desktop/` — Electron wrapper with native OS IPC handlers for Windows, macOS, and Linux (`main.js` + `preload.js`).

## Development

### Web Preview (`clean-sweep/web`)
```bash
cd clean-sweep/web
npm install
npm run lint     # TypeScript typecheck
npm run dev      # interactive browser preview
npm run build    # outputs to dist/
```

### Desktop App (`clean-sweep/desktop`)
```bash
cd clean-sweep/desktop
npm install
npm run prepare:web   # builds ../web and copies to web-dist/
npm start             # launch Electron app locally

# Package installers
npm run build:win     # NSIS installer + portable .exe
npm run build:mac     # .dmg + .zip
npm run build:linux   # .AppImage + .deb
```
