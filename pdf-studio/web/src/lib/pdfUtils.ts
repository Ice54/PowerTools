import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import { HistoryEntry, ToolId } from '../types/tools';

// Bundle worker locally so everything works offline and on GitHub Pages subpaths
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export { pdfjsLib };

export async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  return new Uint8Array(buf);
}

export async function loadPdfJsDoc(
  data: Uint8Array,
  password?: string
): Promise<pdfjsLib.PDFDocumentProxy> {
  // Always pass a copy so PDF.js worker transfer doesn't detach caller's buffer
  const copy = new Uint8Array(data);
  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    password: password || undefined,
  });
  return loadingTask.promise;
}

export async function getPdfPageCount(data: Uint8Array, password?: string): Promise<number> {
  const doc = await loadPdfJsDoc(data, password);
  const count = doc.numPages;
  await doc.destroy();
  return count;
}

export async function renderPageToCanvas(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale = 1.5,
  rotationDelta = 0
): Promise<HTMLCanvasElement> {
  const page = await pdfDoc.getPage(pageNumber);
  const baseRotation = page.rotate || 0;
  const viewport = page.getViewport({
    scale,
    rotation: (baseRotation + rotationDelta + 360) % 360,
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg',
  quality = 0.85
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode canvas image.'));
      },
      mimeType,
      quality
    );
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadBytes(
  bytes: Uint8Array,
  filename: string,
  mimeType = 'application/pdf'
): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlob(new Blob([copy], { type: mimeType }), filename);
}

export async function downloadAsZip(
  files: { name: string; data: Uint8Array | Blob | string }[],
  zipName: string
): Promise<void> {
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.name, f.data);
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  downloadBlob(blob, zipName);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`;
}

export function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '');
}

/**
 * Parse page range strings like "1-3, 5, 8-10" into 1-indexed sorted unique or grouped arrays.
 */
export function parseRangeGroups(input: string, maxPages: number): number[][] {
  const groups: number[][] = [];
  const parts = input
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const match = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (match) {
      let start = parseInt(match[1], 10);
      let end = parseInt(match[2], 10);
      if (start > end) [start, end] = [end, start];
      start = Math.max(1, Math.min(maxPages, start));
      end = Math.max(1, Math.min(maxPages, end));
      const range: number[] = [];
      for (let i = start; i <= end; i++) range.push(i);
      if (range.length) groups.push(range);
    } else if (/^\d+$/.test(part)) {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= maxPages) groups.push([p]);
    }
  }
  return groups;
}

export function parsePageList(input: string, maxPages: number): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const grp of parseRangeGroups(input, maxPages)) {
    for (const p of grp) {
      if (!seen.has(p)) {
        seen.add(p);
        out.push(p);
      }
    }
  }
  return out;
}

export function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
}

export function sanitizeWinAnsi(text: string): string {
  // Replace common smart chars so standard PDF Helvetica/Times fonts don't throw encoding errors
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '?');
}

const HISTORY_KEY = 'powertools_pdf_studio_history_v1';

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addHistory(entry: {
  toolId: ToolId;
  toolName: string;
  fileName: string;
  summary: string;
}): HistoryEntry[] {
  const list = loadHistory();
  const next: HistoryEntry[] = [
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      ...entry,
    },
    ...list,
  ].slice(0, 30);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export interface UpdateCheckResult {
  ok: boolean;
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl: string;
  downloadUrl: string;
  publishedAt: string;
  notes: string;
  error: string;
  message?: string;
}

export interface ElectronAPI {
  isDesktop: boolean;
  platform: string;
  version: string;
  suiteTheme?: string;
  urlToPdf?: (
    url: string,
    options?: { landscape?: boolean; pageSize?: 'A4' | 'Letter' | 'Legal'; printBackground?: boolean }
  ) => Promise<{ ok: boolean; data?: Uint8Array; error?: string }>;
  getPendingFile?: () => Promise<{ name: string; data: Uint8Array } | null>;
  checkForUpdates?: () => Promise<UpdateCheckResult>;
  openRelease?: (url?: string) => Promise<{ ok: boolean }>;
  onOpenUpdates?: (cb: () => void) => () => void;
  onOpenFile?: (cb: (file: { name: string; data: Uint8Array }) => void) => () => void;
}

export function getElectronAPI(): ElectronAPI | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { electronAPI?: ElectronAPI }).electronAPI || null;
}

export function isElectronApp(): boolean {
  return Boolean(getElectronAPI());
}
