import React, { useState } from 'react';
import { Minimize2, Loader2, CheckCircle2, Download } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { compressPdf, CompressionLevel } from '../lib/pdfEngine';
import {
  downloadAsZip,
  downloadBytes,
  formatBytes,
  readFileAsUint8Array,
  stripExtension,
} from '../lib/pdfUtils';

interface ResultRow {
  name: string;
  origSize: number;
  newSize: number;
  note: string;
  bytes: Uint8Array;
}

export const CompressTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [level, setLevel] = useState<CompressionLevel>('recommended');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [results, setResults] = useState<ResultRow[]>([]);
  const [error, setError] = useState('');

  const handleCompress = async () => {
    if (!files.length) return;
    setBusy(true);
    setError('');
    setResults([]);
    const out: ResultRow[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const data = await readFileAsUint8Array(f);
        const res = await compressPdf(data, level, (pct, st) => {
          setProgress(Math.round(((i + pct / 100) / files.length) * 100));
          setStatus(`${f.name}: ${st}`);
        });
        out.push({
          name: `${stripExtension(f.name)}_compressed.pdf`,
          origSize: data.byteLength,
          newSize: res.bytes.byteLength,
          note: res.note,
          bytes: res.bytes,
        });
      }
      setResults(out);
      if (out.length === 1) {
        downloadBytes(out[0].bytes, out[0].name);
      } else {
        await downloadAsZip(out.map((r) => ({ name: r.name, data: r.bytes })), 'compressed_pdfs.zip');
      }
      const origSum = out.reduce((s, r) => s + r.origSize, 0);
      const newSum = out.reduce((s, r) => s + r.newSize, 0);
      const pctSaved = origSum > 0 ? Math.max(0, Math.round((1 - newSum / origSum) * 100)) : 0;
      onDone(files[0].name, `Compressed ${out.length} file(s) — saved ${pctSaved}%`);
    } catch (e) {
      setError((e as Error).message || 'Compression failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        multiple
        onFiles={(list) => {
          setFiles(list);
          setResults([]);
        }}
        compact={files.length > 0}
        title={files.length ? `${files.length} PDF file(s) selected` : 'Select PDFs to compress'}
        subtitle="Batch compression supported — files stay 100% on your device."
        buttonLabel="Choose PDF files"
      />

      {files.length > 0 && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { id: 'extreme', title: 'Extreme', desc: 'Smallest file size, lower image quality' },
              { id: 'recommended', title: 'Recommended', desc: 'Best balance of quality & size' },
              { id: 'less', title: 'Less Compression', desc: 'High quality, modest reduction' },
              { id: 'lossless', title: 'Lossless Repack', desc: 'Keeps vector text sharp, no raster' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setLevel(opt.id as CompressionLevel)}
                className={`rounded-xl border p-4 text-left transition ${
                  level === opt.id
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                }`}
              >
                <div className="text-sm font-bold text-slate-900 dark:text-white">{opt.title}</div>
                <div className="mt-0.5 text-xs text-slate-500">{opt.desc}</div>
              </button>
            ))}
          </div>

          <button
            disabled={busy}
            onClick={handleCompress}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minimize2 className="h-4 w-4" />}
            {busy ? `${status} (${progress}%)` : `Compress ${files.length} PDF(s)`}
          </button>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2.5 rounded-lg border border-accent-line bg-accent-soft p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-accent-ink">
            <CheckCircle2 className="h-4 w-4" /> Compression Complete
          </div>
          <div className="divide-y divide-line overflow-hidden rounded-md border border-line bg-panel">
            {results.map((r, i) => {
              const pct = r.origSize > 0 ? Math.round((1 - r.newSize / r.origSize) * 100) : 0;
              return (
                <div key={i} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{r.name}</div>
                    <div className="text-ink-muted tabular-nums">
                      {formatBytes(r.origSize)} → <strong className="text-ink-secondary">{formatBytes(r.newSize)}</strong> · {r.note}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className={`font-mono text-xs font-semibold tabular-nums ${pct > 0 ? 'text-accent-ink' : 'text-ink-muted'}`}>
                      {pct > 0 ? `-${pct}%` : '0%'}
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadBytes(r.bytes, r.name)}
                      className="rounded-md p-1.5 text-ink-secondary hover:bg-hover hover:text-ink"
                      title="Download again"
                      aria-label={`Download ${r.name}`}
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
    </div>
  );
};
