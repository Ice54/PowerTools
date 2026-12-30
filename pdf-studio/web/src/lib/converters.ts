import JSZip from 'jszip';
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

export async function pptxToPdf(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<{ bytes: Uint8Array; slideCount: number }> {
  onProgress?.(5, 'Opening PowerPoint archive...');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();

  // Read slide size (EMU -> PDF points: 1 pt = 12700 EMU)
  const EMU_PER_PT = 12700;
  let slideW = 720; // default 10in (4:3 or 16:9 overridden below)
  let slideH = 405; // default 5.625in (16:9)
  const presXml = await zip.file('ppt/presentation.xml')?.async('string');
  if (presXml) {
    const presDoc = parser.parseFromString(presXml, 'application/xml');
    const sldSz = presDoc.getElementsByTagName('p:sldSz')[0];
    if (sldSz) {
      const cx = Number(sldSz.getAttribute('cx'));
      const cy = Number(sldSz.getAttribute('cy'));
      if (cx > 0 && cy > 0) {
        slideW = cx / EMU_PER_PT;
        slideH = cy / EMU_PER_PT;
      }
    }
  }

  // Find slides ordered numerically
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  if (!slidePaths.length) {
    throw new Error('No slides found inside this .pptx file.');
  }

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const hexToRgbTuple = (hex: string): [number, number, number] => {
    const c = hex.replace('#', '');
    if (c.length !== 6) return [0.1, 0.12, 0.16];
    return [
      parseInt(c.slice(0, 2), 16) / 255,
      parseInt(c.slice(2, 4), 16) / 255,
      parseInt(c.slice(4, 6), 16) / 255,
    ];
  };

  for (let i = 0; i < slidePaths.length; i++) {
    onProgress?.(
      10 + Math.round((i / slidePaths.length) * 85),
      `Rendering slide ${i + 1} of ${slidePaths.length}...`
    );
    const spath = slidePaths[i];
    const xmlStr = await zip.file(spath)!.async('string');
    const xml = parser.parseFromString(xmlStr, 'application/xml');
    const page = doc.addPage([slideW, slideH]);

    // Slide background solid fill (if present)
    const bgFill = xml.getElementsByTagName('p:bgPr')[0]?.getElementsByTagName('a:srgbClr')[0];
    if (bgFill) {
      const hex = bgFill.getAttribute('val') || 'FFFFFF';
      const [r, g, b] = hexToRgbTuple(hex);
      page.drawRectangle({ x: 0, y: 0, width: slideW, height: slideH, color: rgb(r, g, b) });
    } else {
      page.drawRectangle({ x: 0, y: 0, width: slideW, height: slideH, color: rgb(1, 1, 1) });
    }

    // Read slide relationships for embedded images
    const relMap: Record<string, string> = {};
    const slideName = spath.split('/').pop()!;
    const relsStr = await zip.file(`ppt/slides/_rels/${slideName}.rels`)?.async('string');
    if (relsStr) {
      const relsDoc = parser.parseFromString(relsStr, 'application/xml');
      const rels = Array.from(relsDoc.getElementsByTagName('Relationship'));
      for (const rel of rels) {
        const id = rel.getAttribute('Id') || '';
        const target = rel.getAttribute('Target') || '';
        if (id && target) {
          relMap[id] = target.replace(/^\.\.\//, 'ppt/').replace(/^\//, '');
        }
      }
    }

    // Render images (p:pic)
    const pics = Array.from(xml.getElementsByTagName('p:pic'));
    for (const pic of pics) {
      const blip = pic.getElementsByTagName('a:blip')[0];
      const rid = blip?.getAttribute('r:embed') || '';
      const mediaPath = relMap[rid];
      const mediaFile = mediaPath ? zip.file(mediaPath) : null;
      if (!mediaFile) continue;

      const xfrm = pic.getElementsByTagName('a:xfrm')[0];
      const off = xfrm?.getElementsByTagName('a:off')[0];
      const ext = xfrm?.getElementsByTagName('a:ext')[0];
      const x = Number(off?.getAttribute('x') || 0) / EMU_PER_PT;
      const yTop = Number(off?.getAttribute('y') || 0) / EMU_PER_PT;
      const w = Number(ext?.getAttribute('cx') || EMU_PER_PT * 100) / EMU_PER_PT;
      const h = Number(ext?.getAttribute('cy') || EMU_PER_PT * 100) / EMU_PER_PT;

      try {
        const imgBytes = await mediaFile.async('uint8array');
        const lower = mediaPath.toLowerCase();
        let embedded;
        if (lower.endsWith('.png')) embedded = await doc.embedPng(imgBytes);
        else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) embedded = await doc.embedJpg(imgBytes);
        else continue;
        page.drawImage(embedded, {
          x,
          y: slideH - yTop - h,
          width: w,
          height: h,
        });
      } catch {
        // skip unsupported image codecs
      }
    }

    // Render shapes and text boxes (p:sp)
    const shapes = Array.from(xml.getElementsByTagName('p:sp'));
    for (const sp of shapes) {
      const spPr = sp.getElementsByTagName('p:spPr')[0];
      const xfrm = spPr?.getElementsByTagName('a:xfrm')[0];
      const off = xfrm?.getElementsByTagName('a:off')[0];
      const ext = xfrm?.getElementsByTagName('a:ext')[0];
      const x = off ? Number(off.getAttribute('x')) / EMU_PER_PT : 36;
      const yTop = off ? Number(off.getAttribute('y')) / EMU_PER_PT : 36;
      const w = ext ? Number(ext.getAttribute('cx')) / EMU_PER_PT : slideW - 72;
      const h = ext ? Number(ext.getAttribute('cy')) / EMU_PER_PT : 60;

      // Optional shape fill color
      const solidFill = spPr?.getElementsByTagName('a:solidFill')[0]?.getElementsByTagName('a:srgbClr')[0];
      if (solidFill && w > 2 && h > 2) {
        const [r, g, b] = hexToRgbTuple(solidFill.getAttribute('val') || 'EEEEEE');
        page.drawRectangle({ x, y: slideH - yTop - h, width: w, height: h, color: rgb(r, g, b) });
      }

      const txBody = sp.getElementsByTagName('p:txBody')[0];
      if (!txBody) continue;
      const paragraphs = Array.from(txBody.getElementsByTagName('a:p'));
      let cursorY = slideH - yTop - 6;

      for (const pEl of paragraphs) {
        const runs = Array.from(pEl.getElementsByTagName('a:r'));
        const text = runs
          .map((r) => r.getElementsByTagName('a:t')[0]?.textContent || '')
          .join('')
          .trim();
        if (!text) {
          cursorY -= 8;
          continue;
        }
        const firstRPr = runs[0]?.getElementsByTagName('a:rPr')[0];
        const szAttr = Number(firstRPr?.getAttribute('sz') || 0);
        const fontSize = szAttr > 0 ? Math.max(7, Math.min(48, szAttr / 100)) : 16;
        const isBold = firstRPr?.getAttribute('b') === '1';
        const clrEl = firstRPr?.getElementsByTagName('a:solidFill')[0]?.getElementsByTagName('a:srgbClr')[0];
        const [r, g, b] = clrEl ? hexToRgbTuple(clrEl.getAttribute('val') || '1E293B') : [0.1, 0.12, 0.16];
        const useFont = isBold ? bold : regular;
        const lines = wrapTextLines(text, useFont, fontSize, Math.max(40, w - 8));

        for (const line of lines) {
          if (cursorY - fontSize < 6) break;
          page.drawText(line, {
            x: x + 4,
            y: cursorY - fontSize,
            size: fontSize,
            font: useFont,
            color: rgb(r, g, b),
          });
          cursorY -= fontSize * 1.28;
        }
        cursorY -= fontSize * 0.2;
      }
    }
  }

  onProgress?.(100, 'Done');
  return { bytes: await doc.save({ useObjectStreams: true }), slideCount: slidePaths.length };
}

export async function textPagesToPdf(
  pageTexts: string[],
  pageSize: 'a4' | 'letter' = 'a4'
): Promise<Uint8Array> {
  const [pw, ph] = PAGE_SIZES[pageSize];
  const margin = 48;
  const maxW = pw - margin * 2;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 10.5;
  const lh = size * 1.45;

  for (const raw of pageTexts) {
    let page = doc.addPage([pw, ph]);
    let y = ph - margin;
    const paragraphs = raw.split(/\n+/);
    for (const para of paragraphs) {
      if (!para.trim()) {
        y -= lh * 0.6;
        continue;
      }
      const lines = wrapTextLines(para, font, size, maxW);
      for (const line of lines) {
        if (y - lh < margin) {
          page = doc.addPage([pw, ph]);
          y = ph - margin;
        }
        page.drawText(line, {
          x: margin,
          y: y - size,
          size,
          font,
          color: rgb(0.1, 0.12, 0.16),
        });
        y -= lh;
      }
      y -= lh * 0.3;
    }
  }
  return doc.save({ useObjectStreams: true });
}

export async function runOcrOnPdf(
  data: Uint8Array,
  lang: string,
  onProgress?: (pct: number, status: string) => void
): Promise<{ text: string; searchablePdf: Uint8Array; wordCount: number }> {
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
  let totalWords = 0;

  for (let p = 1; p <= pdfJsDoc.numPages; p++) {
    onProgress?.(
      10 + Math.round(((p - 1) / pdfJsDoc.numPages) * 80),
      `Scanning page ${p} of ${pdfJsDoc.numPages}...`
    );
    const origPage = await pdfJsDoc.getPage(p);
    const vp1 = origPage.getViewport({ scale: 1 });
    const canvas = await renderPageToCanvas(pdfJsDoc, p, 2.0);
    // Request blocks output so Tesseract.js v6 returns per-word bounding boxes
    const result = await worker.recognize(canvas, {}, { blocks: true });
    const pageText = result.data.text || '';
    textParts.push(`--- Page ${p} ---\n${pageText.trim()}`);

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const page = out.addPage([vp1.width, vp1.height]);
    page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });

    const scaleX = vp1.width / canvas.width;
    const scaleY = vp1.height / canvas.height;
    let placedWords = 0;

    // Place each recognized word at its exact OCR bounding box!
    const blocks = result.data.blocks || [];
    for (const block of blocks) {
      for (const para of block.paragraphs || []) {
        for (const line of para.lines || []) {
          for (const word of line.words || []) {
            const safe = sanitizeWinAnsi((word.text || '').trim());
            if (!safe || !word.bbox) continue;
            const { x0, y0, x1, y1 } = word.bbox;
            const boxW = Math.max(1, (x1 - x0) * scaleX);
            const boxH = Math.max(4, (y1 - y0) * scaleY);
            const fontSize = Math.max(4, Math.min(48, boxH * 0.92));
            const pdfX = x0 * scaleX;
            const pdfY = Math.max(1, vp1.height - y1 * scaleY);
            // Adjust font size horizontally if standard Helvetica width overshoots the word box
            const naturalW = Math.max(0.1, font.widthOfTextAtSize(safe, fontSize));
            const fittedSize = naturalW > boxW * 1.15 ? Math.max(3.5, fontSize * (boxW / naturalW)) : fontSize;
            page.drawText(safe, {
              x: pdfX,
              y: pdfY,
              size: fittedSize,
              font,
              opacity: 0.001,
            });
            placedWords++;
          }
        }
      }
    }

    totalWords += placedWords;

    // Fallback if blocks were unavailable in a particular language pack
    if (placedWords === 0) {
      const lines = pageText.split('\n').filter((l) => l.trim());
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
  }

  await worker.terminate();
  await pdfJsDoc.destroy();
  onProgress?.(100, 'Done');
  return {
    text: textParts.join('\n\n'),
    searchablePdf: await out.save({ useObjectStreams: true }),
    wordCount: totalWords,
  };
}
