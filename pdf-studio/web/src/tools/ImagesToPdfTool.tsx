import React, { useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, Loader2, CheckCircle2, ImagePlus } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { imagesToPdf } from '../lib/converters';
import { downloadBytes, formatBytes } from '../lib/pdfUtils';

export const ImagesToPdfTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<'fit' | 'a4' | 'letter' | 'legal'>('a4');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [margin, setMargin] = useState<'none' | 'small' | 'big'>('small');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const move = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const next = [...prev];
      const t = idx + dir;
      if (t < 0 || t >= next.length) return prev;
      [next[idx], next[t]] = [next[t], next[idx]];
      return next;
    });
  };

  const handleConvert = async () => {
    if (!files.length) return;
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const bytes = await imagesToPdf(files, { pageSize, orientation, margin });
      downloadBytes(bytes, 'images.pdf');
      const summary = `Converted ${files.length} image(s) (${formatBytes(bytes.byteLength)})`;
      setMsg(summary);
      onDone('images.pdf', summary);
    } catch (e) {
      setError((e as Error).message || 'Conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
        multiple
        compact={files.length > 0}
        onFiles={(list) => setFiles((p) => [...p, ...list])}
        title={files.length ? 'Add more images' : 'Drop JPG, PNG, WebP, or GIF images'}
        buttonLabel="Select Images"
      />

      {files.length > 0 && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Page Size</span>
              <select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'fit' | 'a4' | 'letter' | 'legal')} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">US Letter</option>
                <option value="legal">US Legal</option>
                <option value="fit">Fit to Image Size</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Orientation</span>
              <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="auto">Auto (match image)</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Margin</span>
              <select value={margin} onChange={(e) => setMargin(e.target.value as 'none' | 'small' | 'big')} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="none">No Margin</option>
                <option value="small">Small</option>
                <option value="big">Big</option>
              </select>
            </label>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {files.map((f, idx) => (
              <li key={`${f.name}-${idx}`} className="flex items-center justify-between py-2.5 text-sm">
                <span className="truncate font-medium">{idx + 1}. {f.name} <span className="text-xs text-slate-400">({formatBytes(f.size)})</span></span>
                <div className="flex items-center gap-1">
                  <button onClick={() => move(idx, -1)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowUp className="h-4 w-4" /></button>
                  <button onClick={() => move(idx, 1)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowDown className="h-4 w-4" /></button>
                  <button onClick={() => setFiles((p) => p.filter((_, i) => i !== idx))} className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>

          <button
            disabled={busy}
            onClick={handleConvert}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-white transition hover:bg-amber-600 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            Convert {files.length} Image(s) to PDF
          </button>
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
