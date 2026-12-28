import React, { useState } from 'react';
import { Download, Loader2, CheckCircle2, Copy } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { pdfToExcel, pdfToImages, pdfToMarkdown, pdfToPptx, pdfToWord } from '../lib/converters';
import { convertToPdfA } from '../lib/pdfEngine';
import {
  downloadAsZip,
  downloadBlob,
  downloadBytes,
  formatBytes,
  readFileAsUint8Array,
  stripExtension,
} from '../lib/pdfUtils';

export type PdfFromMode = 'jpg' | 'word' | 'excel' | 'pptx' | 'markdown' | 'pdfa';

export const PdfFromTool: React.FC<{
  mode: PdfFromMode;
  onDone: (fileName: string, summary: string) => void;
}> = ({ mode, onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [imgFormat, setImgFormat] = useState<'jpg' | 'png'>('jpg');
  const [imgScale, setImgScale] = useState(2);
  const [imgQuality, setImgQuality] = useState(0.88);
  const [pptxMode, setPptxMode] = useState<'visual' | 'editable'>('visual');
  const [pdfaConf, setPdfaConf] = useState<'1b' | '2b' | '3b'>('2b');
  const [markdownOut, setMarkdownOut] = useState('');
  const [copied, setCopied] = useState(false);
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
    setProgress(0);
    try {
      const data = await readFileAsUint8Array(file);
      const base = stripExtension(file.name);

      if (mode === 'jpg') {
        const imgs = await pdfToImages(data, {
          format: imgFormat,
          scale: imgScale,
          quality: imgQuality,
          baseName: base,
          onProgress: (p, s) => { setProgress(p); setStatus(s); },
        });
        if (imgs.length === 1) {
          downloadBytes(imgs[0].data, imgs[0].name, imgFormat === 'png' ? 'image/png' : 'image/jpeg');
        } else {
          await downloadAsZip(imgs, `${base}_images.zip`);
        }
        const summary = `Exported ${imgs.length} ${imgFormat.toUpperCase()} image(s)`;
        setMsg(summary);
        onDone(file.name, summary);
      } else if (mode === 'word') {
        const blob = await pdfToWord(data);
        downloadBlob(blob, `${base}.docx`);
        const summary = `Exported editable Word document (${formatBytes(blob.size)})`;
        setMsg(summary);
        onDone(`${base}.docx`, summary);
      } else if (mode === 'excel') {
        const bytes = await pdfToExcel(data);
        downloadBytes(bytes, `${base}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        const summary = `Exported Excel workbook (${formatBytes(bytes.byteLength)})`;
        setMsg(summary);
        onDone(`${base}.xlsx`, summary);
      } else if (mode === 'pptx') {
        const blob = await pdfToPptx(data, pptxMode, (p, s) => { setProgress(p); setStatus(s); });
        downloadBlob(blob, `${base}.pptx`);
        const summary = `Exported PowerPoint deck (${pptxMode} slides)`;
        setMsg(summary);
        onDone(`${base}.pptx`, summary);
      } else if (mode === 'markdown') {
        const md = await pdfToMarkdown(data);
        setMarkdownOut(md);
        downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${base}.md`);
        const summary = `Converted to Markdown (${md.length.toLocaleString()} chars)`;
        setMsg(summary);
        onDone(`${base}.md`, summary);
      } else if (mode === 'pdfa') {
        const bytes = await convertToPdfA(data, base, pdfaConf);
        downloadBytes(bytes, `${base}_pdfa-${pdfaConf}.pdf`);
        const summary = `Converted to archival PDF/A-${pdfaConf.toUpperCase()} (${formatBytes(bytes.byteLength)})`;
        setMsg(summary);
        onDone(`${base}_pdfa.pdf`, summary);
      }
    } catch (e) {
      setError((e as Error).message || 'Conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        onFiles={(list) => {
          setFile(list[0]);
          setMarkdownOut('');
          setMsg('');
          setError('');
        }}
        compact={Boolean(file)}
        title={file ? `${file.name} (${formatBytes(file.size)})` : 'Select a PDF file to convert'}
        buttonLabel={file ? 'Change PDF' : 'Choose PDF'}
      />

      {file && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {mode === 'jpg' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Format</span>
                <select value={imgFormat} onChange={(e) => setImgFormat(e.target.value as 'jpg' | 'png')} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                  <option value="jpg">JPG (smaller size)</option>
                  <option value="png">PNG (lossless)</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Resolution Scale</span>
                <select value={imgScale} onChange={(e) => setImgScale(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                  <option value={1}>1× (Standard ~72 DPI)</option>
                  <option value={2}>2× (Crisp ~144 DPI)</option>
                  <option value={3}>3× (Ultra ~216 DPI)</option>
                </select>
              </label>
              {imgFormat === 'jpg' && (
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-slate-500">Quality ({Math.round(imgQuality * 100)}%)</span>
                  <input type="range" min="0.4" max="1" step="0.04" value={imgQuality} onChange={(e) => setImgQuality(Number(e.target.value))} className="mt-2 w-full accent-sky-500" />
                </label>
              )}
            </div>
          )}

          {mode === 'pptx' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                onClick={() => setPptxMode('visual')}
                className={`rounded-xl border p-4 text-left ${pptxMode === 'visual' ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/40' : 'border-slate-200 dark:border-slate-700'}`}
              >
                <div className="text-sm font-bold">High-Res Visual Slides</div>
                <div className="text-xs text-slate-500">Exact layout preservation as crisp slide images.</div>
              </button>
              <button
                onClick={() => setPptxMode('editable')}
                className={`rounded-xl border p-4 text-left ${pptxMode === 'editable' ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/40' : 'border-slate-200 dark:border-slate-700'}`}
              >
                <div className="text-sm font-bold">Editable Text Slides</div>
                <div className="text-xs text-slate-500">Extracts text into editable PowerPoint text boxes.</div>
              </button>
            </div>
          )}

          {mode === 'pdfa' && (
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-slate-500">PDF/A Conformance Profile</span>
              <select value={pdfaConf} onChange={(e) => setPdfaConf(e.target.value as '1b' | '2b' | '3b')} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="1b">PDF/A-1b (Basic ISO 19005-1)</option>
                <option value="2b">PDF/A-2b (Recommended ISO 19005-2)</option>
                <option value="3b">PDF/A-3b (Attachments ISO 19005-3)</option>
              </select>
            </label>
          )}

          <button
            disabled={busy}
            onClick={handleConvert}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {busy
              ? status
                ? `${status} (${progress}%)`
                : 'Converting locally...'
              : `Convert & Download ${mode.toUpperCase()}`}
          </button>
        </div>
      )}

      {markdownOut && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Markdown Preview</span>
            <button
              onClick={() => {
                navigator.clipboard.writeText(markdownOut);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:border-sky-400 dark:border-slate-700"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy Markdown'}
            </button>
          </div>
          <pre className="max-h-96 overflow-auto rounded-xl bg-slate-50 p-4 text-xs text-slate-800 dark:bg-slate-950 dark:text-slate-200">
            {markdownOut}
          </pre>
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
