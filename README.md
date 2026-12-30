# Husk · Folio · Cull

Free, open-source, local-first desktop and web utilities with **no accounts, no daily limits, no paywalls, and no cloud uploads**.

🌐 **Live Website (GitHub Pages):** https://ice54.github.io/PowerTools/  
📦 **Desktop Downloads (Releases):** https://github.com/Ice54/PowerTools/releases

---

## Included Tools

| Tool | Location | Web App | Desktop App | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Husk** | [`Ice54/Husk`](https://github.com/Ice54/Husk) | — | [Releases →](https://github.com/Ice54/Husk/releases) | Companion utility maintained in its own repository, sharing the same restrained local-first design language. |
| **Folio** | [`pdf-studio/`](./pdf-studio/) | [Launch →](https://ice54.github.io/PowerTools/pdf-studio/) | [Releases →](https://github.com/Ice54/PowerTools/releases) | Complete **38-tool PDF suite** (`v1.1.0`) — PowerPoint/Word/Excel/URL/PDF-A conversion, N-Up, Grayscale, max-size split, per-word OCR, optional BYOK AI (or local Ollama) Translate &amp; Chat, Windows right-click menu, zero login, zero daily limits. |
| **Cull** | [`clean-sweep/`](./clean-sweep/) | [Launch →](https://ice54.github.io/PowerTools/clean-sweep/) | [Releases →](https://github.com/Ice54/PowerTools/releases) | Focused uninstaller with **batch removal**, Store/AppX/Brew/Flatpak support, deep leftover scanning, drag-and-drop uninstall, install monitor snapshots, floating crosshair overlay, startup manager, and junk cleaner. |

---

## Repository Structure

Folder paths (`pdf-studio/`, `clean-sweep/`) and release tag prefixes (`pdf-studio-v*`, `clean-sweep-v*`) stay stable to preserve links and update history.

```text
PowerTools/
├── .github/workflows/
│   ├── pages.yml                    # Builds portal + tools and deploys GitHub Pages
│   ├── release-pdf-studio.yml       # Folio: nightly + versioned Win/macOS/Linux builds
│   └── release-clean-sweep.yml      # Cull: nightly + versioned Win/macOS/Linux builds
├── portal/
│   └── index.html                   # Husk · Folio · Cull hub (ice54.github.io/PowerTools/)
├── pdf-studio/
│   ├── web/                         # Folio React + TypeScript + Vite web app (38 tools)
│   ├── desktop/                     # Folio Electron app + right-click menu + URL->PDF
│   └── README.md                    # Complete Folio documentation
├── clean-sweep/
│   ├── web/                         # Cull React + TypeScript + Vite web UI
│   ├── desktop/                     # Cull Electron desktop app
│   └── README.md                    # Complete Cull documentation
└── README.md
```

## Privacy Guarantee

All core operations run **100% locally** inside your browser or desktop app. Your files never leave your computer.

## License

MIT
