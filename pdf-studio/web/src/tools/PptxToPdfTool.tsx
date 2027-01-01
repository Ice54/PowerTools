import React, { useState } from 'react';
import { Presentation, Loader2, CheckCircle2, X } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { pptxToPdf } from '../lib/converters';
import { downloadAsZip, downloadBytes, formatBytes, stripExtension } from '../lib/pdfUtils';

export const PptxToPdfTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [doneCount, setDoneCount] = useState(0);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleFiles = (list: File[]) => {
    const deckFiles = list.filter((f) => f.name.toLowerCase().endsWith('.pptx'));
    const skipped = list.length - deckFiles.length;
    const seen = new Set<string>();
    const unique = deckFiles.filter((f) => {
      const key = `${f.name}:${f.size}:${f.lastModified}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    setFiles(unique);
    setDoneCount(0);
    setProgress(0);
    setStatus('');
    setMsg('');
    if (!unique.length) {
      setError(
        list.length
          ? 'Only PowerPoint (.pptx) files are supported. Choose one or more .pptx decks.'
          : ''
      );
      return;
    }
    setError(
      skipped > 0
        ? `${skipped} non-.pptx file(s) were skipped. Only .pptx decks can be converted.`
        : ''
    );
  };

  const removeFile = (index: number) => {
    if (busy) return;
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
    setDoneCount(0);
    setMsg('');
    setError('');
  };

  const handleConvert = async () => {
    if (!files.length) return;
    setBusy(true);
    setError('');
    setMsg('');
    setDoneCount(0);
    setProgress(0);
    try {
      const outputs: { name: string; data: Uint8Array }[] = [];
      const failures: string[] = [];
      const usedNames = new Set<string>();
      let totalSlides = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const res = await pptxToPdf(file, (pct, st) => {
            const overall = Math.round(((i + Math.max(0, Math.min(100, pct)) / 100) / files.length) * 100);
            setProgress(overall);
            setStatus(
              files.length > 1 ? `File ${i + 1} of ${files.length} — ${file.name}: ${st}` : st
            );
          });
          const base = stripExtension(file.name);
          let outName = `${base}.pdf`;
          let suffix = 2;
          while (usedNames.has(outName.toLowerCase())) {
            outName = `${base} (${suffix++}).pdf`;
          }
          usedNames.add(outName.toLowerCase());
          outputs.push({ name: outName, data: res.bytes });
          totalSlides += res.slideCount;
        } catch (e) {
          failures.push(`${file.name}: ${(e as Error)?.message || 'Could not convert this PowerPoint file.'}`);
        } finally {
          setDoneCount(i + 1);
        }
      }

      if (!outputs.length) {
        throw new Error(
          failures.length === 1
            ? failures[0]
            : `Could not convert any of the selected PowerPoint files. ${failures.join(' ')}`
        );
      }

      const totalBytes = outputs.reduce((sum, out) => sum + out.data.byteLength, 0);
      if (outputs.length === 1) {
        downloadBytes(outputs[0].data, outputs[0].name);
        const summary = `Converted ${totalSlides} slide(s) to ${outputs[0].name} (${formatBytes(totalBytes)})`;
        setMsg(summary);
        onDone(outputs[0].name, summary);
      } else {
        await downloadAsZip(outputs, 'powerpoint_pdfs.zip');
        const summary = `Converted ${outputs.length} PowerPoint files (${totalSlides} slides) into powerpoint_pdfs.zip (${formatBytes(totalBytes)})`;
        setMsg(summary);
        onDone('powerpoint_pdfs.zip', summary);
      }
      if (failures.length) {
        setError(
          `Converted ${outputs.length} of ${files.length} files. Failed: ${failures.join(' ')}`
        );
      }
      setProgress(100);
    } catch (e) {
      setError((e as Error).message || 'Could not convert this PowerPoint file.');
    } finally {
      setBusy(false);
      setStatus('');
    }
  };

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div className="space-y-6">
      <FileDropzone
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        multiple
        compact={files.length > 0}
        onFiles={handleFiles}
        title={
          files.length
            ? `${files.length} PowerPoint file${files.length === 1 ? '' : 's'} selected (${formatBytes(totalBytes)})`
            : 'Select one or more PowerPoint (.pptx) decks'
        }
        subtitle="Parses slides, background colors, embedded images, and positioned text boxes 100% locally. Multiple decks are packaged into a ZIP."
        buttonLabel={files.length > 0 ? 'Choose different .pptx file(s)' : 'Choose .pptx File(s)'}
      />

      {files.length > 0 && (
        <div className="divide-y divide-line rounded-xl border border-line bg-panel">
          {files.map((file, idx) => (
            <div key={`${file.name}:${file.size}:${file.lastModified}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                {busy && idx < doneCount ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                ) : busy && idx === doneCount ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent-ink" />
                ) : (
                  <Presentation className="h-4 w-4 shrink-0 text-ink-muted" />
                )}
                <span className="truncate font-medium text-ink">{file.name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono tabular-nums text-ink-muted">{formatBytes(file.size)}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeFile(idx)}
                  aria-label={`Remove ${file.name}`}
                  className="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-40"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <button
          disabled={busy}
          onClick={handleConvert}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-3 text-sm font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Presentation className="h-4 w-4" />}
          {busy
            ? `${status || 'Converting'} (${progress}%)`
            : files.length > 1
            ? `Convert ${files.length} PowerPoints to PDF (ZIP)`
            : 'Convert PowerPoint to PDF'}
        </button>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
      {msg && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
        </p>
      )}
    </div>
  );
};
