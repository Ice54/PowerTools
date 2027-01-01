<div align="center">
  <img src="../docs/assets/folio-logo.svg" alt="Folio logo" width="88" height="88" />
  <h1>Folio</h1>
  <p><strong>Offline, private, unlimited 38-tool PDF suite.</strong><br />
  Part of the <a href="../README.md"><strong>Husk · Folio · Cull</strong></a> suite by Ice54.</p>
  <p>
    <a href="https://github.com/Ice54/PowerTools/releases"><img src="https://img.shields.io/badge/version-v1.1.0-a6b7c8?labelColor=131416" alt="Folio v1.1.0" /></a>
    <a href="https://ice54.github.io/PowerTools/pdf-studio/"><img src="https://img.shields.io/badge/web%20app-live-a6b7c8?labelColor=131416" alt="Folio Web App" /></a>
    <img src="https://img.shields.io/badge/tools-38%20local%20tools-2a2d33?labelColor=131416" alt="38 local PDF tools" />
    <img src="https://img.shields.io/badge/platform-Win%20%7C%20macOS%20%7C%20Linux-2a2d33?labelColor=131416" alt="Windows, macOS, and Linux" />
  </p>
  <img src="../docs/assets/folio-banner.svg" alt="Folio banner" width="100%" />
</div>

## Quick Links & Direct Downloads

| Surface | Link | Notes |
| :--- | :--- | :--- |
| **Web App** | [Launch Folio Online →](https://ice54.github.io/PowerTools/pdf-studio/) | Zero install — runs 100% inside your browser |
| **Windows (`x64`)** | [Setup (`.exe`)](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-Setup-win-x64.exe) · [Portable (`.exe`)](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-Portable-win-x64.exe) | Adds Windows Explorer right-click menu &amp; native `URL → PDF` |
| **macOS** | [Disk Image (`.dmg`)](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-mac.dmg) · [Archive (`.zip`)](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-mac.zip) | Native desktop bundle + `.pdf` file association |
| **Linux (`x64`)** | [AppImage](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-linux-x64.AppImage) · [Debian / Ubuntu (`.deb`)](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-linux-x64.deb) | Universal AppImage or APT package |
| **Checksums & Notes** | [`Folio-SHA256SUMS.txt`](https://github.com/Ice54/PowerTools/releases/download/pdf-studio-v1.1.0/Folio-SHA256SUMS.txt) · [Release `v1.1.0` →](https://github.com/Ice54/PowerTools/releases/tag/pdf-studio-v1.1.0) | SHA-256 verification file attached to release |

- **No login, daily caps, or file size paywalls** — every core tool runs client-side in JS/WASM.
- **Zero cloud uploads** — documents never leave your machine.
- **Optional BYOK AI** — plug in your own **Google Gemini**, **OpenAI**, or **local Ollama** server for Translate, Deep Summary, and Chat with PDF.
- **Obsidian / Alabaster modes**, local task history, and multi-step **Workflows**.
- **In-app updates** in **About & Updates** (desktop and web preview) plus suite-theme seeding from the PowerTools all-tools installer on first launch.
- **Optional Authenticode signing hooks** for Windows packages (see `../installer/README.md`).

---

## Complete Tool List (38 Tools)

### 1. Organize PDF (6)
- **Merge PDF** — Combine multiple PDFs, reorder freely, sort A–Z / Z–A, see page counts &amp; sizes.
- **Split PDF** — Custom Ranges (with merge-ranges option), Fixed Page Interval, **Split by Max File Size (MB/KB)**, or Extract All Pages (ZIP).
- **Remove Pages** — Visual thumbnail grid with All / None / Odd / Even quick selection.
- **Extract Pages** — Pull selected pages into one PDF or separate single-page PDFs (ZIP).
- **Organize PDF** — Mix pages across multiple PDFs, reorder, rotate, duplicate, delete, or insert blank pages.
- **Scan to PDF** — Webcam/mobile camera capture or photo upload with Color, Enhanced Gray, and Crisp B&amp;W filters.

### 2. Optimize &amp; Repair (4)
- **Compress PDF** — **Extreme**, **Recommended**, **Less Compression**, and **Lossless Repack** modes with batch support and % saved stats.
- **Repair PDF** — Structural XREF rebuild with automatic deep visual reconstruction fallback.
- **N-Up (Pages/Sheet)** — Combine 2, 4, or 6 pages onto a single print handout sheet with optional borders.
- **Grayscale PDF** — Convert color PDFs to crisp printer-friendly black-and-white.

### 3. Convert to PDF (6)
- **Images to PDF** — JPG, PNG, WebP, GIF, BMP with page size (`A4`, `Letter`, `Legal`, `Fit`), orientation, and margin controls.
- **Word to PDF (`.docx`)** — Converts Word documents via `mammoth` preserving headings, paragraphs, lists, and tables.
- **Excel to PDF (`.xlsx` / `.csv`)** — Converts selected or all sheets into formatted PDF tables with header shading.
- **PowerPoint to PDF (`.pptx`)** — Batch-converts one or more decks locally by parsing slide XML, background colors, embedded images, and positioned text boxes; multiple decks download as separate PDFs inside a ZIP.
- **HTML / Markdown to PDF** — Paste raw HTML/Markdown or upload `.html`/`.md` files and export cleanly.
- **URL to PDF** — Captures live JS-rendered websites using Chromium's native `printToPDF` inside the Desktop App.

### 4. Convert from PDF (6)
- **PDF to JPG / PNG** — Multi-scale rendering (`1×`, `2×`, `3×`), JPG quality slider, single or ZIP download.
- **PDF to Word (`.docx`)** — Generates real editable `.docx` documents with detected headings.
- **PDF to Excel (`.xlsx`)** — Detects tabular rows/columns by coordinates and outputs a multi-sheet workbook.
- **PDF to PowerPoint (`.pptx`)** — High-res visual slides OR editable text slides via `pptxgenjs`.
- **PDF to Markdown (`.md`)** — Converts headings, lists, and body text into clean Markdown for LLMs, GitHub, and Notion.
- **PDF to PDF/A** — Archival export (`1b`, `2b`, `3b`) with embedded ISO XMP metadata.

### 5. Edit &amp; Sign (8)
- **Edit &amp; Annotate PDF** — Freehand pen, highlighter, text stamps, rectangles, circles, arrows, image stamps, undo, multi-page export.
- **Sign PDF** — Draw, type (cursive script), or upload your signature; saved locally in browser and stamped onto any page.
- **Watermark PDF** — Text or image logo watermarks, 9-position grid or tiled mosaic, opacity, angle, over/under layer, page range, batch support.
- **Rotate PDF** — Rotate All, Portrait-only, or Landscape-only pages by 90°/180° with live thumbnail preview.
- **Page Numbers &amp; Bates** — 6 position slots, facing-page mirroring, skip cover page, custom start number, standard formats, AND **Bates numbering** (`DOC-000001`).
- **Crop PDF** — Live visual crop box preview for trimming margins on current page or all pages.
- **PDF Forms** — Auto-detects &amp; fills AcroForm fields (text, checkboxes, dropdowns, radios), creates new fillable fields, optional flatten.
- **Metadata Editor** — View, update, or strip Title, Author, Subject, Keywords, Creator, and Producer.

### 6. Security &amp; Smart Tools (8)
- **Protect PDF** — Real **AES-256** encryption (`@cantoo/pdf-lib`) with open/owner passwords and print/copy/edit/annotate permissions.
- **Unlock PDF** — Decrypts password-protected PDFs you own and removes restrictions.
- **Redact / Censor PDF** — **True permanent redaction** that rasterizes censored pages so hidden text cannot be copied or recovered.
- **Compare PDF** — **Text Only Diff** (word-level additions/removals + keyword filter + report download) AND **Content Overlay** (visual pixel diff).
- **OCR PDF** — **Per-word bounding-box** Tesseract.js WASM (10 languages) placing every invisible searchable word accurately over scanned text.
- **Translate PDF** — Optional **BYOK AI** (Gemini, OpenAI, or local Ollama) translating into 24+ languages with side-by-side preview and PDF/`.md` export.
- **Smart Summary &amp; Chat** — 100% offline extractive summarizer, keywords, reading time, and outline — plus optional **BYOK AI Deep Summary** and **Ask / Chat with PDF**.
- **PDF Reader** — Fast offline viewer with zoom, jump-to-page, full-text search, print, and direct open from Windows right-click menu.

### Desktop Extras (Electron)
- **Windows Explorer Right-Click Menu** — Adds **"Open with Folio"** on `.pdf` files cleanly.
- **Single-Instance &amp; File Association** — Double-clicking or right-clicking a PDF opens it straight inside the running Folio window.
- **Native `URL → PDF`** — Headless Chromium `webContents.printToPDF()` captures live websites directly to PDF.
- **In-app updates** — **About & Updates** in the sidebar (and Help → Check for Updates) checks PowerTools GitHub releases, shows release notes, and links to the installer or release page. Fresh profiles also inherit the suite theme chosen by the PowerTools all-tools installer; saved in-app themes always win.

---

## Development

### Web App (`pdf-studio/web`)
```bash
cd pdf-studio/web
npm install
npm run lint     # TypeScript typecheck
npm run dev      # http://localhost:5173
npm run build    # outputs to dist/
```

### Desktop App (`pdf-studio/desktop`)
```bash
cd pdf-studio/desktop
npm install
npm run prepare:web   # builds ../web and copies to web-dist/
npm start             # launch Electron app locally

# Package installers
npm run build:win     # Windows (.exe NSIS + portable)
npm run build:mac     # macOS (.dmg + .zip)
npm run build:linux   # Linux (.AppImage + .deb)
```
