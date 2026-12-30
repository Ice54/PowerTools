# Cull — Batch Uninstaller & Leftover Cleaner

Formerly CleanSweep. A stripped-back, privacy-first uninstaller built inside the **PowerTools** suite alongside **Husk** and **Folio**. Features **multi-app batch uninstall pipelines**, leftover scanning (files, folders, caches, and registry entries), pre/post install snapshots, startup management, junk cleanup, Hunter Mode, and backup/audit logs.

## Structure

- `web/` — React + TypeScript + Vite + Tailwind CSS v4 desktop UI (works standalone as an interactive browser preview or bundled inside Electron).
- `desktop/` — Electron desktop wrapper with real OS-level IPC handlers for Windows, macOS, and Linux (`main.js` + `preload.js`).

## Run Web Preview Locally

```bash
cd clean-sweep/web
npm install
npm run dev
```

## Run as Native Desktop App (Electron)

```bash
cd clean-sweep/desktop
npm install
npm run prepare:web
npm start
```

## Package Installers (Win / macOS / Linux)

```bash
cd clean-sweep/desktop
npm run build:win     # NSIS installer + portable .exe
npm run build:mac     # .dmg + .zip
npm run build:linux   # .AppImage + .deb
```

## Safety

- Leftover deletion defaults to moving items to your OS **Trash / Recycle Bin** so accidental removals can be recovered.
- Permanent deletion requires explicit selection and blocks protected system/user root directories.
- Export JSON/CSV cleanup manifests before or after every batch uninstall.
