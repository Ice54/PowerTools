import React, { useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, ArrowDownAZ, ArrowUpZA, Loader2, CheckCircle2, Merge } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { mergePdfs } from '../lib/pdfEngine';
import { downloadBytes, formatBytes, getPdfPageCount, readFileAsUint8Array } from '../lib/pdfUtils';

interface QueuedFile {
  id: string;
  file: File;
  bytes: Uint8Array;
  pages: number;
}

export const MergeTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [items, setItems] = useState<QueuedFile[]>([]);
  const [outputName, setOutputName] = useState('merged.pdf');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const addFiles = async (files: File[]) => {
    setError('');
    const next: QueuedFile[] = [];
    for (const file of files) {
      try {
        const bytes = await readFileAsUint8Array(file);
        const pages = await getPdfPageCount(bytes);
        next.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file, bytes, pages });
      } catch {
        setError(`Could not read "${file.name}". Make sure it is a valid, unencrypted PDF.`);
      }
    }
    setItems((prev) => [...prev, ...next]);
  };

  const move = (idx: number, dir: -1 | 1) => {
    setItems((prev) => {
      const copy = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= copy.length) return prev;
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleMerge = async () => {
    if (items.length < 2) return setError('Add at least 2 PDF files to merge.');
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const merged = await mergePdfs(items.map((i) => i.bytes));
      const finalName = outputName.endsWith('.pdf') ? outputName : `${outputName}.pdf`;
      downloadBytes(merged, finalName);
      const totalPages = items.reduce((s, i) => s + i.pages, 0);
      const summary = `Merged ${items.length} PDFs (${totalPages} pages, ${formatBytes(merged.byteLength)})`;
      setMsg(summary);
      onDone(finalName, summary);
    } catch (e) {
      setError((e as Error).message || 'Merge failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        multiple
        onFiles={addFiles}
        compact={items.length > 0}
        title={items.length ? 'Add more PDF files' : 'Select PDF files to merge'}
        buttonLabel="Choose PDF files"
      />

      {items.length > 0 && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {items.length} file(s) • {items.reduce((s, i) => s + i.pages, 0)} total pages
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setItems((p) => [...p].sort((a, b) => a.file.name.localeCompare(b.file.name)))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-rose-400 dark:border-slate-700"
              >
                <ArrowDownAZ className="h-3.5 w-3.5" /> A–Z
              </button>
              <button
                onClick={() => setItems((p) => [...p].sort((a, b) => b.file.name.localeCompare(a.file.name)))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-rose-400 dark:border-slate-700"
              >
                <ArrowUpZA className="h-3.5 w-3.5" /> Z–A
              </button>
              <button
                onClick={() => setItems([])}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
              >
                Clear all
              </button>
            </div>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((item, idx) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {item.file.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.pages} page(s) • {formatBytes(item.file.size)}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    title="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => move(idx, 1)}
                    disabled={idx === items.length - 1}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    title="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setItems((p) => p.filter((x) => x.id !== item.id))}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    title="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
            <label className="flex-1 text-xs">
              <span className="mb-1 block font-medium text-slate-500">Output filename</span>
              <input
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <button
              disabled={busy || items.length < 2}
              onClick={handleMerge}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 sm:mt-5"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Merge className="h-4 w-4" />}
              Merge {items.length} PDFs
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
