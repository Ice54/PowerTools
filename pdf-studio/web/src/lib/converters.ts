import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { Document, Packer, Paragraph, HeadingLevel, TextRun, PageBreak } from 'docx';
import * as XLSX from 'xlsx';
import PptxGenJS from 'pptxgenjs';
import mammoth from 'mammoth';
import { marked } from 'marked';
import { createWorker } from 'tesseract.js';
import {
  loadPdfJsDoc,
  renderPageToCanvas,
  canvasToBlob,
  sanitizeWinAnsi,
} from './pdfUtils';

const PAGE_SIZES: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
};

async function imageFileToEmbeddedBytes(
  file: File
): Promise<{ bytes: Uint8Array; isPng: boolean; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`Could not decode image: ${file.name}`));
      img.src = url;
    });
    const isJpeg = file.type === 'image/jpeg';
    const isPng = file.type === 'image/png';
    if (isJpeg || isPng) {
      return {
        bytes: new Uint8Array(await file.arrayBuffer()),
        isPng,
        width: img.naturalWidth,
        height: img.naturalHeight,
      };
    }
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const blob = await canvasToBlob(canvas, 'image/png');
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      isPng: true,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function imagesToPdf(
  files: File[],
  options: {
    pageSize: 'fit' | 'a4' | 'letter' | 'legal';
    orientation: 'auto' | 'portrait' | 'landscape';
    margin: 'none' | 'small' | 'big';
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const pad = { none: 0, small: 24, big: 48 }[options.margin];

  for (const file of files) {
    const info = await imageFileToEmbeddedBytes(file);
    const embedded = info.isPng
      ? await doc.embedPng(info.bytes)
      : await doc.embedJpg(info.bytes);

    let pw = info.width;
    let ph = info.height;
    if (options.pageSize !== 'fit') {
      const [bw, bh] = PAGE_SIZES[options.pageSize];
      const useLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && info.width > info.height);
      pw = useLandscape ? bh : bw;
      ph = useLandscape ? bw : bh;
    } else {
      pw += pad * 2;
      ph += pad * 2;
    }

    const page = doc.addPage([pw, ph]);
    const availW = Math.max(10, pw - pad * 2);
    const availH = Math.max(10, ph - pad * 2);
    const ratio = Math.min(availW / info.width, availH / info.height);
    const dw = info.width * ratio;
    const dh = info.height * ratio;
    page.drawImage(embedded, {
      x: (pw - dw) / 2,
      y: (ph - dh) / 2,
      width: dw,
      height: dh,
    });
  }
  return doc.save({ useObjectStreams: true });
}

export async function dataUrlsToScanPdf(
  dataUrls: string[],
  pageSize: 'a4' | 'letter' | 'fit' = 'a4'
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const url of dataUrls) {
    const res = await fetch(url);
    const blob = await res.blob();
    const file = new File([blob], 'scan.png', { type: blob.type || 'image/png' });
    const info = await imageFileToEmbeddedBytes(file);
    const embedded = info.isPng ? await doc.embedPng(info.bytes) : await doc.embedJpg(info.bytes);
    const [pw, ph] = pageSize === 'fit' ? [info.width, info.height] : PAGE_SIZES[pageSize];
    const pad = pageSize === 'fit' ? 0 : 24;
    const ratio = Math.min((pw - pad * 2) / info.width, (ph - pad * 2) / info.height);
    const dw = info.width * ratio;
    const dh = info.height * ratio;
    const page = doc.addPage([pw, ph]);
    page.drawImage(embedded, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
  }
  return doc.save({ useObjectStreams: true });
}

function wrapTextLines(
  text: string,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  size: number,
  maxWidth: number
): string[] {
  const words = sanitizeWinAnsi(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export async function htmlToPdf(
  html: string,
  pageSize: 'a4' | 'letter' = 'a4',
  marginPt = 48
): Promise<Uint8Array> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const [pw, ph] = PAGE_SIZES[pageSize];
  const maxW = pw - marginPt * 2;

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  let page = doc.addPage([pw, ph]);
  let y = ph - marginPt;

  const ensureSpace = (needed: number) => {
    if (y - needed < marginPt) {
      page = doc.addPage([pw, ph]);
      y = ph - marginPt;
    }
  };

  const writeBlock = (
    text: string,
    opts: {
      size: number;
      isBold?: boolean;
      isMono?: boolean;
      color?: [number, number, number];
      indent?: number;
      spaceAfter?: number;
    }
  ) => {
    const font = opts.isMono ? mono : opts.isBold ? bold : regular;
    const indent = opts.indent || 0;
    const lines = wrapTextLines(text, font, opts.size, maxW - indent);
    const lh = opts.size * 1.4;
    const c = opts.color || [0.1, 0.12, 0.16];
    for (const l of lines) {
      ensureSpace(lh);
      page.drawText(l, {
        x: marginPt + indent,
        y: y - opts.size,
        size: opts.size,
        font,
        color: rgb(c[0], c[1], c[2]),
      });
      y -= lh;
    }
    y -= opts.spaceAfter ?? 6;
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (['script', 'style', 'noscript'].includes(tag)) return;
      if (tag === 'h1') {
        writeBlock(el.textContent || '', { size: 20, isBold: true, spaceAfter: 10 });
      } else if (tag === 'h2') {
        writeBlock(el.textContent || '', { size: 15, isBold: true, spaceAfter: 8 });
      } else if (tag === 'h3' || tag === 'h4') {
        writeBlock(el.textContent || '', { size: 12.5, isBold: true, spaceAfter: 6 });
      } else if (tag === 'p') {
        const t = (el.textContent || '').trim();
        if (t) writeBlock(t, { size: 10.5, spaceAfter: 7 });
      } else if (tag === 'li') {
        const t = (el.textContent || '').trim();
        if (t) writeBlock(`• ${t}`, { size: 10.5, indent: 14, spaceAfter: 3 });
      } else if (tag === 'pre' || tag === 'code') {
        const lines = (el.textContent || '').split('\n');
        for (const l of lines) {
          writeBlock(l, {
            size: 9,
            isMono: true,
            indent: 10,
            color: [0.15, 0.2, 0.3],
            spaceAfter: 1,
          });
        }
        y -= 6;
      } else if (tag === 'hr') {
        ensureSpace(14);
        page.drawLine({
          start: { x: marginPt, y: y - 4 },
          end: { x: pw - marginPt, y: y - 4 },
          thickness: 0.7,
          color: rgb(0.75, 0.78, 0.82),
        });
        y -= 14;
      } else if (tag === 'table') {
        const rows = Array.from(el.querySelectorAll('tr'));
        for (let rIdx = 0; rIdx < rows.length; rIdx++) {
          const cells = Array.from(rows[rIdx].querySelectorAll('th,td'));
          if (!cells.length) continue;
          const colW = maxW / cells.length;
          ensureSpace(22);
          if (rIdx === 0) {
            page.drawRectangle({
              x: marginPt,
              y: y - 18,
              width: maxW,
              height: 18,
              color: rgb(0.92, 0.94, 0.97),
            });
          }
          cells.forEach((cell, cIdx) => {
            const raw = sanitizeWinAnsi((cell.textContent || '').trim()).slice(0, 40);
            page.drawText(raw, {
              x: marginPt + cIdx * colW + 4,
              y: y - 13,
              size: 8.5,
              font: rIdx === 0 ? bold : regular,
              color: rgb(0.12, 0.14, 0.18),
            });
          });
          y -= 19;
        }
        y -= 8;
      } else {
        Array.from(el.childNodes).forEach(walk);
      }
    } else if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent || '').trim();
      if (t) writeBlock(t, { size: 10.5, spaceAfter: 6 });
    }
  };

  Array.from(parsed.body.childNodes).forEach(walk);
  return doc.save({ useObjectStreams: true });
}

export async function wordToPdf(
  file: File,
  pageSize: 'a4' | 'letter' = 'a4'
): Promise<Uint8Array> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  const html = result.value || `<p>${file.name} contained no extractable text.</p>`;
  return htmlToPdf(html, pageSize);
}

export async function markdownToPdf(
  md: string,
  pageSize: 'a4' | 'letter' = 'a4'
): Promise<Uint8Array> {
  const html = await marked.parse(md);
  return htmlToPdf(html, pageSize);
}

export async function excelToPdf(
  file: File,
  options: { orientation: 'portrait' | 'landscape'; selectedSheet?: string }
): Promise<{ bytes: Uint8Array; sheetNames: string[] }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const names = wb.SheetNames;
  const sheetsToRender = options.selectedSheet ? [options.selectedSheet] : names;

  const isLand = options.orientation === 'landscape';
  const pw = isLand ? 841.89 : 595.28;
  const ph = isLand ? 595.28 : 841.89;
  const margin = 32;
  const maxW = pw - margin * 2;

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  for (const sName of sheetsToRender) {
    const ws = wb.Sheets[sName];
    if (!ws) continue;
    const rows: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    if (!rows.length) continue;
    const colCount = Math.max(1, ...rows.map((r) => r.length));
    const colW = maxW / colCount;
    const fontSize = Math.max(5.5, Math.min(8.5, 95 / Math.max(10, colCount)));
    const rowH = fontSize * 2.1;

    let page = doc.addPage([pw, ph]);
    let y = ph - margin;
    page.drawText(sanitizeWinAnsi(`Sheet: ${sName}`), {
      x: margin,
      y: y - 12,
      size: 12,
      font: bold,
      color: rgb(0.1, 0.14, 0.2),
    });
    y -= 24;

    rows.forEach((row, rIdx) => {
      if (y - rowH < margin) {
        page = doc.addPage([pw, ph]);
        y = ph - margin;
      }
      if (rIdx === 0) {
        page.drawRectangle({
          x: margin,
          y: y - rowH,
          width: maxW,
          height: rowH,
          color: rgb(0.13, 0.35, 0.24),
        });
      } else if (rIdx % 2 === 0) {
        page.drawRectangle({
          x: margin,
          y: y - rowH,
          width: maxW,
          height: rowH,
          color: rgb(0.95, 0.97, 0.96),
        });
      }
      for (let c = 0; c < colCount; c++) {
        const val = sanitizeWinAnsi(String(row[c] ?? '')).slice(
          0,
          Math.max(8, Math.floor(colW / (fontSize * 0.55)))
        );
        page.drawText(val, {
          x: margin + c * colW + 3,
          y: y - rowH + rowH * 0.32,
          size: fontSize,
          font: rIdx === 0 ? bold : regular,
          color: rIdx === 0 ? rgb(1, 1, 1) : rgb(0.12, 0.14, 0.18),
        });
      }
      y -= rowH;
    });
  }

  return { bytes: await doc.save({ useObjectStreams: true }), sheetNames: names };
}

export async function pdfToImages(
  data: Uint8Array,
  options: {
    format: 'jpg' | 'png';
    scale: number;
    quality: number;
    baseName: string;
    onProgress?: (pct: number, status: string) => void;
  }
): Promise<{ name: string; data: Uint8Array }[]> {
  const doc = await loadPdfJsDoc(data);
  const out: { name: string; data: Uint8Array }[] = [];
  const mime = options.format === 'png' ? 'image/png' : 'image/jpeg';

  for (let p = 1; p <= doc.numPages; p++) {
    options.onProgress?.(
      Math.round(((p - 1) / doc.numPages) * 100),
      `Rendering page ${p} of ${doc.numPages}...`
    );
    const canvas = await renderPageToCanvas(doc, p, options.scale);
    const blob = await canvasToBlob(canvas, mime, options.quality);
    out.push({
      name: `${options.baseName}_page-${p}.${options.format}`,
      data: new Uint8Array(await blob.arrayBuffer()),
    });
  }
  await doc.destroy();
  options.onProgress?.(100, 'Done');
  return out;
}

export interface TextLine {
  y: number;
  items: { x: number; str: string; height: number }[];
}

export async function extractStructuredLines(
  data: Uint8Array
): Promise<{ pageNumber: number; lines: TextLine[]; plainText: string }[]> {
  const doc = await loadPdfJsDoc(data);
  const pages: { pageNumber: number; lines: TextLine[]; plainText: string }[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const lines: TextLine[] = [];

    for (const raw of content.items) {
      if (!('str' in raw) || !raw.str.trim()) continue;
      const y = raw.transform[5];
      const x = raw.transform[4];
      const height = raw.height || Math.abs(raw.transform[0]) || 10;
      let line = lines.find((l) => Math.abs(l.y - y) < Math.max(3, height * 0.45));
      if (!line) {
        line = { y, items: [] };
        lines.push(line);
      }
      line.items.push({ x, str: raw.str, height });
    }

    lines.sort((a, b) => b.y - a.y);
    lines.forEach((l) => l.items.sort((a, b) => a.x - b.x));
    const plainText = lines.map((l) => l.items.map((it) => it.str).join(' ')).join('\n');
    pages.push({ pageNumber: p, lines, plainText });
  }
  await doc.destroy();
  return pages;
}

export async function pdfToMarkdown(data: Uint8Array): Promise<string> {
  const pages = await extractStructuredLines(data);
  const allHeights = pages.flatMap((p) => p.lines.flatMap((l) => l.items.map((i) => i.height)));
  const medianH = allHeights.length
    ? allHeights.sort((a, b) => a - b)[Math.floor(allHeights.length / 2)]
    : 10;

  const chunks: string[] = [];
  for (const page of pages) {
    if (pages.length > 1) chunks.push(`<!-- Page ${page.pageNumber} -->`);
    for (const line of page.lines) {
      const text = line.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const avgH = line.items.reduce((s, i) => s + i.height, 0) / line.items.length;
      if (avgH >= medianH * 1.65) {
        chunks.push(`\n# ${text}\n`);
      } else if (avgH >= medianH * 1.3) {
        chunks.push(`\n## ${text}\n`);
      } else if (/^[-•*]\s+/.test(text)) {
        chunks.push(`- ${text.replace(/^[-•*]\s+/, '')}`);
      } else {
        chunks.push(text);
      }
    }
    chunks.push('');
  }
  return chunks.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function pdfToWord(data: Uint8Array): Promise<Blob> {
  const pages = await extractStructuredLines(data);
  const allHeights = pages.flatMap((p) => p.lines.flatMap((l) => l.items.map((i) => i.height)));
  const medianH = allHeights.length
    ? allHeights.sort((a, b) => a - b)[Math.floor(allHeights.length / 2)]
    : 10;

  const children: Paragraph[] = [];
  pages.forEach((page, pIdx) => {
    if (pIdx > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
    for (const line of page.lines) {
      const text = line.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const avgH = line.items.reduce((s, i) => s + i.height, 0) / line.items.length;
      if (avgH >= medianH * 1.6) {
        children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_1 }));
      } else if (avgH >= medianH * 1.28) {
        children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_2 }));
      } else {
        children.push(new Paragraph({ children: [new TextRun({ text, size: 22 })] }));
      }
    }
  });

  const docx = new Document({ sections: [{ children }] });
  return Packer.toBlob(docx);
}

export async function pdfToExcel(data: Uint8Array): Promise<Uint8Array> {
  const pages = await extractStructuredLines(data);
  const wb = XLSX.utils.book_new();

  for (const page of pages) {
    const rows: string[][] = page.lines.map((line) => {
      const cells: string[] = [];
      let current = '';
      let prevEndX = -1000;
      for (const item of line.items) {
        if (prevEndX > -999 && item.x - prevEndX > 18) {
          cells.push(current.trim());
          current = item.str;
        } else {
          current = current ? `${current} ${item.str}` : item.str;
        }
        prevEndX = item.x + item.str.length * (item.height * 0.45);
      }
      if (current.trim()) cells.push(current.trim());
      return cells;
    });

    const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(No text detected)']]);
    XLSX.utils.book_append_sheet(wb, ws, `Page ${page.pageNumber}`.slice(0, 31));
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(out);
}

export async function pdfToPptx(
  data: Uint8Array,
  mode: 'visual' | 'editable',
  onProgress?: (pct: number, status: string) => void
): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';

  if (mode === 'editable') {
    const pages = await extractStructuredLines(data);
    pages.forEach((p, idx) => {
      onProgress?.(Math.round((idx / pages.length) * 95), `Creating slide ${idx + 1}...`);
      const slide = pptx.addSlide();
      const body = p.plainText.slice(0, 3500) || '(No extractable text on this page)';
      slide.addText(body, {
        x: 0.5,
        y: 0.4,
        w: 9.0,
        h: 4.8,
        fontSize: 12,
        color: '1E293B',
        valign: 'top',
      });
    });
  } else {
    const pdfDoc = await loadPdfJsDoc(data);
    for (let p = 1; p <= pdfDoc.numPages; p++) {
      onProgress?.(
        Math.round(((p - 1) / pdfDoc.numPages) * 95),
        `Rendering slide ${p} of ${pdfDoc.numPages}...`
      );
      const canvas = await renderPageToCanvas(pdfDoc, p, 1.8);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      const slide = pptx.addSlide();
      slide.addImage({
        data: dataUrl,
        x: 0,
        y: 0,
        w: '100%',
        h: '100%',
        sizing: { type: 'contain', w: 10, h: 5.625 },
      });
    }
    await pdfDoc.destroy();
  }

  onProgress?.(98, 'Packing presentation...');
  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  onProgress?.(100, 'Done');
  return blob;
}

export async function runOcrOnPdf(
  data: Uint8Array,
  lang: string,
  onProgress?: (pct: number, status: string) => void
): Promise<{ text: string; searchablePdf: Uint8Array }> {
  onProgress?.(5, `Initializing OCR engine (${lang})...`);
  const worker = await createWorker(lang, 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        onProgress?.(
          Math.min(95, Math.round(15 + (m.progress || 0) * 75)),
          `Recognizing text... ${Math.round((m.progress || 0) * 100)}%`
        );
      }
    },
  });

  const pdfJsDoc = await loadPdfJsDoc(data);
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica);
  const textParts: string[] = [];

  for (let p = 1; p <= pdfJsDoc.numPages; p++) {
    onProgress?.(
      10 + Math.round(((p - 1) / pdfJsDoc.numPages) * 80),
      `Scanning page ${p} of ${pdfJsDoc.numPages}...`
    );
    const origPage = await pdfJsDoc.getPage(p);
    const vp1 = origPage.getViewport({ scale: 1 });
    const canvas = await renderPageToCanvas(pdfJsDoc, p, 2.0);
    const result = await worker.recognize(canvas);
    const pageText = result.data.text || '';
    textParts.push(`--- Page ${p} ---\n${pageText.trim()}`);

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const page = out.addPage([vp1.width, vp1.height]);
    page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });

    const lines = result.data.text.split('\n').filter((l) => l.trim());
    const step = vp1.height / Math.max(1, lines.length);
    lines.forEach((line, idx) => {
      const safe = sanitizeWinAnsi(line.trim());
      if (!safe) return;
      page.drawText(safe, {
        x: 12,
        y: Math.max(6, vp1.height - (idx + 1) * step),
        size: Math.max(6, Math.min(12, step * 0.7)),
        font,
        opacity: 0.001,
      });
    });
  }

  await worker.terminate();
  await pdfJsDoc.destroy();
  onProgress?.(100, 'Done');
  return {
    text: textParts.join('\n\n'),
    searchablePdf: await out.save({ useObjectStreams: true }),
  };
}
