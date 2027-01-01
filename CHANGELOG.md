# Changelog

Notable changes across **Folio** (`pdf-studio/`), **Cull** (`clean-sweep/`), and the **PowerTools** hub (`portal/`).

## Unreleased

### Added
- **PowerTools all-tools Windows installer** (`installer/PowerToolsSuite.iss`, `installer/build-alltools.cjs`): installs Husk, Folio, and Cull together with a suite theme page that writes `%APPDATA%\PowerTools\suite-theme.json` (`husk-amber`, `powertools-obsidian`, or `powertools-alabaster`). Existing in-app theme choices win.
- **In-app updates for Folio and Cull**: Settings/About & Updates panels check the PowerTools GitHub release stream for each app's stable tags, show release notes and a download link, and fall back to the release page (`folio:updates:*` / `cs:updates:*` IPC, Help → Check for Updates).
- **Suite theme seeding** for Folio and Cull on first launch: fresh profiles pick up `powertools-obsidian` (dark) or `powertools-alabaster` (light) from the shared suite file; user-saved themes are never overwritten.
- Optional Authenticode signing hooks for electron-builder (`CSC_LINK` / `CSC_KEY_PASSWORD`) and Inno Setup (`POWERTOOLS_SIGNTOOL_*`, Husk `HUSK_SIGNTOOL_*`) plus an all-tools release workflow (`suite-v*` tags attach `PowerTools-Suite-Setup.exe` and `SHA256SUMS.txt`).
- **Installer icons and publisher metadata:** Folio, Cull, Husk, and the all-tools installer now use the suite's matte logos (`.ico` + PNG) instead of the default Electron icon; the all-tools installer carries Ice54 publisher/URL/version metadata.
- Node unit tests for the suite theme contract and update-check logic (`tests/suite.test.cjs`, `npm test`).

### Changed
- Unified the **Husk · Folio · Cull** branding and matte obsidian / alabaster / pewter-slate design system across Folio, Cull, and the PowerTools portal website.
- Added root CI validation (`ci.yml`), standardized desktop installer filenames, structured release tables with SHA-256 checksums (`SHA256SUMS.txt`), full versioned releases on `main` pushes, issue/PR templates, `SECURITY.md`, `CONTRIBUTING.md`, and `LICENSE` modeled after [`Ice54/Husk`](https://github.com/Ice54/Husk).
- Removed Browser Extension Cleaner from Cull to keep the utility strictly focused on uninstallation and leftover cleanup.
- Portal: removed render-blocking Google Fonts, added direct Husk download and all-tools installer links, updated the Husk preview nav/labels and gave the Husk preview Husk's amber accent; refreshed docs, `metadata.json`, and removed dead tracked files (`delete this`, unused `public/assets/aistudio/*`).

### Verified
- `npm test` (5 passing) for suite-theme and update-check logic; Folio/Cull web `npm run lint` and `npm run build`; all workflows parsed as YAML.
- Packaged CDP smokes on the rebuilt apps: Folio 6/6 and Cull 6/6 for suite-theme seeding, manual theme persistence, and About & Updates; 0 console errors.
- Live update-available UI checked on temp copies of the packaged apps with embedded `package.json` versions temporarily downgraded (Folio 1.0.0 → latest 1.1.0; Cull 0.9.0 → latest 1.0.0): About & Updates displayed the available version, publish date, release notes, and `Download installer` / `Open release page` buttons; `checkForUpdates` returned `updateAvailable: true` with GitHub-only release/asset URLs; screenshots reviewed; 0 console errors.
- Viewport/DPI emulation at 1×/1.25×/1.5×/2× and 1400×880 + 640×520 showed no horizontal overflow and update UI inside the viewport; native window-shrink checks enforced minimum sizes (Folio/Cull ≥ 640×520). Physical multi-monitor DPI changes were not exercised.
- Not verified: signed installer run (all artifacts remain unsigned; requires a trusted certificate/Trusted Signing identity).

## Folio v1.1.0 (`pdf-studio-v1.1.0`)

### Added
- Expanded PDF suite to **38 tools**, adding **PowerPoint to PDF** (`.pptx`), native Chromium **URL to PDF** (Desktop), **Translate PDF** (BYOK AI / local Ollama), **N-Up (Pages/Sheet)**, and **Grayscale PDF**.
- Added single-instance locking, macOS `open-file`, and Windows file-association support opening PDFs directly into Folio Reader.
- Added optional BYOK AI configuration (`AISettingsPanel`) supporting Google Gemini, OpenAI, and local Ollama endpoints with zero intermediate servers.

## Cull v1.0.0 (`clean-sweep-v1.0.0`)

### Added
- Initial release with batch uninstall queue, Store / AppX / Brew / Flatpak detection, deep leftover scanning, drag-and-drop uninstall, install monitor snapshots, floating crosshair overlay, startup manager, junk cleaner, and Trash-safe removal.
