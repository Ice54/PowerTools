# PDF Studio — Free, Private, Unlimited Alternative to iLovePDF

**PDF Studio** is a complete **33-tool PDF suite** built for **PowerTools**. Every operation runs **100% client-side** inside your web browser or offline Electron desktop app:

- ✅ **No login or signup**
- ✅ **No daily task limits or cooldown timers**
- ✅ **No file size paywalls**
- ✅ **No cloud uploads** — files never leave your computer
- ✅ **Works offline** (including the standalone desktop app)
- ✅ **Dark & Light mode**, **local task history**, and **chainable Workflows**

🌐 **Web App:** https://ice54.github.io/PowerTools/pdf-studio/  
💻 **Desktop App (Windows / macOS / Linux):** https://github.com/Ice54/PowerTools/releases

---

## Complete Tool List (33 Tools)

### 1. Organize PDF
- **Merge PDF** — Combine multiple PDFs, drag/reorder, sort A–Z / Z–A, see page counts & sizes.
- **Split PDF** — Custom Ranges (with merge-ranges option), Fixed Page Interval, or Extract All Pages (ZIP).
- **Remove Pages** — Visual thumbnail grid with All / None / Odd / Even quick selection.
- **Extract Pages** — Pull selected pages into one PDF or separate single-page PDFs (ZIP).
- **Organize PDF** — Mix pages across multiple PDFs, reorder, rotate, duplicate, delete, or insert blank pages.
- **Scan to PDF** — Webcam/mobile camera capture or photo upload with Color, Enhanced Gray, and Crisp B&W filters.

### 2. Optimize & Repair
- **Compress PDF** — **Extreme**, **Recommended**, **Less Compression**, and **Lossless Repack** modes with batch support and % saved stats.
- **Repair PDF** — Structural XREF rebuild with automatic deep visual reconstruction fallback.

### 3. Convert to PDF
- **Images to PDF** — JPG, PNG, WebP, GIF, BMP with page size (`A4`, `Letter`, `Legal`, `Fit`), orientation, and margin controls.
- **Word to PDF (`.docx`)** — Converts Word documents via `mammoth` preserving headings, paragraphs, lists, and tables.
- **Excel to PDF (`.xlsx` / `.csv`)** — Converts selected or all sheets into formatted PDF tables with header shading.
- **HTML / Markdown to PDF** — Paste raw HTML/Markdown or upload `.html`/`.md` files and export cleanly.

### 4. Convert from PDF
- **PDF to JPG / PNG** — Multi-scale rendering (`1×`, `2×`, `3×`), JPG quality slider, single or ZIP download.
- **PDF to Word (`.docx`)** — Extracts structured headings and paragraphs into a real editable `.docx` file.
- **PDF to Excel (`.xlsx`)** — Detects tabular rows/columns by coordinates and outputs a multi-sheet workbook.
- **PDF to PowerPoint (`.pptx`)** — High-res visual slides OR editable text slides via `pptxgenjs`.
- **PDF to Markdown (`.md`)** — Converts headings, lists, and body text into clean Markdown for LLMs, GitHub, and Notion.
- **PDF to PDF/A** — Archival export (`1b`, `2b`, `3b`) with embedded ISO XMP metadata.

### 5. Edit & Sign
- **Edit & Annotate PDF** — Freehand pen, highlighter, text stamps, rectangles, circles, arrows, image stamps, undo, multi-page export.
- **Sign PDF** — Draw, type (cursive script), or upload your signature; saved locally in browser and stamped onto any page.
- **Watermark PDF** — Text or image logo watermarks, 9-position grid or tiled mosaic, opacity, angle, over/under layer, page range, batch support.
- **Rotate PDF** — Rotate All, Portrait-only, or Landscape-only pages by 90°/180° with live thumbnail preview.
- **Page Numbers** — 6 position slots, facing-page mirroring, skip cover page, custom start number, format (`1`, `Page 1`, `1 / N`, `Page 1 of N`).
- **Crop PDF** — Live visual crop box preview for trimming margins on current page or all pages.
- **PDF Forms** — Auto-detects & fills AcroForm fields (text, checkboxes, dropdowns, radios), creates new fillable fields, optional flatten.
- **Metadata Editor** — View, update, or strip Title, Author, Subject, Keywords, Creator, and Producer.

### 6. Security & Smart Tools
- **Protect PDF** — Real **AES-256** encryption (`@cantoo/pdf-lib`) with open/owner passwords and print/copy/edit/annotate permissions.
- **Unlock PDF** — Decrypts password-protected PDFs you own and removes restrictions.
- **Redact / Censor PDF** — **True permanent redaction** that rasterizes censored pages so hidden text cannot be copied or recovered.
- **Compare PDF** — **Text Only Diff** (word-level additions/removals + keyword filter + report download) AND **Content Overlay** (visual pixel diff).
- **OCR PDF** — Client-side **Tesseract.js WASM** supporting 10 languages, outputting both a Searchable PDF and copyable text.
- **Smart Summary** — 100% local extractive summarizer, top keywords, reading time, word count, and heading outline (no API keys!).
- **PDF Reader** — Fast offline viewer with zoom, jump-to-page, full-text search, and print.

### Bonus Power Features
- **Workflow Builder** — Chain multiple operations (e.g., *Merge → Rotate → Watermark → Page Numbers → Compress → Protect*) into one-click reusable presets saved locally.
- **Local Task History** — Tracks recent actions in your browser's `localStorage` (clearable anytime).

---

## Development

### Web App (`pdf-studio/web`)
```bash
cd pdf-studio/web
npm install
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

---

## Tech Stack
React 19 • TypeScript • Vite • Tailwind CSS v4 • `@cantoo/pdf-lib` (AES-256) • `pdfjs-dist` • `jszip` • `docx` • `xlsx` • `pptxgenjs` • `mammoth` • `marked` • `diff` • `tesseract.js` • Electron 35 + `electron-builder`
