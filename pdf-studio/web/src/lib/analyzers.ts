import { diffWords, Change } from 'diff';
import { extractStructuredLines } from './converters';
import { loadPdfJsDoc, renderPageToCanvas } from './pdfUtils';

export interface TextCompareResult {
  changes: Change[];
  addedWords: number;
  removedWords: number;
  unchangedWords: number;
  textA: string;
  textB: string;
}

export async function comparePdfText(
  fileA: Uint8Array,
  fileB: Uint8Array
): Promise<TextCompareResult> {
  const [pagesA, pagesB] = await Promise.all([
    extractStructuredLines(fileA),
    extractStructuredLines(fileB),
  ]);
  const textA = pagesA.map((p) => `[Page ${p.pageNumber}]\n${p.plainText}`).join('\n\n');
  const textB = pagesB.map((p) => `[Page ${p.pageNumber}]\n${p.plainText}`).join('\n\n');
  const changes = diffWords(textA, textB);
  let addedWords = 0;
  let removedWords = 0;
  let unchangedWords = 0;
  for (const ch of changes) {
    const wc = ch.value.trim() ? ch.value.trim().split(/\s+/).length : 0;
    if (ch.added) addedWords += wc;
    else if (ch.removed) removedWords += wc;
    else unchangedWords += wc;
  }
  return { changes, addedWords, removedWords, unchangedWords, textA, textB };
}

export interface OverlayCompareResult {
  diffDataUrl: string;
  changedPercent: number;
  totalPagesA: number;
  totalPagesB: number;
}

export async function comparePdfOverlay(
  fileA: Uint8Array,
  fileB: Uint8Array,
  pageNumber: number
): Promise<OverlayCompareResult> {
  const [docA, docB] = await Promise.all([loadPdfJsDoc(fileA), loadPdfJsDoc(fileB)]);
  const totalPagesA = docA.numPages;
  const totalPagesB = docB.numPages;

  const scale = 1.25;
  const canvasA =
    pageNumber <= totalPagesA ? await renderPageToCanvas(docA, pageNumber, scale) : null;
  const canvasB =
    pageNumber <= totalPagesB ? await renderPageToCanvas(docB, pageNumber, scale) : null;

  await docA.destroy();
  await docB.destroy();

  const w = Math.max(canvasA?.width || 1, canvasB?.width || 1);
  const h = Math.max(canvasA?.height || 1, canvasB?.height || 1);

  const norm = (src: HTMLCanvasElement | null) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (src) ctx.drawImage(src, 0, 0);
    return ctx.getImageData(0, 0, w, h);
  };

  const imgA = norm(canvasA);
  const imgB = norm(canvasB);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);

  let diffPixels = 0;
  const totalPixels = w * h;
  for (let i = 0; i < totalPixels * 4; i += 4) {
    const dR = Math.abs(imgA.data[i] - imgB.data[i]);
    const dG = Math.abs(imgA.data[i + 1] - imgB.data[i + 1]);
    const dB = Math.abs(imgA.data[i + 2] - imgB.data[i + 2]);
    const delta = (dR + dG + dB) / 3;
    if (delta > 18) {
      diffPixels++;
      const lumA = (imgA.data[i] + imgA.data[i + 1] + imgA.data[i + 2]) / 3;
      const lumB = (imgB.data[i] + imgB.data[i + 1] + imgB.data[i + 2]) / 3;
      if (lumA < lumB) {
        outImg.data[i] = 225;
        outImg.data[i + 1] = 29;
        outImg.data[i + 2] = 72;
      } else {
        outImg.data[i] = 16;
        outImg.data[i + 1] = 185;
        outImg.data[i + 2] = 129;
      }
      outImg.data[i + 3] = 255;
    } else {
      const g = Math.min(
        255,
        Math.round(((imgB.data[i] + imgB.data[i + 1] + imgB.data[i + 2]) / 3) * 0.35 + 165)
      );
      outImg.data[i] = g;
      outImg.data[i + 1] = g;
      outImg.data[i + 2] = g;
      outImg.data[i + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  return {
    diffDataUrl: outCanvas.toDataURL('image/png'),
    changedPercent: Number(((diffPixels / totalPixels) * 100).toFixed(2)),
    totalPagesA,
    totalPagesB,
  };
}

const STOP_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with',
  'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her',
  'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so', 'up',
  'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when', 'make', 'can', 'like', 'time',
  'no', 'just', 'him', 'know', 'take', 'into', 'your', 'some', 'could', 'them', 'see', 'other',
  'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'also', 'back', 'after', 'use',
  'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even', 'new', 'want', 'because', 'any',
  'these', 'give', 'most', 'is', 'are', 'was', 'were', 'been', 'has', 'had', 'may', 'more', 'such',
]);

export interface DocumentSummary {
  pageCount: number;
  wordCount: number;
  charCount: number;
  sentenceCount: number;
  readingTimeMinutes: number;
  topKeywords: { word: string; count: number }[];
  keyTakeaways: string[];
  headings: string[];
  fullText: string;
}

export async function analyzeAndSummarizePdf(
  data: Uint8Array,
  sentenceLimit = 6
): Promise<DocumentSummary> {
  const pages = await extractStructuredLines(data);
  const fullText = pages.map((p) => p.plainText).join('\n\n').trim();
  const words = fullText.toLowerCase().match(/[a-z]{3,}/g) || [];
  const freq = new Map<string, number>();
  for (const w of words) {
    if (STOP_WORDS.has(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({ word, count }));

  const sentences = fullText
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40 && s.length <= 360);

  const scored = sentences.map((sentence, idx) => {
    const tokens = sentence.toLowerCase().match(/[a-z]{3,}/g) || [];
    const score =
      tokens.reduce((sum, t) => sum + (freq.get(t) || 0), 0) /
      Math.max(6, Math.sqrt(tokens.length));
    const positionBoost = idx < 3 ? 1.15 : 1;
    return { sentence, idx, score: score * positionBoost };
  });

  const keyTakeaways = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, sentenceLimit)
    .sort((a, b) => a.idx - b.idx)
    .map((s) => s.sentence);

  const allHeights = pages.flatMap((p) => p.lines.flatMap((l) => l.items.map((i) => i.height)));
  const medianH = allHeights.length
    ? allHeights.sort((a, b) => a - b)[Math.floor(allHeights.length / 2)]
    : 10;
  const headings: string[] = [];
  for (const p of pages) {
    for (const l of p.lines) {
      const avgH = l.items.reduce((s, i) => s + i.height, 0) / l.items.length;
      const t = l.items.map((i) => i.str).join(' ').trim();
      if (avgH >= medianH * 1.25 && t.length > 2 && t.length < 110) {
        headings.push(`p.${p.pageNumber} — ${t}`);
      }
    }
  }

  const totalWords = fullText ? fullText.split(/\s+/).length : 0;
  return {
    pageCount: pages.length,
    wordCount: totalWords,
    charCount: fullText.length,
    sentenceCount: sentences.length,
    readingTimeMinutes: Math.max(1, Math.ceil(totalWords / 220)),
    topKeywords,
    keyTakeaways,
    headings: headings.slice(0, 20),
    fullText,
  };
}
