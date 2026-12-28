import React, { useState } from 'react';
import { Tags, Loader2, CheckCircle2, Trash2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { getPdfMetadata, PdfMetadataInfo, updatePdfMetadata } from '../lib/pdfEngine';
import { downloadBytes, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

export const MetadataTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [meta, setMeta] = useState<PdfMetadataInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleFile = async (list: File[]) => {
    const f = list[0];
    setError('');
    setMsg('');
    try {
      const data = await readFileAsUint8Array(f);
      const info = await getPdfMetadata(data);
      setFile(f);
      setBytes(data);
      setMeta(info);
    } catch {
      setError('Could not read metadata from this PDF.');
    }
  };

  const handleSave = async () => {
    if (!bytes || !file || !meta) return;
    setBusy(true);
    setError('');
    try {
      const out = await updatePdfMetadata(bytes, meta);
      const outName = `${stripExtension(file.name)}_metadata.pdf`;
      downloadBytes(out, outName);
      const summary = `Updated metadata (${meta.pageCount} pages)`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Could not save metadata.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={handleFile}
        title={file ? `${file.name} (${meta?.pageCount || 0} pages)` : 'Select a PDF to inspect or edit metadata'}
        buttonLabel="Choose PDF"
      />

      {meta && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {([
              ['title', 'Title'],
              ['author', 'Author'],
              ['subject', 'Subject'],
              ['keywords', 'Keywords (comma-separated)'],
              ['creator', 'Creator Application'],
              ['producer', 'PDF Producer'],
            ] as [keyof PdfMetadataInfo, string][]).map(([key, label]) => (
              <label key={key} className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">{label}</span>
                <input
                  value={String(meta[key])}
                  onChange={(e) => setMeta({ ...meta, [key]: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => setMeta({ ...meta, title: '', author: '', subject: '', keywords: '', creator: '', producer: '' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold hover:border-rose-400 hover:text-rose-600 dark:border-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5" /> Strip All Fields (Privacy)
            </button>
            <button
              disabled={busy}
              onClick={handleSave}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-800 px-6 py-2.5 text-sm font-bold text-white hover:bg-slate-900 dark:bg-rose-600 dark:hover:bg-rose-700"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Tags className="h-4 w-4" />}
              Save Metadata & Download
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
