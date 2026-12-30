import React, { useState } from 'react';
import { FileDown, Loader2, CheckCircle2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { FileDropzone } from '../components/FileDropzone';
import { excelToPdf, htmlToPdf, markdownToPdf, wordToPdf } from '../lib/converters';
import { downloadBytes, formatBytes, stripExtension } from '../lib/pdfUtils';

export const OfficeToPdfTool: React.FC<{
  mode: 'word' | 'excel' | 'html';
  onDone: (fileName: string, summary: string) => void;
}> = ({ mode, onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [markupMode, setMarkupMode] = useState<'markdown' | 'html'>('markdown');
  const [markupText, setMarkupText] = useState(
    '# Hello from Folio\n\nWrite **Markdown** or **HTML** here and export straight to a clean multi-page PDF.\n\n- 100% local & private\n- Zero login or limits\n- Works offline\n'
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleFile = async (list: File[]) => {
    const f = list[0];
    setFile(f);
    setError('');
    setMsg('');
    if (mode === 'excel') {
      try {
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
        setSheets(wb.SheetNames);
        setSelectedSheet('');
      } catch {
        setError('Could not read spreadsheet.');
      }
    } else if (mode === 'html') {
      const txt = await f.text();
      setMarkupText(txt);
      setMarkupMode(f.name.toLowerCase().endsWith('.md') ? 'markdown' : 'html');
    }
  };

  const handleConvert = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      let bytes: Uint8Array;
      let outName = 'document.pdf';
      if (mode === 'word') {
        if (!file) throw new Error('Select a .docx file first.');
        bytes = await wordToPdf(file, pageSize);
        outName = `${stripExtension(file.name)}.pdf`;
      } else if (mode === 'excel') {
        if (!file) throw new Error('Select an .xlsx or .csv file first.');
        const res = await excelToPdf(file, {
          orientation,
          selectedSheet: selectedSheet || undefined,
        });
        bytes = res.bytes;
        outName = `${stripExtension(file.name)}.pdf`;
      } else {
        bytes =
          markupMode === 'markdown'
            ? await markdownToPdf(markupText, pageSize)
            : await htmlToPdf(markupText, pageSize);
        outName = file ? `${stripExtension(file.name)}.pdf` : `converted_${markupMode}.pdf`;
      }
      downloadBytes(bytes, outName);
      const summary = `Created ${outName} (${formatBytes(bytes.byteLength)})`;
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
      {mode !== 'html' ? (
        <FileDropzone
          accept={mode === 'word' ? '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document' : '.xlsx,.xls,.csv'}
          onFiles={handleFile}
          compact={Boolean(file)}
          title={
            file
              ? `${file.name} (${formatBytes(file.size)})`
              : mode === 'word'
              ? 'Select a Word (.docx) document'
              : 'Select an Excel (.xlsx / .csv) file'
          }
          subtitle={
            mode === 'word'
              ? 'Preserves headings, paragraphs, lists, code, and tables locally.'
              : 'Converts sheets into crisp auto-sized PDF tables with header shading.'
          }
          buttonLabel={mode === 'word' ? 'Choose .docx' : 'Choose Spreadsheet'}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5 rounded-md border border-line bg-chrome p-1">
              {(['markdown', 'html'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMarkupMode(m)}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    markupMode === m
                      ? 'bg-accent text-on-accent'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {m === 'markdown' ? 'Markdown' : 'HTML'}
                </button>
              ))}
            </div>
            <label className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:border-orange-400 dark:border-slate-700 dark:bg-slate-900">
              Upload .html / .md file
              <input
                type="file"
                accept=".html,.htm,.md,.markdown,.txt"
                className="hidden"
                onChange={(e) => e.target.files?.length && handleFile(Array.from(e.target.files))}
              />
            </label>
          </div>
          <textarea
            value={markupText}
            onChange={(e) => setMarkupText(e.target.value)}
            rows={12}
            className="w-full rounded-2xl border border-slate-200 bg-white p-4 font-mono text-xs outline-none focus:border-orange-500 dark:border-slate-700 dark:bg-slate-900"
            placeholder="Paste HTML or Markdown here..."
          />
        </div>
      )}

      {(file || mode === 'html') && (
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap gap-3">
            {mode === 'excel' ? (
              <>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-slate-500">Orientation</span>
                  <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                    <option value="landscape">Landscape (recommended)</option>
                    <option value="portrait">Portrait</option>
                  </select>
                </label>
                {sheets.length > 1 && (
                  <label className="text-xs">
                    <span className="mb-1 block font-semibold text-slate-500">Sheet</span>
                    <select value={selectedSheet} onChange={(e) => setSelectedSheet(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                      <option value="">All sheets ({sheets.length})</option>
                      {sheets.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                )}
              </>
            ) : (
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Page Size</span>
                <select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter')} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                  <option value="a4">A4</option>
                  <option value="letter">US Letter</option>
                </select>
              </label>
            )}
          </div>
          <button
            disabled={busy}
            onClick={handleConvert}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Convert to PDF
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
