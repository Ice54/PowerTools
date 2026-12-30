# PDF Studio — Free, Private, Unlimited Alternative to iLovePDF

**PDF Studio** is a complete **38-tool PDF suite** built for **PowerTools**. Every core operation runs **100% client-side** inside your web browser or offline Electron desktop app:

- **No login or signup**
- **No daily task limits or cooldown timers**
- **No file size paywalls**
- **No cloud uploads** — files never leave your computer
- **Works offline** (standalone desktop app with **Windows Explorer right-click menu** & native **URL → PDF**)
- **Optional BYOK AI** — plug in your own **Google Gemini**, **OpenAI**, or **local Ollama** endpoint for Translate, Deep Summary, and Chat with PDF (still zero server on our side!)
- **Dark & Light mode**, **local task history**, and **chainable Workflows**

**Web App:** https://ice54.github.io/PowerTools/pdf-studio/  
**Desktop App (Windows / macOS / Linux):** https://github.com/Ice54/PowerTools/releases

---

## Complete Tool List (38 Tools)

### 1. Organize PDF (6)
- **Merge PDF** — Combine multiple PDFs, reorder freely, sort A–Z / Z–A, see page counts & sizes.
- **Split PDF** — Custom Ranges (with merge-ranges option), Fixed Page Interval, **Split by Max File Size (MB/KB)**, or Extract All Pages (ZIP).
- **Remove Pages** — Visual thumbnail grid with All / None / Odd / Even quick selection.
- **Extract Pages** — Pull selected pages into one PDF or separate single-page PDFs (ZIP).
- **Organize PDF** — Mix pages across multiple PDFs, reorder, rotate, duplicate, delete, or insert blank pages.
- **Scan to PDF** — Webcam/mobile camera capture or photo upload with Color, Enhanced Gray, and Crisp B&W filters.

### 2. Optimize & Repair (4)
- **Compress PDF** — **Extreme**, **Recommended**, **Less Compression**, and **Lossless Repack** modes with batch support and % saved stats.
- **Repair PDF** — Structural XREF rebuild with automatic deep visual reconstruction fallback.
- **N-Up (Pages/Sheet)** — Combine 2, 4, or 6 pages onto a single print handout sheet with optional borders.
- **Grayscale PDF** — Convert color PDFs to crisp printer-friendly black-and-white.

### 3. Convert to PDF (6)
- **Images to PDF** — JPG, PNG, WebP, GIF, BMP with page size (`A4`, `Letter`, `Legal`, `Fit`), orientation, and margin controls.
- **Word to PDF (`.docx`)** — Converts Word documents via `mammoth` preserving headings, paragraphs, lists, and tables.
- **Excel to PDF (`.xlsx` / `.csv`)** — Converts selected or all sheets into formatted PDF tables with header shading.
- **PowerPoint to PDF (`.pptx`)** — Parses slide XML, background colors, embedded images, and positioned text boxes 100% locally.
- **HTML / Markdown to PDF** — Paste raw HTML/Markdown or upload `.html`/`.md` files and export cleanly.
- **URL to PDF** — Captures live JS-rendered websites using Chromium's native `printToPDF` inside the Desktop App.

### 4. Convert from PDF (6)
- **PDF to JPG / PNG** — Multi-scale rendering (`1×`, `2×`, `3×`), JPG quality slider, single or ZIP download.
- **PDF to Word (`.docx`)** — Generates real editable `.docx` documents with detected headings.
- **PDF to Excel (`.xlsx`)** — Detects tabular rows/columns by coordinates and outputs a multi-sheet workbook.
- **PDF to PowerPoint (`.pptx`)** — High-res visual slides OR editable text slides via `pptxgenjs`.
- **PDF to Markdown (`.md`)** — Converts headings, lists, and body text into clean Markdown for LLMs, GitHub, and Notion.
- **PDF to PDF/A** — Archival export (`1b`, `2b`, `3b`) with embedded ISO XMP metadata.

### 5. Edit & Sign (8)
- **Edit & Annotate PDF** — Freehand pen, highlighter, text stamps, rectangles, circles, arrows, image stamps, undo, multi-page export.
- **Sign PDF** — Draw, type (cursive script), or upload your signature; saved locally in browser and stamped onto any page.
- **Watermark PDF** — Text or image logo watermarks, 9-position grid or tiled mosaic, opacity, angle, over/under layer, page range, batch support.
- **Rotate PDF** — Rotate All, Portrait-only, or Landscape-only pages by 90°/180° with live thumbnail preview.
- **Page Numbers & Bates** — 6 position slots, facing-page mirroring, skip cover page, custom start number, standard formats, AND **Bates numbering** (`DOC-000001`).
- **Crop PDF** — Live visual crop box preview for trimming margins on current page or all pages.
- **PDF Forms** — Auto-detects & fills AcroForm fields (text, checkboxes, dropdowns, radios), creates new fillable fields, optional flatten.
- **Metadata Editor** — View, update, or strip Title, Author, Subject, Keywords, Creator, and Producer.

### 6. Security & Smart Tools (8)
- **Protect PDF** — Real **AES-256** encryption (`@cantoo/pdf-lib`) with open/owner passwords and print/copy/edit/annotate permissions.
- **Unlock PDF** — Decrypts password-protected PDFs you own and removes restrictions.
- **Redact / Censor PDF** — **True permanent redaction** that rasterizes censored pages so hidden text cannot be copied or recovered.
- **Compare PDF** — **Text Only Diff** (word-level additions/removals + keyword filter + report download) AND **Content Overlay** (visual pixel diff).
- **OCR PDF** — **Per-word bounding-box** Tesseract.js WASM (10 languages) placing every invisible searchable word accurately over scanned text.
- **Translate PDF** — Optional **BYOK AI** (Gemini, OpenAI, or local Ollama) translating into 24+ languages with side-by-side preview and PDF/`.md` export.
- **Smart Summary & Chat** — 100% offline extractive summarizer, keywords, reading time, and outline — plus optional **BYOK AI Deep Summary** and **Ask / Chat with PDF**.
- **PDF Reader** — Fast offline viewer with zoom, jump-to-page, full-text search, print, and direct open from Windows right-click menu.

### Desktop Extras (Electron)
- **Windows Explorer Right-Click Menu** — Per-user NSIS registry hook adds **"Open with PDF Studio (PowerTools)"** on `.pdf` files (no admin required, cleaned up on uninstall).
- **Single-Instance & File Association** — Double-clicking or right-clicking a PDF opens it straight inside the running PDF Studio window.
- **Native `URL → PDF`** — Headless Chromium `webContents.printToPDF()` captures any live website cleanly.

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
