import React, { useState } from 'react';
import { Crop, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { cropPdf } from '../lib/pdfEngine';
import {
  downloadBytes,
  loadPdfJsDoc,
  readFileAsUint8Array,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfUtils';

export const CropTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [previewUrl, setPreviewUrl] = useState('');
  const [top, setTop] = useState(5);
  const [bottom, setBottom] = useState(5);
  const [left, setLeft] = useState(5);
  const [right, setRight] = useState(5);
  const [applyAll, setApplyAll] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const renderPreview = async (data: Uint8Array, pageNum: number) => {
    const doc = await loadPdfJsDoc(data);
    setPageCount(doc.numPages);
    const canvas = await renderPageToCanvas(doc, pageNum, 1.1);
    setPreviewUrl(canvas.toDataURL('image/png'));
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
      await renderPreview(data, 1);
    } catch {
      setError('Could not load PDF preview.');
    }
  };

  const changePage = async (p: number) => {
    if (!bytes) return;
    const clamped = Math.max(1, Math.min(pageCount, p));
    setCurrentPage(clamped);
    await renderPreview(bytes, clamped);
  };

  const handleCrop = async () => {
    if (!bytes || !file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const out = await cropPdf(
        bytes,
        { top: top / 100, bottom: bottom / 100, left: left / 100, right: right / 100 },
        applyAll ? 'all' : currentPage - 1
      );
      const outName = `${stripExtension(file.name)}_cropped.pdf`;
      downloadBytes(out, outName);
      const summary = `Cropped ${applyAll ? `all ${pageCount} pages` : `page ${currentPage}`}`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Crop failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={handleFile}
        title={file ? `${file.name} (${pageCount} pages)` : 'Select a PDF to crop'}
        buttonLabel="Choose PDF"
      />

      {previewUrl && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100 p-4 workspace-grid lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="relative inline-block max-w-full overflow-hidden rounded-lg shadow-lg">
              <img src={previewUrl} alt="Page preview" className="block max-h-[620px] w-auto" />
              {/* Crop overlay */}
              <div
                style={{
                  top: `${top}%`,
                  bottom: `${bottom}%`,
                  left: `${left}%`,
                  right: `${right}%`,
                }}
                className="pointer-events-none absolute border-2 border-dashed border-pink-500 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]"
              />
            </div>
            {pageCount > 1 && (
              <div className="mt-4 flex items-center gap-3 text-xs font-semibold">
                <button onClick={() => changePage(currentPage - 1)} disabled={currentPage <= 1} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700">Prev</button>
                <span>Page {currentPage} / {pageCount}</span>
                <button onClick={() => changePage(currentPage + 1)} disabled={currentPage >= pageCount} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700">Next</button>
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Trim Margins (%)</h3>
            {[
              { label: 'Top', value: top, set: setTop },
              { label: 'Bottom', value: bottom, set: setBottom },
              { label: 'Left', value: left, set: setLeft },
              { label: 'Right', value: right, set: setRight },
            ].map((item) => (
              <label key={item.label} className="block text-xs">
                <div className="mb-1 flex justify-between font-medium">
                  <span>{item.label}</span>
                  <span>{item.value}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={item.value}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full accent-pink-500"
                />
              </label>
            ))}

            <div className="flex gap-2 pt-2 text-xs font-semibold">
              <button
                onClick={() => setApplyAll(true)}
                className={`flex-1 rounded-xl border py-2 ${applyAll ? 'border-pink-500 bg-pink-500 text-white' : 'border-slate-200 dark:border-slate-700'}`}
              >
                All Pages
              </button>
              <button
                onClick={() => setApplyAll(false)}
                className={`flex-1 rounded-xl border py-2 ${!applyAll ? 'border-pink-500 bg-pink-500 text-white' : 'border-slate-200 dark:border-slate-700'}`}
              >
                Current Only
              </button>
            </div>

            <button
              disabled={busy}
              onClick={handleCrop}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pink-600 px-5 py-3 text-sm font-bold text-white hover:bg-pink-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crop className="h-4 w-4" />}
              Crop & Download PDF
            </button>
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
