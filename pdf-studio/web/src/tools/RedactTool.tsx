import React, { useState } from 'react';
import { EyeOff, Trash2, Loader2, CheckCircle2, ShieldAlert } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { redactPdf, RedactionBox } from '../lib/pdfEngine';
import {
  downloadBytes,
  loadPdfJsDoc,
  readFileAsUint8Array,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfUtils';

export const RedactTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [previewUrl, setPreviewUrl] = useState('');
  const [color, setColor] = useState('#000000');
  const [boxes, setBoxes] = useState<RedactionBox[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [draftBox, setDraftBox] = useState<RedactionBox | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadPage = async (data: Uint8Array, pageNum: number) => {
    const doc = await loadPdfJsDoc(data);
    setPageCount(doc.numPages);
    const c = await renderPageToCanvas(doc, pageNum, 1.35);
    setPreviewUrl(c.toDataURL('image/png'));
    await doc.destroy();
  };

  const handleFile = async (list: File[]) => {
    const f = list[0];
    setError('');
    setMsg('');
    try {
      const data = await readFileAsUint8Array(f);
      setFile(f);
      setBytes(data);
      setCurrentPage(1);
      setBoxes([]);
      await loadPage(data, 1);
    } catch {
      setError('Could not load PDF.');
    }
  };

  const getRel = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
  };

  const handleApply = async () => {
    if (!bytes || !file || !boxes.length) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const out = await redactPdf(bytes, boxes, (pct) => setProgress(pct));
      const outName = `${stripExtension(file.name)}_redacted.pdf`;
      downloadBytes(out, outName);
      const summary = `Permanently redacted ${boxes.length} area(s)`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Redaction failed.');
    } finally {
      setBusy(false);
    }
  };

  const currentBoxes = boxes.filter((b) => b.pageIndex === currentPage - 1);

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>True Permanent Redaction:</strong> Redacted pages are rasterized into flat images after painting the censor boxes, so the hidden text underneath cannot be selected, copied, or recovered.
        </span>
      </div>

      <FileDropzone
        compact={Boolean(file)}
        onFiles={handleFile}
        title={file ? `${file.name} (${boxes.length} box(es) marked)` : 'Select a PDF to permanently redact'}
        buttonLabel="Choose PDF"
      />

      {previewUrl && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-xs font-medium">
              <span>Click & drag boxes over sensitive areas</span>
              <label className="inline-flex items-center gap-1.5">
                Box Color <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-9 cursor-pointer rounded border" />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setBoxes((p) => p.filter((b) => b.pageIndex !== currentPage - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-slate-700"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear page
              </button>
              <button
                disabled={busy || !boxes.length}
                onClick={handleApply}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-5 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-40 dark:bg-rose-600 dark:hover:bg-rose-700"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <EyeOff className="h-3.5 w-3.5" />}
                {busy ? `Burning... ${progress}%` : `Burn ${boxes.length} Redaction(s)`}
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100 p-4 workspace-grid dark:border-slate-800 dark:bg-slate-900">
            <div
              onPointerDown={(e) => {
                const pt = getRel(e);
                setDragStart(pt);
                setDraftBox({ pageIndex: currentPage - 1, xFrac: pt.x, yFrac: pt.y, wFrac: 0, hFrac: 0, color });
              }}
              onPointerMove={(e) => {
                if (!dragStart) return;
                const pt = getRel(e);
                setDraftBox({
                  pageIndex: currentPage - 1,
                  xFrac: Math.min(dragStart.x, pt.x),
                  yFrac: Math.min(dragStart.y, pt.y),
                  wFrac: Math.abs(pt.x - dragStart.x),
                  hFrac: Math.abs(pt.y - dragStart.y),
                  color,
                });
              }}
              onPointerUp={() => {
                if (draftBox && draftBox.wFrac > 0.01 && draftBox.hFrac > 0.008) {
                  setBoxes((p) => [...p, draftBox]);
                }
                setDragStart(null);
                setDraftBox(null);
              }}
              className="relative inline-block cursor-crosshair touch-none select-none overflow-hidden rounded-lg shadow-lg"
            >
              <img src={previewUrl} alt="Page" className="block max-h-[640px] w-auto" draggable={false} />
              {[...currentBoxes, ...(draftBox ? [draftBox] : [])].map((b, i) => (
                <div
                  key={i}
                  style={{
                    left: `${b.xFrac * 100}%`,
                    top: `${b.yFrac * 100}%`,
                    width: `${b.wFrac * 100}%`,
                    height: `${b.hFrac * 100}%`,
                    backgroundColor: b.color,
                  }}
                  className="pointer-events-none absolute opacity-95"
                />
              ))}
            </div>

            {pageCount > 1 && (
              <div className="mt-4 flex items-center gap-3 text-xs font-semibold">
                <button disabled={currentPage <= 1} onClick={async () => { const p = currentPage - 1; setCurrentPage(p); await loadPage(bytes!, p); }} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700">Prev</button>
                <span>Page {currentPage} / {pageCount}</span>
                <button disabled={currentPage >= pageCount} onClick={async () => { const p = currentPage + 1; setCurrentPage(p); await loadPage(bytes!, p); }} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700">Next</button>
              </div>
            )}
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
      {msg && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </p>
      )}
    </div>
  );
};
