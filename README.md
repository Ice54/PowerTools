# PowerTools

Free, open-source, privacy-first alternatives to popular online tools that lock you behind **daily task limits, file-size caps, forced logins, or cloud uploads**.

🌐 **Live Website (GitHub Pages):** https://ice54.github.io/PowerTools/  
📦 **Desktop Downloads (Releases):** https://github.com/Ice54/PowerTools/releases

---

## Included Tools

| Tool | Folder | Web App | Desktop App | Description |
| :--- | :--- | :--- | :--- | :--- |
| **PDF Studio** | [`pdf-studio/`](./pdf-studio/) | [Launch →](https://ice54.github.io/PowerTools/pdf-studio/) | [Releases →](https://github.com/Ice54/PowerTools/releases) | Full iLovePDF alternative with **33 real PDF tools** — 100% local, zero login, zero daily limits. |
| **CleanSweep** | [`clean-sweep/`](./clean-sweep/) | [Launch →](https://ice54.github.io/PowerTools/clean-sweep/) | [Releases →](https://github.com/Ice54/PowerTools/releases) | Modern Revo Uninstaller alternative with **batch delete**, deep leftover scanning, startup manager, junk cleaner &amp; Hunter Mode. |

---

## Repository Structure

This repo is organized as a modular multi-tool monorepo so each tool lives cleanly in its own subfolder:

```text
PowerTools/
├── .github/workflows/
│   ├── pages.yml                    # Builds portal + tools and deploys GitHub Pages
│   └── release-pdf-studio.yml       # Builds Win/macOS/Linux Electron installers
├── portal/
│   └── index.html                   # PowerTools landing page (ice54.github.io/PowerTools/)
├── pdf-studio/
│   ├── web/                         # React + TypeScript + Vite + Tailwind web app
│   ├── desktop/                     # Electron offline desktop app wrapper
│   └── README.md                    # Complete PDF Studio documentation
└── README.md
```

## Privacy Guarantee

All tools in PowerTools run **100% locally** inside your browser or desktop app. Your files are never uploaded to any external server.

## License

MIT
