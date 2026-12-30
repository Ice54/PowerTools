# PowerTools

Free, open-source, privacy-first alternatives to popular online tools that lock you behind **daily task limits, file-size caps, forced logins, or cloud uploads**.

🌐 **Live Website (GitHub Pages):** https://ice54.github.io/PowerTools/  
📦 **Desktop Downloads (Releases):** https://github.com/Ice54/PowerTools/releases

---

## Included Tools

| Tool | Folder | Web App | Desktop App | Description |
| :--- | :--- | :--- | :--- | :--- |
| **PDF Studio** | [`pdf-studio/`](./pdf-studio/) | [Launch →](https://ice54.github.io/PowerTools/pdf-studio/) | [Releases →](https://github.com/Ice54/PowerTools/releases) | Full iLovePDF alternative with **38 real PDF tools** — PowerPoint/Word/Excel/URL/PDF-A, max-size split, per-word OCR, optional BYOK AI (or local Ollama), Windows right-click menu, zero login, zero daily limits. |
| **CleanSweep** | [`clean-sweep/`](./clean-sweep/) | [Launch →](https://ice54.github.io/PowerTools/clean-sweep/) | [Releases →](https://github.com/Ice54/PowerTools/releases) | Modern Revo Uninstaller alternative with **batch delete**, deep leftover scanning, startup manager, junk cleaner &amp; Hunter Mode. |

---

## Repository Structure

This repo is organized as a modular multi-tool monorepo so each tool lives cleanly in its own subfolder:

```text
PowerTools/
├── .github/workflows/
│   ├── pages.yml                    # Builds portal + tools and deploys GitHub Pages
│   ├── release-pdf-studio.yml       # Builds PDF Studio Win/macOS/Linux installers
│   └── release-clean-sweep.yml      # Builds CleanSweep Win/macOS/Linux installers
├── portal/
│   └── index.html                   # PowerTools landing page (ice54.github.io/PowerTools/)
├── pdf-studio/
│   ├── web/                         # React + TypeScript + Vite + Tailwind web app (38 tools)
│   ├── desktop/                     # Electron offline desktop app + right-click menu + URL->PDF
│   └── README.md                    # Complete PDF Studio documentation
├── clean-sweep/
│   ├── web/                         # CleanSweep web UI
│   ├── desktop/                     # CleanSweep Electron desktop app
│   └── README.md
└── README.md
```

## Privacy Guarantee

All tools in PowerTools run **100% locally** inside your browser or desktop app. Your files are never uploaded to any external server.

## License

MIT
