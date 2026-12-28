import React, { useState } from 'react';
import { GitCompareArrows, Loader2, Download } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import {
  comparePdfOverlay,
  comparePdfText,
  OverlayCompareResult,
  TextCompareResult,
} from '../lib/analyzers';
import { downloadBlob, readFileAsUint8Array } from '../lib/pdfUtils';

export const CompareTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [bytesA, setBytesA] = useState<Uint8Array | null>(null);
  const [bytesB, setBytesB] = useState<Uint8Array | null>(null);
  const [mode, setMode] = useState<'text' | 'overlay'>('text');
  const [textRes, setTextRes] = useState<TextCompareResult | null>(null);
  const [overlayRes, setOverlayRes] = useState<OverlayCompareResult | null>(null);
  const [overlayPage, setOverlayPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleCompare = async (targetPage = 1) => {
    if (!bytesA || !bytesB || !fileA || !fileB) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'text') {
        const res = await comparePdfText(bytesA, bytesB);
        setTextRes(res);
        onDone(`${fileA.name} vs ${fileB.name}`, `+${res.addedWords} / -${res.removedWords} words`);
      } else {
        const res = await comparePdfOverlay(bytesA, bytesB, targetPage);
        setOverlayRes(res);
        setOverlayPage(targetPage);
        onDone(`${fileA.name} vs ${fileB.name}`, `Overlay page ${targetPage}: ${res.changedPercent}% changed`);
      }
    } catch (e) {
      setError((e as Error).message || 'Comparison failed.');
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = () => {
    if (!textRes || !fileA || !fileB) return;
    const lines = [
      `PDF Studio Comparison Report`,
      `Original: ${fileA.name}`,
      `Modified: ${fileB.name}`,
      `Added words: ${textRes.addedWords}`,
      `Removed words: ${textRes.removedWords}`,
      `Unchanged words: ${textRes.unchangedWords}`,
      `\n--- DIFF ---\n`,
      ...textRes.changes.map((c) => (c.added ? `[+${c.value}]` : c.removed ? `[-${c.value}]` : c.value)),
    ];
    downloadBlob(new Blob([lines.join('')], { type: 'text/plain;charset=utf-8' }), 'comparison_report.txt');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FileDropzone
          compact
          onFiles={async (list) => {
            setFileA(list[0]);
            setBytesA(await readFileAsUint8Array(list[0]));
            setTextRes(null);
            setOverlayRes(null);
          }}
          title={fileA ? `A: ${fileA.name}` : 'Original PDF (Version A)'}
          buttonLabel={fileA ? 'Change A' : 'Select PDF A'}
        />
        <FileDropzone
          compact
          onFiles={async (list) => {
            setFileB(list[0]);
            setBytesB(await readFileAsUint8Array(list[0]));
            setTextRes(null);
            setOverlayRes(null);
          }}
          title={fileB ? `B: ${fileB.name}` : 'Revised PDF (Version B)'}
          buttonLabel={fileB ? 'Change B' : 'Select PDF B'}
        />
      </div>

      {bytesA && bytesB && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex gap-2">
            <button
              onClick={() => setMode('text')}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${mode === 'text' ? 'bg-cyan-700 text-white' : 'border border-slate-200 dark:border-slate-700'}`}
            >
              Text Only Diff
            </button>
            <button
              onClick={() => setMode('overlay')}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${mode === 'overlay' ? 'bg-cyan-700 text-white' : 'border border-slate-200 dark:border-slate-700'}`}
            >
              Content Overlay (Visual)
            </button>
          </div>
          <button
            disabled={busy}
            onClick={() => handleCompare(1)}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-cyan-800 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitCompareArrows className="h-4 w-4" />}
            Compare PDFs
          </button>
        </div>
      )}

      {mode === 'text' && textRes && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">+{textRes.addedWords} added</span>
              <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-700 dark:bg-rose-950 dark:text-rose-300">-{textRes.removedWords} removed</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{textRes.unchangedWords} unchanged</span>
            </div>
            <div className="flex gap-2">
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Filter keyword..."
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button onClick={downloadReport} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-cyan-500 dark:border-slate-700">
                <Download className="h-3.5 w-3.5" /> Report
              </button>
            </div>
          </div>
          <div className="max-h-[520px] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-xs leading-relaxed dark:bg-slate-950">
            {textRes.changes
              .filter((c) => !keyword || c.value.toLowerCase().includes(keyword.toLowerCase()))
              .map((c, i) => (
                <span
                  key={i}
                  className={
                    c.added
                      ? 'bg-emerald-200/80 text-emerald-950 dark:bg-emerald-900/70 dark:text-emerald-100'
                      : c.removed
                      ? 'bg-rose-200/80 text-rose-950 line-through dark:bg-rose-900/70 dark:text-rose-100'
                      : ''
                  }
                >
                  {c.value}
                </span>
              ))}
          </div>
        </div>
      )}

      {mode === 'overlay' && overlayRes && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
            <div>
              Visual pixel diff: <span className="text-rose-600">{overlayRes.changedPercent}%</span> changed
              <span className="ml-3 text-slate-500">(Red = removed in A • Green = added in B)</span>
            </div>
            <div className="flex items-center gap-2">
              <button disabled={overlayPage <= 1} onClick={() => handleCompare(overlayPage - 1)} className="rounded border px-2.5 py-1 disabled:opacity-40">Prev</button>
              <span>Page {overlayPage} / {Math.max(overlayRes.totalPagesA, overlayRes.totalPagesB)}</span>
              <button disabled={overlayPage >= Math.max(overlayRes.totalPagesA, overlayRes.totalPagesB)} onClick={() => handleCompare(overlayPage + 1)} className="rounded border px-2.5 py-1 disabled:opacity-40">Next</button>
            </div>
          </div>
          <div className="flex justify-center overflow-auto rounded-xl bg-slate-100 p-4 dark:bg-slate-950">
            <img src={overlayRes.diffDataUrl} alt="Visual diff overlay" className="max-h-[680px] rounded shadow-lg" />
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
    </div>
  );
};
