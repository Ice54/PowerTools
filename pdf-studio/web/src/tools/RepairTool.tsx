import React, { useState } from 'react';
import { Wrench, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { repairPdf } from '../lib/pdfEngine';
import { downloadBytes, formatBytes, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

export const RepairTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  const handleRepair = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setResult('');
    try {
      const data = await readFileAsUint8Array(file);
      const res = await repairPdf(data, (pct, st) => {
        setProgress(pct);
        setStatus(st);
      });
      const outName = `${stripExtension(file.name)}_repaired.pdf`;
      downloadBytes(res.bytes, outName);
      const summary = `Recovered ${res.pageCount} page(s) (${formatBytes(res.bytes.byteLength)}) via ${res.method}`;
      setResult(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Unable to recover data from this file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        onFiles={(list) => {
          setFile(list[0]);
          setResult('');
          setError('');
        }}
        compact={Boolean(file)}
        title={file ? `${file.name} (${formatBytes(file.size)})` : 'Select a damaged or corrupted PDF'}
        subtitle="Attempts structural xref rebuild first, then deep visual reconstruction fallback."
        buttonLabel="Choose PDF"
      />
      {file && (
        <button
          disabled={busy}
          onClick={handleRepair}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />}
          {busy ? `${status} (${progress}%)` : 'Repair & Recover PDF'}
        </button>
      )}
      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
      {result && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {result}
        </p>
      )}
    </div>
  );
};
