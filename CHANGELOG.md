# Changelog

Notable changes across **Folio** (`pdf-studio/`), **Cull** (`clean-sweep/`), and the **PowerTools** hub (`portal/`).

## Unreleased

### Changed
- Unified the **Husk · Folio · Cull** branding and matte obsidian / alabaster / pewter-slate design system across Folio, Cull, and the PowerTools portal website.
- Added root CI validation (`ci.yml`), standardized desktop installer filenames, structured release tables with SHA-256 checksums (`SHA256SUMS.txt`), full versioned releases on `main` pushes, issue/PR templates, `SECURITY.md`, `CONTRIBUTING.md`, and `LICENSE` modeled after [`Ice54/Husk`](https://github.com/Ice54/Husk).
- Removed Browser Extension Cleaner from Cull to keep the utility strictly focused on uninstallation and leftover cleanup.

## Folio v1.1.0 (`pdf-studio-v1.1.0`)

### Added
- Expanded PDF suite to **38 tools**, adding **PowerPoint to PDF** (`.pptx`), native Chromium **URL to PDF** (Desktop), **Translate PDF** (BYOK AI / local Ollama), **N-Up (Pages/Sheet)**, and **Grayscale PDF**.
- Added single-instance locking, macOS `open-file`, and Windows file-association support opening PDFs directly into Folio Reader.
- Added optional BYOK AI configuration (`AISettingsPanel`) supporting Google Gemini, OpenAI, and local Ollama endpoints with zero intermediate servers.

## Cull v1.0.0 (`clean-sweep-v1.0.0`)

### Added
- Initial release with batch uninstall queue, Store / AppX / Brew / Flatpak detection, deep leftover scanning, drag-and-drop uninstall, install monitor snapshots, floating crosshair overlay, startup manager, junk cleaner, and Trash-safe removal.
