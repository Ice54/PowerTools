import React, { useState } from 'react';
import { ScanText, Loader2, CheckCircle2, Copy, Download } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { runOcrOnPdf } from '../lib/converters';
import { downloadBlob, downloadBytes, formatBytes, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

const LANGUAGES = [
  { code: 'eng', label: 'English' },
  { code: 'spa', label: 'Spanish' },
  { code: 'fra', label: 'French' },
  { code: 'deu', label: 'German' },
  { code: 'ita', label: 'Italian' },
  { code: 'por', label: 'Portuguese' },
  { code: 'ara', label: 'Arabic' },
  { code: 'hin', label: 'Hindi' },
  { code: 'chi_sim', label: 'Chinese (Simplified)' },
  { code: 'jpn', label: 'Japanese' },
];

export const OcrTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [lang, setLang] = useState('eng');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [pdfOut, setPdfOut] = useState<Uint8Array | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setText('');
    setPdfOut(null);
    try {
      const data = await readFileAsUint8Array(file);
      const res = await runOcrOnPdf(data, lang, (pct, st) => {
        setProgress(pct);
        setStatus(st);
      });
      setText(res.text);
      setPdfOut(res.searchablePdf);
      setWordCount(res.wordCount);
      onDone(file.name, `OCR complete (${lang}, ${res.wordCount.toLocaleString()} indexed word boxes)`);
    } catch (e) {
      setError((e as Error).message || 'OCR failed. First-time language download requires internet access.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs text-teal-900 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-200">
        Powered by client-side <strong>Tesseract.js WASM</strong>. Recognition runs locally on your CPU — scanned images are never uploaded. (First run downloads the selected language pack and caches it.)
      </div>

      <FileDropzone
        compact={Boolean(file)}
        onFiles={(list) => {
          setFile(list[0]);
          setText('');
          setPdfOut(null);
        }}
        title={file ? `${file.name} (${formatBytes(file.size)})` : 'Select a scanned PDF to run OCR'}
        buttonLabel="Choose PDF"
      />

      {file && (
        <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <label className="text-xs">
            <span className="mb-1 block font-semibold text-slate-500">Document Language</span>
            <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800">
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          <button
            disabled={busy}
            onClick={run}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4" />}
            {busy ? `${status} (${progress}%)` : 'Run Local OCR'}
          </button>
        </div>
      )}

      {pdfOut && (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> OCR Complete ({wordCount.toLocaleString()} per-word bounding boxes embedded)
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => downloadBytes(pdfOut, `${stripExtension(file!.name)}_searchable.pdf`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" /> Searchable PDF
              </button>
              <button
                onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${stripExtension(file!.name)}_ocr.txt`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> .TXT
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
              >
                <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950">{text}</pre>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
    </div>
  );
};

