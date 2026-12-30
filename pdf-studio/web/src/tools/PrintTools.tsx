import React, { useState } from 'react';
import { LayoutPanelTop, Contrast, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { convertPdfToGrayscale, createNUpPdf } from '../lib/pdfEngine';
import { downloadBytes, formatBytes, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

export const NUpTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [pagesPerSheet, setPagesPerSheet] = useState<2 | 4 | 6>(4);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [drawBorders, setDrawBorders] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const data = await readFileAsUint8Array(file);
      const out = await createNUpPdf(
        data,
        { pagesPerSheet, orientation, drawBorders },
        (pct) => setProgress(pct)
      );
      const outName = `${stripExtension(file.name)}_${pagesPerSheet}up.pdf`;
      downloadBytes(out, outName);
      const summary = `Created ${pagesPerSheet}-up handout PDF (${formatBytes(out.byteLength)})`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Could not create N-up PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={(list) => { setFile(list[0]); setMsg(''); setError(''); }}
        title={file ? `${file.name} (${formatBytes(file.size)})` : 'Select a PDF to arrange multiple pages per sheet'}
        buttonLabel="Choose PDF"
      />
      {file && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Pages per Sheet</span>
              <select value={pagesPerSheet} onChange={(e) => setPagesPerSheet(Number(e.target.value) as 2 | 4 | 6)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value={2}>2-Up (Side by side)</option>
                <option value={4}>4-Up (2 × 2 Grid)</option>
                <option value={6}>6-Up (Handout)</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Sheet Orientation</span>
              <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs font-medium">
              <input type="checkbox" checked={drawBorders} onChange={(e) => setDrawBorders(e.target.checked)} className="accent-rose-600" />
              Draw subtle page borders
            </label>
          </div>
          <button
            disabled={busy}
            onClick={run}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LayoutPanelTop className="h-4 w-4" />}
            {busy ? `Building sheet... ${progress}%` : `Create ${pagesPerSheet}-Up PDF`}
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

export const GrayscaleTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const data = await readFileAsUint8Array(file);
      const out = await convertPdfToGrayscale(data, (pct) => setProgress(pct));
      const outName = `${stripExtension(file.name)}_grayscale.pdf`;
      downloadBytes(out, outName);
      const summary = `Converted to printer-friendly grayscale (${formatBytes(out.byteLength)})`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={(list) => { setFile(list[0]); setMsg(''); setError(''); }}
        title={file ? `${file.name} (${formatBytes(file.size)})` : 'Select a color PDF to convert to grayscale'}
        subtitle="Great for black-and-white printing and reducing color ink usage."
        buttonLabel="Choose PDF"
      />
      {file && (
        <button
          disabled={busy}
          onClick={run}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-700 px-6 py-3.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Contrast className="h-4 w-4" />}
          {busy ? `Converting... ${progress}%` : 'Convert to Grayscale PDF'}
        </button>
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

