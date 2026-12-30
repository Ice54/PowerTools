import React, { useState } from 'react';
import { Presentation, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { pptxToPdf } from '../lib/converters';
import { downloadBytes, formatBytes, stripExtension } from '../lib/pdfUtils';

export const PptxToPdfTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleConvert = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await pptxToPdf(file, (pct, st) => {
        setProgress(pct);
        setStatus(st);
      });
      const outName = `${stripExtension(file.name)}.pdf`;
      downloadBytes(res.bytes, outName);
      const summary = `Converted ${res.slideCount} slide(s) to PDF (${formatBytes(res.bytes.byteLength)})`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Could not convert this PowerPoint file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        compact={Boolean(file)}
        onFiles={(list) => {
          setFile(list[0]);
          setMsg('');
          setError('');
        }}
        title={file ? `${file.name} (${formatBytes(file.size)})` : 'Select a PowerPoint (.pptx) deck'}
        subtitle="Parses slides, background colors, embedded images, and positioned text boxes 100% locally."
        buttonLabel="Choose .pptx File"
      />

      {file && (
        <button
          disabled={busy}
          onClick={handleConvert}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-3 text-sm font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Presentation className="h-4 w-4" />}
          {busy ? `${status} (${progress}%)` : 'Convert PowerPoint to PDF'}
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

