import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  PDFName,
  PDFString,
  PDFArray,
  PDFStream,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
} from '@cantoo/pdf-lib';
import {
  loadPdfJsDoc,
  renderPageToCanvas,
  canvasToBlob,
  hexToRgbNormalized,
  sanitizeWinAnsi,
  parseRangeGroups,
} from './pdfUtils';

export interface OrganizedPageSpec {
  sourceIndex: number; // -1 for blank page
  pageIndex: number; // 0-based page index in source
  rotation: number; // extra rotation degrees (0, 90, 180, 270)
  width?: number;
  height?: number;
}

export async function mergePdfs(files: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const data of files) {
    const src = await PDFDocument.load(data, { ignoreEncryption: true });
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const page of copied) {
      merged.addPage(page);
    }
  }
  return merged.save({ useObjectStreams: true });
}

export async function buildOrganizedPdf(
  sources: Uint8Array[],
  specs: OrganizedPageSpec[]
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const loadedDocs = await Promise.all(
    sources.map((s) => PDFDocument.load(s, { ignoreEncryption: true }))
  );

  for (const spec of specs) {
    if (spec.sourceIndex === -1) {
      out.addPage([spec.width || 595.28, spec.height || 841.89]);
      continue;
    }
    const src = loadedDocs[spec.sourceIndex];
    const [copied] = await out.copyPages(src, [spec.pageIndex]);
    if (spec.rotation) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees((current + spec.rotation) % 360));
    }
    out.addPage(copied);
  }
  return out.save({ useObjectStreams: true });
}

export type SplitMode = 'ranges' | 'fixed' | 'all' | 'size';

export async function splitPdfByMaxSize(
  data: Uint8Array,
  maxBytes: number,
  baseName: string,
  onProgress?: (pct: number, status: string) => void
): Promise<{ parts: { name: string; data: Uint8Array }[]; oversizedPages: number[] }> {
  const src = await PDFDocument.load(data, { ignoreEncryption: true });
  const total = src.getPageCount();
  const parts: { name: string; data: Uint8Array }[] = [];
  const oversizedPages: number[] = [];

  let currentIndices: number[] = [];
  let lastValidBytes: Uint8Array | null = null;

  const flushChunk = async (indices: number[], cachedBytes?: Uint8Array | null) => {
    let bytes = cachedBytes;
    if (!bytes) {
      const doc = await PDFDocument.create();
      const copied = await doc.copyPages(src, indices);
      copied.forEach((p) => doc.addPage(p));
      bytes = await doc.save({ useObjectStreams: true });
    }
    const first = indices[0] + 1;
    const last = indices[indices.length - 1] + 1;
    const label = first === last ? `page-${first}` : `pages-${first}-${last}`;
    parts.push({ name: `${baseName}_${label}.pdf`, data: bytes });
  };

  for (let i = 0; i < total; i++) {
    onProgress?.(Math.round((i / total) * 95), `Packing page ${i + 1} of ${total}...`);
    const candidate = [...currentIndices, i];
    const testDoc = await PDFDocument.create();
    const copied = await testDoc.copyPages(src, candidate);
    copied.forEach((p) => testDoc.addPage(p));
    const testBytes = await testDoc.save({ useObjectStreams: true });

    if (testBytes.byteLength <= maxBytes) {
      currentIndices = candidate;
      lastValidBytes = testBytes;
    } else if (currentIndices.length > 0) {
      await flushChunk(currentIndices, lastValidBytes);
      // Test page i alone
      const singleDoc = await PDFDocument.create();
      const [singlePage] = await singleDoc.copyPages(src, [i]);
      singleDoc.addPage(singlePage);
      const singleBytes = await singleDoc.save({ useObjectStreams: true });
      if (singleBytes.byteLength > maxBytes) {
        oversizedPages.push(i + 1);
        await flushChunk([i], singleBytes);
        currentIndices = [];
        lastValidBytes = null;
      } else {
        currentIndices = [i];
        lastValidBytes = singleBytes;
      }
    } else {
      oversizedPages.push(i + 1);
      await flushChunk([i], testBytes);
      currentIndices = [];
      lastValidBytes = null;
    }
  }

  if (currentIndices.length > 0) {
    await flushChunk(currentIndices, lastValidBytes);
  }

  onProgress?.(100, 'Done');
  return { parts, oversizedPages };
}

export async function createNUpPdf(
  data: Uint8Array,
  options: {
    pagesPerSheet: 2 | 4 | 6;
    orientation: 'portrait' | 'landscape';
    marginPt?: number;
    drawBorders?: boolean;
  },
  onProgress?: (pct: number, status: string) => void
): Promise<Uint8Array> {
  const pdfJsDoc = await loadPdfJsDoc(data);
  const total = pdfJsDoc.numPages;
  const out = await PDFDocument.create();

  const isLand = options.orientation === 'landscape';
  const pw = isLand ? 841.89 : 595.28;
  const ph = isLand ? 595.28 : 841.89;
  const margin = options.marginPt ?? 22;
  const gap = 14;

  const cols =
    options.pagesPerSheet === 2
      ? isLand
        ? 2
        : 1
      : options.pagesPerSheet === 4
      ? 2
      : isLand
      ? 3
      : 2;
  const rows = Math.ceil(options.pagesPerSheet / cols);
  const cellW = (pw - margin * 2 - gap * (cols - 1)) / cols;
  const cellH = (ph - margin * 2 - gap * (rows - 1)) / rows;

  let sheet = out.addPage([pw, ph]);
  for (let p = 1; p <= total; p++) {
    onProgress?.(Math.round(((p - 1) / total) * 95), `Placing page ${p} of ${total}...`);
    const slot = (p - 1) % options.pagesPerSheet;
    if (p > 1 && slot === 0) sheet = out.addPage([pw, ph]);

    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const x0 = margin + col * (cellW + gap);
    const y0 = ph - margin - (row + 1) * cellH - row * gap;

    const canvas = await renderPageToCanvas(pdfJsDoc, p, 1.5);
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.88);
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const scale = Math.min(cellW / canvas.width, cellH / canvas.height);
    const dw = canvas.width * scale;
    const dh = canvas.height * scale;
    const dx = x0 + (cellW - dw) / 2;
    const dy = y0 + (cellH - dh) / 2;

    sheet.drawImage(img, { x: dx, y: dy, width: dw, height: dh });
    if (options.drawBorders) {
      sheet.drawRectangle({
        x: dx,
        y: dy,
        width: dw,
        height: dh,
        borderWidth: 0.75,
        borderColor: rgb(0.65, 0.7, 0.78),
      });
    }
  }
  await pdfJsDoc.destroy();
  onProgress?.(100, 'Done');
  return out.save({ useObjectStreams: true });
}

export async function convertPdfToGrayscale(
  data: Uint8Array,
  onProgress?: (pct: number, status: string) => void
): Promise<Uint8Array> {
  const pdfJsDoc = await loadPdfJsDoc(data);
  const total = pdfJsDoc.numPages;
  const out = await PDFDocument.create();

  for (let p = 1; p <= total; p++) {
    onProgress?.(Math.round(((p - 1) / total) * 95), `Converting page ${p} of ${total} to grayscale...`);
    const origPage = await pdfJsDoc.getPage(p);
    const vp1 = origPage.getViewport({ scale: 1 });
    const canvas = await renderPageToCanvas(pdfJsDoc, p, 1.8);
    const ctx = canvas.getContext('2d')!;
    const im = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      d[i] = g;
      d[i + 1] = g;
      d[i + 2] = g;
    }
    ctx.putImageData(im, 0, 0);
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const page = out.addPage([vp1.width, vp1.height]);
    page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
  }
  await pdfJsDoc.destroy();
  onProgress?.(100, 'Done');
  return out.save({ useObjectStreams: true });
}

export async function splitPdf(
  data: Uint8Array,
  options: {
    mode: SplitMode;
    rangesText: string;
    mergeRanges: boolean;
    fixedSize: number;
    baseName: string;
  }
): Promise<{ name: string; data: Uint8Array }[]> {
  const src = await PDFDocument.load(data, { ignoreEncryption: true });
  const total = src.getPageCount();
  const groups: number[][] = [];

  if (options.mode === 'all') {
    for (let i = 1; i <= total; i++) groups.push([i]);
  } else if (options.mode === 'fixed') {
    const step = Math.max(1, options.fixedSize);
    for (let i = 1; i <= total; i += step) {
      const g: number[] = [];
      for (let j = i; j < i + step && j <= total; j++) g.push(j);
      groups.push(g);
    }
  } else {
    const parsed = parseRangeGroups(options.rangesText, total);
    if (!parsed.length) throw new Error('Enter at least one valid page range (e.g. 1-3, 5).');
    if (options.mergeRanges) {
      groups.push(parsed.flat());
    } else {
      groups.push(...parsed);
    }
  }

  const results: { name: string; data: Uint8Array }[] = [];
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const out = await PDFDocument.create();
    const pages = await out.copyPages(
      src,
      group.map((p) => p - 1)
    );
    for (const pg of pages) out.addPage(pg);
    const bytes = await out.save({ useObjectStreams: true });
    const label =
      group.length === 1
        ? `page-${group[0]}`
        : `pages-${group[0]}-${group[group.length - 1]}`;
    results.push({
      name: `${options.baseName}_${label}.pdf`,
      data: bytes,
    });
  }
  return results;
}

export type CompressionLevel = 'extreme' | 'recommended' | 'less' | 'lossless';

export async function compressPdf(
  data: Uint8Array,
  level: CompressionLevel,
  onProgress?: (pct: number, status: string) => void
): Promise<{ bytes: Uint8Array; note: string }> {
  if (level === 'lossless') {
    onProgress?.(40, 'Re-packing object streams...');
    const doc = await PDFDocument.load(data, { ignoreEncryption: true });
    const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
    onProgress?.(100, 'Done');
    if (bytes.byteLength >= data.byteLength) {
      return {
        bytes: data,
        note: 'Already well-optimized (kept original to avoid bloating size).',
      };
    }
    return { bytes, note: 'Losslessly repacked PDF object streams.' };
  }

  const config = {
    extreme: { scale: 1.0, quality: 0.42 },
    recommended: { scale: 1.45, quality: 0.65 },
    less: { scale: 2.0, quality: 0.82 },
  }[level];

  const pdfJsDoc = await loadPdfJsDoc(data);
  const out = await PDFDocument.create();
  const total = pdfJsDoc.numPages;

  for (let p = 1; p <= total; p++) {
    onProgress?.(Math.round(((p - 1) / total) * 95), `Compressing page ${p} of ${total}...`);
    const origPage = await pdfJsDoc.getPage(p);
    const vp1 = origPage.getViewport({ scale: 1 });
    const canvas = await renderPageToCanvas(pdfJsDoc, p, config.scale);
    const blob = await canvasToBlob(canvas, 'image/jpeg', config.quality);
    const imgBytes = new Uint8Array(await blob.arrayBuffer());
    const img = await out.embedJpg(imgBytes);
    const page = out.addPage([vp1.width, vp1.height]);
    page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
  }
  await pdfJsDoc.destroy();
  onProgress?.(98, 'Saving compressed PDF...');
  const bytes = await out.save({ useObjectStreams: true });
  onProgress?.(100, 'Done');

  if (bytes.byteLength >= data.byteLength && level === 'less') {
    const lossless = await PDFDocument.load(data, { ignoreEncryption: true });
    const repacked = await lossless.save({ useObjectStreams: true });
    if (repacked.byteLength < data.byteLength) {
      return {
        bytes: repacked,
        note: 'Vector document detected — applied lossless compression instead for a smaller file.',
      };
    }
    return {
      bytes: data,
      note: 'Original file was already smaller than compressed output. Try Recommended or Extreme.',
    };
  }
  return {
    bytes,
    note: `Re-encoded ${total} page(s) using ${level} compression.`,
  };
}

export async function repairPdf(
  data: Uint8Array,
  onProgress?: (pct: number, status: string) => void
): Promise<{ bytes: Uint8Array; method: string; pageCount: number }> {
  onProgress?.(15, 'Attempting structural rebuild...');
  try {
    const src = await PDFDocument.load(data, {
      ignoreEncryption: true,
      updateMetadata: false,
      throwOnInvalidObject: false,
    });
    const out = await PDFDocument.create();
    const indices = src.getPageIndices();
    for (let i = 0; i < indices.length; i++) {
      onProgress?.(20 + Math.round((i / Math.max(1, indices.length)) * 60), `Recovering page ${i + 1}...`);
      const [pg] = await out.copyPages(src, [indices[i]]);
      out.addPage(pg);
    }
    const bytes = await out.save({ useObjectStreams: true });
    onProgress?.(100, 'Repaired');
    return {
      bytes,
      method: 'Structural XREF & stream rebuild (vector quality preserved)',
      pageCount: indices.length,
    };
  } catch {
    onProgress?.(35, 'Deep scan fallback via PDF renderer...');
    const pdfJsDoc = await loadPdfJsDoc(data);
    const out = await PDFDocument.create();
    for (let p = 1; p <= pdfJsDoc.numPages; p++) {
      onProgress?.(
        35 + Math.round(((p - 1) / pdfJsDoc.numPages) * 60),
        `Reconstructing page ${p} of ${pdfJsDoc.numPages}...`
      );
      const origPage = await pdfJsDoc.getPage(p);
      const vp1 = origPage.getViewport({ scale: 1 });
      const canvas = await renderPageToCanvas(pdfJsDoc, p, 2.0);
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
      const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const page = out.addPage([vp1.width, vp1.height]);
      page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
    }
    const pageCount = pdfJsDoc.numPages;
    await pdfJsDoc.destroy();
    const bytes = await out.save({ useObjectStreams: true });
    onProgress?.(100, 'Recovered');
    return {
      bytes,
      method: 'Deep visual reconstruction fallback',
      pageCount,
    };
  }
}

export async function rotatePdf(
  data: Uint8Array,
  angleDelta: number,
  target: 'all' | 'portrait' | 'landscape'
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const current = page.getRotation().angle;
    const isRotated90 = Math.abs(current % 180) === 90;
    const effW = isRotated90 ? height : width;
    const effH = isRotated90 ? width : height;
    const isPortrait = effH >= effW;
    if (
      target === 'all' ||
      (target === 'portrait' && isPortrait) ||
      (target === 'landscape' && !isPortrait)
    ) {
      page.setRotation(degrees((current + angleDelta + 360) % 360));
    }
  }
  return doc.save({ useObjectStreams: true });
}

export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'mid-left'
  | 'center'
  | 'mid-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'mosaic';

export interface WatermarkOptions {
  kind: 'text' | 'image';
  text: string;
  fontSize: number;
  color: string;
  opacity: number;
  rotation: number;
  position: WatermarkPosition;
  layer: 'over' | 'under';
  imageBytes?: Uint8Array;
  imageMime?: string;
  imageScale?: number;
  fromPage: number;
  toPage: number;
}

export async function watermarkPdf(
  data: Uint8Array,
  opts: WatermarkOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const { r, g, b } = hexToRgbNormalized(opts.color || '#dc2626');
  const pages = doc.getPages();
  const safeText = sanitizeWinAnsi(opts.text || 'CONFIDENTIAL');

  let embeddedImg = null;
  if (opts.kind === 'image' && opts.imageBytes) {
    const isPng = opts.imageMime?.includes('png');
    embeddedImg = isPng
      ? await doc.embedPng(opts.imageBytes)
      : await doc.embedJpg(opts.imageBytes);
  }

  const start = Math.max(1, opts.fromPage || 1);
  const end = Math.min(pages.length, opts.toPage || pages.length);

  for (let i = start - 1; i < end; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();
    const margin = 36;

    const getCoords = (pos: WatermarkPosition, elW: number, elH: number) => {
      const col =
        pos.includes('left')
          ? margin
          : pos.includes('right')
          ? width - elW - margin
          : (width - elW) / 2;
      const row =
        pos.includes('top')
          ? height - elH - margin
          : pos.includes('bottom')
          ? margin
          : (height - elH) / 2;
      return { x: col, y: row };
    };

    const drawOnPage = () => {
      if (opts.kind === 'text') {
        const textWidth = font.widthOfTextAtSize(safeText, opts.fontSize);
        const textHeight = font.heightAtSize(opts.fontSize);
        if (opts.position === 'mosaic') {
          const stepX = Math.max(textWidth + 70, 180);
          const stepY = Math.max(textHeight + 90, 140);
          for (let y = 20; y < height; y += stepY) {
            for (let x = -20; x < width; x += stepX) {
              page.drawText(safeText, {
                x,
                y,
                size: opts.fontSize,
                font,
                color: rgb(r, g, b),
                opacity: opts.opacity,
                rotate: degrees(opts.rotation),
              });
            }
          }
        } else {
          const { x, y } = getCoords(opts.position, textWidth, textHeight);
          page.drawText(safeText, {
            x,
            y,
            size: opts.fontSize,
            font,
            color: rgb(r, g, b),
            opacity: opts.opacity,
            rotate: degrees(opts.rotation),
          });
        }
      } else if (embeddedImg) {
        const scale = opts.imageScale ?? 0.35;
        const iw = Math.min(width * scale, embeddedImg.width);
        const ih = (embeddedImg.height / embeddedImg.width) * iw;
        if (opts.position === 'mosaic') {
          for (let y = 20; y < height; y += ih + 90) {
            for (let x = 20; x < width; x += iw + 90) {
              page.drawImage(embeddedImg, {
                x,
                y,
                width: iw,
                height: ih,
                opacity: opts.opacity,
                rotate: degrees(opts.rotation),
              });
            }
          }
        } else {
          const { x, y } = getCoords(opts.position, iw, ih);
          page.drawImage(embeddedImg, {
            x,
            y,
            width: iw,
            height: ih,
            opacity: opts.opacity,
            rotate: degrees(opts.rotation),
          });
        }
      }
    };

    if (opts.layer === 'under') {
      // Save current content streams, prepend watermark by capturing node index
      const existingContents = page.node.get(PDFName.of('Contents'));
      drawOnPage();
      const updatedContents = page.node.get(PDFName.of('Contents'));
      if (existingContents && updatedContents instanceof PDFArray && updatedContents.size() > 1) {
        const lastIdx = updatedContents.size() - 1;
        const wmStream = updatedContents.get(lastIdx);
        updatedContents.remove(lastIdx);
        updatedContents.insert(0, wmStream);
      }
    } else {
      drawOnPage();
    }
  }
  return doc.save({ useObjectStreams: true });
}

export interface PageNumberOptions {
  position:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';
  facingPages: boolean;
  skipCover: boolean;
  startNumber: number;
  margin: 'small' | 'recommended' | 'big';
  format: 'number' | 'page-n' | 'n-of-total' | 'page-n-of-total' | 'bates';
  fontSize: number;
  color: string;
  batesPrefix?: string;
  batesSuffix?: string;
  batesDigits?: number;
}

export async function addPageNumbers(
  data: Uint8Array,
  opts: PageNumberOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const { r, g, b } = hexToRgbNormalized(opts.color || '#334155');
  const pages = doc.getPages();
  const total = pages.length;
  const pad = { small: 18, recommended: 34, big: 54 }[opts.margin];

  for (let i = 0; i < total; i++) {
    if (opts.skipCover && i === 0) continue;
    const displayNum = opts.startNumber + (opts.skipCover ? i - 1 : i);
    const displayTotal = opts.skipCover ? total - 1 + opts.startNumber - 1 : total + opts.startNumber - 1;
    let label = String(displayNum);
    if (opts.format === 'page-n') label = `Page ${displayNum}`;
    if (opts.format === 'n-of-total') label = `${displayNum} / ${displayTotal}`;
    if (opts.format === 'page-n-of-total') label = `Page ${displayNum} of ${displayTotal}`;
    if (opts.format === 'bates') {
      const padded = String(displayNum).padStart(Math.max(1, opts.batesDigits ?? 6), '0');
      label = sanitizeWinAnsi(`${opts.batesPrefix || ''}${padded}${opts.batesSuffix || ''}`);
    }

    const page = pages[i];
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(label, opts.fontSize);

    let effectivePos = opts.position;
    if (opts.facingPages && i % 2 === 1) {
      if (effectivePos.includes('left')) effectivePos = effectivePos.replace('left', 'right') as PageNumberOptions['position'];
      else if (effectivePos.includes('right')) effectivePos = effectivePos.replace('right', 'left') as PageNumberOptions['position'];
    }

    const x = effectivePos.includes('left')
      ? pad
      : effectivePos.includes('right')
      ? width - tw - pad
      : (width - tw) / 2;
    const y = effectivePos.includes('top') ? height - pad - opts.fontSize / 2 : pad;

    page.drawText(label, { x, y, size: opts.fontSize, font, color: rgb(r, g, b) });
  }
  return doc.save({ useObjectStreams: true });
}

export async function cropPdf(
  data: Uint8Array,
  marginsFraction: { top: number; bottom: number; left: number; right: number },
  pageIndex: number | 'all'
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    if (pageIndex !== 'all' && idx !== pageIndex) return;
    const { width, height } = page.getSize();
    const x = width * Math.max(0, Math.min(0.45, marginsFraction.left));
    const y = height * Math.max(0, Math.min(0.45, marginsFraction.bottom));
    const w = width * Math.max(0.1, 1 - marginsFraction.left - marginsFraction.right);
    const h = height * Math.max(0.1, 1 - marginsFraction.top - marginsFraction.bottom);
    page.setCropBox(x, y, w, h);
    page.setMediaBox(x, y, w, h);
  });
  return doc.save({ useObjectStreams: true });
}

export async function protectPdf(
  data: Uint8Array,
  options: {
    userPassword: string;
    ownerPassword?: string;
    allowPrinting: boolean;
    allowCopying: boolean;
    allowModifying: boolean;
    allowAnnotating: boolean;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  doc.encrypt({
    userPassword: options.userPassword,
    ownerPassword: options.ownerPassword || options.userPassword,
    permissions: {
      printing: options.allowPrinting ? 'highResolution' : false,
      copying: options.allowCopying,
      modifying: options.allowModifying,
      annotating: options.allowAnnotating,
    },
  });
  return doc.save();
}

export async function unlockPdf(data: Uint8Array, password: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { password });
  // Re-save without calling encrypt -> outputs decrypted unrestricted PDF
  return doc.save({ useObjectStreams: true });
}

export interface RedactionBox {
  pageIndex: number; // 0-based
  xFrac: number;
  yFrac: number;
  wFrac: number;
  hFrac: number;
  color: string;
}

/**
 * Permanently burns redaction boxes by rasterizing affected pages
 * so underlying text/vectors cannot be extracted or copied.
 */
export async function redactPdf(
  data: Uint8Array,
  boxes: RedactionBox[],
  onProgress?: (pct: number, status: string) => void
): Promise<Uint8Array> {
  const affectedPages = new Set(boxes.map((b) => b.pageIndex));
  const srcDoc = await PDFDocument.load(data, { ignoreEncryption: true });
  const pdfJsDoc = await loadPdfJsDoc(data);
  const out = await PDFDocument.create();
  const total = srcDoc.getPageCount();

  for (let i = 0; i < total; i++) {
    onProgress?.(Math.round((i / total) * 95), `Sanitizing page ${i + 1} of ${total}...`);
    if (!affectedPages.has(i)) {
      const [copied] = await out.copyPages(srcDoc, [i]);
      out.addPage(copied);
      continue;
    }

    const origPage = await pdfJsDoc.getPage(i + 1);
    const vp1 = origPage.getViewport({ scale: 1 });
    const canvas = await renderPageToCanvas(pdfJsDoc, i + 1, 2.0);
    const ctx = canvas.getContext('2d')!;
    for (const box of boxes.filter((b) => b.pageIndex === i)) {
      ctx.fillStyle = box.color || '#000000';
      ctx.fillRect(
        box.xFrac * canvas.width,
        box.yFrac * canvas.height,
        box.wFrac * canvas.width,
        box.hFrac * canvas.height
      );
    }
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const page = out.addPage([vp1.width, vp1.height]);
    page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
  }

  await pdfJsDoc.destroy();
  onProgress?.(100, 'Done');
  return out.save({ useObjectStreams: true });
}

export async function convertToPdfA(
  data: Uint8Array,
  title: string,
  conformance: '1b' | '2b' | '3b' = '2b'
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  const nowIso = new Date().toISOString();
  const safeTitle = title || doc.getTitle() || 'Archival Document';
  doc.setTitle(safeTitle);
  doc.setProducer('PowerTools PDF Studio (PDF/A Archival Export)');
  doc.setCreator('PowerTools PDF Studio');
  doc.setModificationDate(new Date());

  const part = conformance[0];
  const conf = conformance[1].toUpperCase();
  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const xmp = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
      <pdfaid:part>${part}</pdfaid:part>
      <pdfaid:conformance>${conf}</pdfaid:conformance>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(safeTitle)}</rdf:li></rdf:Alt></dc:title>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
      <xmp:ModifyDate>${nowIso}</xmp:ModifyDate>
      <xmp:CreatorTool>PowerTools PDF Studio</xmp:CreatorTool>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

  const xmpBytes = new TextEncoder().encode(xmp);
  const metadataStream = doc.context.stream(xmpBytes, {
    Type: 'Metadata',
    Subtype: 'XML',
    Length: xmpBytes.length,
  });
  const ref = doc.context.register(metadataStream);
  doc.catalog.set(PDFName.of('Metadata'), ref);
  return doc.save({ useObjectStreams: false });
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pageCount: number;
}

export async function getPdfMetadata(data: Uint8Array): Promise<PdfMetadataInfo> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true, updateMetadata: false });
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    pageCount: doc.getPageCount(),
  };
}

export async function updatePdfMetadata(
  data: Uint8Array,
  meta: Partial<PdfMetadataInfo>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true, updateMetadata: false });
  if (meta.title !== undefined) doc.setTitle(meta.title);
  if (meta.author !== undefined) doc.setAuthor(meta.author);
  if (meta.subject !== undefined) doc.setSubject(meta.subject);
  if (meta.keywords !== undefined) {
    const kws = meta.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    doc.setKeywords(kws);
  }
  if (meta.creator !== undefined) doc.setCreator(meta.creator);
  if (meta.producer !== undefined) doc.setProducer(meta.producer);
  doc.setModificationDate(new Date());
  return doc.save({ useObjectStreams: true });
}

export interface ExtractedFormField {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'other';
  value: string | boolean;
  options?: string[];
}

export async function readFormFields(data: Uint8Array): Promise<ExtractedFormField[]> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  const form = doc.getForm();
  return form.getFields().map((field) => {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      return { name, type: 'text', value: field.getText() || '' };
    }
    if (field instanceof PDFCheckBox) {
      return { name, type: 'checkbox', value: field.isChecked() };
    }
    if (field instanceof PDFDropdown) {
      return {
        name,
        type: 'dropdown',
        value: field.getSelected()[0] || '',
        options: field.getOptions(),
      };
    }
    if (field instanceof PDFRadioGroup) {
      return {
        name,
        type: 'radio',
        value: field.getSelected() || '',
        options: field.getOptions(),
      };
    }
    return { name, type: 'other', value: '' };
  });
}

export async function fillAndSaveForm(
  data: Uint8Array,
  values: Record<string, string | boolean>,
  newFields: {
    pageIndex: number;
    type: 'text' | 'checkbox';
    label: string;
    xFrac: number;
    yFrac: number;
    wFrac: number;
    hFrac: number;
  }[],
  flatten: boolean
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  const form = doc.getForm();

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const val = values[name];
    try {
      if (field instanceof PDFTextField) field.setText(String(val));
      else if (field instanceof PDFCheckBox) {
        if (val) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown) {
        if (val) field.select(String(val));
      } else if (field instanceof PDFRadioGroup) {
        if (val) field.select(String(val));
      }
    } catch {
      // skip invalid option mismatch
    }
  }

  const pages = doc.getPages();
  for (let i = 0; i < newFields.length; i++) {
    const nf = newFields[i];
    const page = pages[nf.pageIndex];
    if (!page) continue;
    const { width, height } = page.getSize();
    const x = nf.xFrac * width;
    const w = Math.max(18, nf.wFrac * width);
    const h = Math.max(16, nf.hFrac * height);
    const y = height - nf.yFrac * height - h;
    const fieldName = `${nf.label || 'field'}_${i + 1}`;
    if (nf.type === 'text') {
      const tf = form.createTextField(fieldName);
      tf.addToPage(page, { x, y, width: w, height: h });
    } else {
      const cb = form.createCheckBox(fieldName);
      cb.addToPage(page, { x, y, width: Math.min(w, h, 24), height: Math.min(w, h, 24) });
    }
  }

  if (flatten) form.flatten();
  return doc.save({ useObjectStreams: true });
}

export async function stampAnnotationOverlays(
  data: Uint8Array,
  pageImages: { pageIndex: number; pngBytes: Uint8Array }[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(data, { ignoreEncryption: true });
  const pages = doc.getPages();
  for (const ov of pageImages) {
    const page = pages[ov.pageIndex];
    if (!page) continue;
    const { width, height } = page.getSize();
    const img = await doc.embedPng(ov.pngBytes);
    page.drawImage(img, { x: 0, y: 0, width, height });
  }
  return doc.save({ useObjectStreams: true });
}

// Keep unused imports referenced safely
export type { PDFString, PDFStream };
