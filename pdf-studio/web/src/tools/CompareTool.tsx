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
      `Folio Comparison Report`,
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel p-4">
          <div className="flex gap-2">
            <button
              onClick={() => setMode('text')}
              className={`rounded-md px-3.5 py-2 text-xs font-medium transition ${
                mode === 'text'
                  ? 'bg-accent text-on-accent'
                  : 'border border-line-control bg-chrome text-ink-secondary hover:bg-hover hover:text-ink'
              }`}
            >
              Text Only Diff
            </button>
            <button
              onClick={() => setMode('overlay')}
              className={`rounded-md px-3.5 py-2 text-xs font-medium transition ${
                mode === 'overlay'
                  ? 'bg-accent text-on-accent'
                  : 'border border-line-control bg-chrome text-ink-secondary hover:bg-hover hover:text-ink'
              }`}
            >
              Content Overlay (Visual)
            </button>
          </div>
          <button
            disabled={busy}
            onClick={() => handleCompare(1)}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2 text-xs font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitCompareArrows className="h-4 w-4" />}
            Compare PDFs
          </button>
        </div>
      )}

      {mode === 'text' && textRes && (
        <div className="space-y-4 rounded-lg border border-line bg-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
              <span className="font-semibold text-accent-ink">+{textRes.addedWords} added</span>
              <span className="text-ink-muted">·</span>
              <span className="font-semibold text-danger-ink">-{textRes.removedWords} removed</span>
              <span className="text-ink-muted">·</span>
              <span className="text-ink-muted">{textRes.unchangedWords} unchanged</span>
            </div>
            <div className="flex gap-2">
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Filter keyword..."
                className="rounded-md border border-line-control bg-chrome px-3 py-1.5 text-xs text-ink outline-none focus:border-line-strong"
              />
              <button
                onClick={downloadReport}
                className="inline-flex items-center gap-1 rounded-md border border-line-control bg-chrome px-3 py-1.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-hover"
              >
                <Download className="h-3.5 w-3.5" /> Report
              </button>
            </div>
          </div>
          <div className="max-h-[520px] overflow-auto whitespace-pre-wrap rounded-md border border-line bg-chrome p-4 text-xs leading-relaxed text-ink">
            {textRes.changes
              .filter((c) => !keyword || c.value.toLowerCase().includes(keyword.toLowerCase()))
              .map((c, i) => (
                <span
                  key={i}
                  className={
                    c.added
                      ? 'bg-accent-soft text-accent-ink'
                      : c.removed
                      ? 'bg-danger-soft text-danger-ink line-through'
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
        <div className="space-y-4 rounded-lg border border-line bg-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium">
            <div>
              Visual pixel diff: <span className="font-mono font-semibold text-danger-ink">{overlayRes.changedPercent}%</span> changed
              <span className="ml-3 text-ink-muted">(Red = removed in A · Slate = added in B)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={overlayPage <= 1}
                onClick={() => handleCompare(overlayPage - 1)}
                className="rounded-md border border-line-control bg-chrome px-2.5 py-1 text-ink disabled:opacity-40"
              >
                Prev
              </button>
              <span className="tabular-nums text-ink-secondary">
                Page {overlayPage} / {Math.max(overlayRes.totalPagesA, overlayRes.totalPagesB)}
              </span>
              <button
                disabled={overlayPage >= Math.max(overlayRes.totalPagesA, overlayRes.totalPagesB)}
                onClick={() => handleCompare(overlayPage + 1)}
                className="rounded-md border border-line-control bg-chrome px-2.5 py-1 text-ink disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
          <div className="flex justify-center overflow-auto rounded-md border border-line bg-chrome p-4">
            <img src={overlayRes.diffDataUrl} alt="Visual diff overlay" className="max-h-[680px] rounded border border-line" />
          </div>
        </div>
      )}

      {error && <p className="rounded-md border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger-ink">{error}</p>}
    </div>
  );
};
