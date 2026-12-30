import React, { useState } from 'react';
import { Scissors, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { splitPdf, splitPdfByMaxSize, SplitMode } from '../lib/pdfEngine';
import {
  downloadAsZip,
  downloadBytes,
  formatBytes,
  getPdfPageCount,
  readFileAsUint8Array,
  stripExtension,
} from '../lib/pdfUtils';

export const SplitTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<SplitMode>('ranges');
  const [rangesText, setRangesText] = useState('1-2, 3');
  const [mergeRanges, setMergeRanges] = useState(false);
  const [fixedSize, setFixedSize] = useState(2);
  const [maxSizeValue, setMaxSizeValue] = useState(2);
  const [maxSizeUnit, setMaxSizeUnit] = useState<'MB' | 'KB'>('MB');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleFile = async (files: File[]) => {
    setError('');
    setMsg('');
    const f = files[0];
    try {
      const data = await readFileAsUint8Array(f);
      const count = await getPdfPageCount(data);
      setFile(f);
      setBytes(data);
      setPageCount(count);
      setRangesText(count >= 2 ? `1-${Math.ceil(count / 2)}, ${Math.ceil(count / 2) + 1}-${count}` : '1');
    } catch {
      setError('Could not read this PDF file.');
    }
  };

  const handleSplit = async () => {
    if (!bytes || !file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const baseName = stripExtension(file.name);
      let parts: { name: string; data: Uint8Array }[];
      let extraNote = '';
      if (mode === 'size') {
        const limitBytes =
          maxSizeUnit === 'MB' ? maxSizeValue * 1024 * 1024 : maxSizeValue * 1024;
        const res = await splitPdfByMaxSize(bytes, Math.max(16 * 1024, limitBytes), baseName);
        parts = res.parts;
        if (res.oversizedPages.length) {
          extraNote = ` (page(s) ${res.oversizedPages.join(', ')} individually exceed ${maxSizeValue} ${maxSizeUnit})`;
        }
      } else {
        parts = await splitPdf(bytes, { mode, rangesText, mergeRanges, fixedSize, baseName });
      }
      if (parts.length === 1) {
        downloadBytes(parts[0].data, parts[0].name);
      } else {
        await downloadAsZip(parts, `${baseName}_split.zip`);
      }
      const summary = `Created ${parts.length} PDF file(s) from ${pageCount} pages${extraNote}`;
      setMsg(summary);
      onDone(file.name, summary);
    } catch (e) {
      setError((e as Error).message || 'Split failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        onFiles={handleFile}
        compact={Boolean(file)}
        title={file ? `${file.name} (${pageCount} pages • ${formatBytes(file.size)})` : 'Select a PDF to split'}
        buttonLabel={file ? 'Change PDF' : 'Choose PDF file'}
      />

      {file && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { id: 'ranges', title: 'Custom Ranges', desc: 'e.g. 1-3, 5, 8-10' },
              { id: 'fixed', title: 'Fixed Interval', desc: 'Split every N pages' },
              { id: 'size', title: 'Max File Size', desc: 'Keep chunks under MB/KB' },
              { id: 'all', title: 'Extract All Pages', desc: '1 PDF per page (ZIP)' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setMode(opt.id as SplitMode)}
                className={`rounded-xl border p-4 text-left transition ${
                  mode === opt.id
                    ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                }`}
              >
                <div className="text-sm font-bold text-slate-900 dark:text-white">{opt.title}</div>
                <div className="mt-0.5 text-xs text-slate-500">{opt.desc}</div>
              </button>
            ))}
          </div>

          {mode === 'ranges' && (
            <div className="space-y-3">
              <label className="block text-xs">
                <span className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
                  Page ranges (1 to {pageCount})
                </span>
                <input
                  value={rangesText}
                  onChange={(e) => setRangesText(e.target.value)}
                  placeholder="1-3, 5, 7-10"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={mergeRanges}
                  onChange={(e) => setMergeRanges(e.target.checked)}
                  className="rounded accent-rose-600"
                />
                Merge all extracted ranges into a single PDF file
              </label>
            </div>
          )}

          {mode === 'fixed' && (
            <label className="block text-xs">
              <span className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
                Pages per output file
              </span>
              <input
                type="number"
                min={1}
                max={Math.max(1, pageCount)}
                value={fixedSize}
                onChange={(e) => setFixedSize(Math.max(1, Number(e.target.value)))}
                className="w-40 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          )}

          {mode === 'size' && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs">
                <span className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
                  Max size per split PDF
                </span>
                <input
                  type="number"
                  min={0.1}
                  step={0.5}
                  value={maxSizeValue}
                  onChange={(e) => setMaxSizeValue(Math.max(0.1, Number(e.target.value)))}
                  className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <select
                value={maxSizeUnit}
                onChange={(e) => setMaxSizeUnit(e.target.value as 'MB' | 'KB')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="MB">MB</option>
                <option value="KB">KB</option>
              </select>
            </div>
          )}

          <button
            disabled={busy}
            onClick={handleSplit}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
            Split PDF & Download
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

