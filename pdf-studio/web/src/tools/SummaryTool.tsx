import React, { useState } from 'react';
import { Sparkles, Loader2, Copy, Download } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { analyzeAndSummarizePdf, DocumentSummary } from '../lib/analyzers';
import { downloadBlob, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

export const SummaryTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [sentenceLimit, setSentenceLimit] = useState(6);
  const [summary, setSummary] = useState<DocumentSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyze = async (targetFile?: File) => {
    const f = targetFile || file;
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      const data = await readFileAsUint8Array(f);
      const res = await analyzeAndSummarizePdf(data, sentenceLimit);
      setSummary(res);
      onDone(f.name, `Analyzed ${res.pageCount} pages, ${res.wordCount.toLocaleString()} words`);
    } catch (e) {
      setError((e as Error).message || 'Could not analyze PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <strong>100% Local Smart Summarizer:</strong> Uses extractive frequency/position scoring right in your browser — zero API keys, zero cloud AI, zero token caps, works completely offline.
      </div>

      <FileDropzone
        compact={Boolean(file)}
        onFiles={(list) => {
          setFile(list[0]);
          void handleAnalyze(list[0]);
        }}
        title={file ? file.name : 'Select a PDF to summarize & analyze'}
        buttonLabel="Choose PDF"
      />

      {file && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <label className="flex items-center gap-3 text-xs font-semibold">
            Summary length: {sentenceLimit} sentences
            <input type="range" min={3} max={15} value={sentenceLimit} onChange={(e) => setSentenceLimit(Number(e.target.value))} className="w-36 accent-amber-600" />
          </label>
          <button
            disabled={busy}
            onClick={() => handleAnalyze()}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Refresh Summary
          </button>
        </div>
      )}

      {summary && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Pages', val: summary.pageCount },
              { label: 'Words', val: summary.wordCount.toLocaleString() },
              { label: 'Reading Time', val: `~${summary.readingTimeMinutes} min` },
              { label: 'Headings', val: summary.headings.length },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="text-2xl font-black text-slate-900 dark:text-white">{s.val}</div>
                <div className="text-xs text-slate-500">{s.label}</div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold">Key Takeaways</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const txt = summary.keyTakeaways.map((s) => `• ${s}`).join('\n');
                    navigator.clipboard.writeText(txt);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold dark:border-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy'}
                </button>
                <button
                  onClick={() => {
                    const md = `# Summary: ${file?.name}\n\n## Key Takeaways\n${summary.keyTakeaways.map((s) => `- ${s}`).join('\n')}\n\n## Top Keywords\n${summary.topKeywords.map((k) => `${k.word} (${k.count})`).join(', ')}\n`;
                    downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${stripExtension(file?.name || 'doc')}_summary.md`);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold dark:border-slate-700"
                >
                  <Download className="h-3.5 w-3.5" /> .MD
                </button>
              </div>
            </div>
            {summary.keyTakeaways.length ? (
              <ul className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {summary.keyTakeaways.map((s, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No selectable prose detected. If this is a scanned PDF, run OCR PDF first!</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-sm font-bold">Top Keywords</h3>
              <div className="flex flex-wrap gap-2">
                {summary.topKeywords.map((k) => (
                  <span key={k.word} className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    {k.word} <span className="opacity-60">({k.count})</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-sm font-bold">Detected Outline / Headings</h3>
              {summary.headings.length ? (
                <ul className="max-h-56 space-y-1.5 overflow-auto text-xs text-slate-600 dark:text-slate-300">
                  {summary.headings.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">No distinct headings detected.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
    </div>
  );
};
