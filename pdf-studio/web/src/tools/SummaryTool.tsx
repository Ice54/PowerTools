import React, { useState } from 'react';
import { Sparkles, Loader2, Copy, Download, MessageSquare, Send } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { AISettingsPanel } from '../components/AISettingsPanel';
import {
  AIConfig,
  aiAskDocument,
  aiSummarizeDocument,
  isAIConfigured,
  loadAIConfig,
} from '../lib/aiClient';
import { analyzeAndSummarizePdf, DocumentSummary } from '../lib/analyzers';
import { downloadBlob, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

export const SummaryTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [aiCfg, setAiCfg] = useState<AIConfig>(() => loadAIConfig());
  const [tab, setTab] = useState<'local' | 'ai-summary' | 'ai-chat'>('local');
  const [file, setFile] = useState<File | null>(null);
  const [sentenceLimit, setSentenceLimit] = useState(6);
  const [summary, setSummary] = useState<DocumentSummary | null>(null);
  const [aiSummaryText, setAiSummaryText] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [question, setQuestion] = useState('');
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

  const runAISummary = async () => {
    if (!summary?.fullText) return;
    setBusy(true);
    setError('');
    try {
      const out = await aiSummarizeDocument(aiCfg, summary.fullText);
      setAiSummaryText(out);
      onDone(file?.name || 'document.pdf', `BYOK AI Summary (${aiCfg.provider})`);
    } catch (e) {
      setError((e as Error).message || 'AI summary failed.');
    } finally {
      setBusy(false);
    }
  };

  const askQuestion = async () => {
    if (!summary?.fullText || !question.trim()) return;
    const q = question.trim();
    setQuestion('');
    setBusy(true);
    setError('');
    const nextHist = [...chatHistory, { role: 'user' as const, content: q }];
    setChatHistory(nextHist);
    try {
      const answer = await aiAskDocument(aiCfg, summary.fullText, q, chatHistory);
      setChatHistory([...nextHist, { role: 'assistant', content: answer }]);
    } catch (e) {
      setError((e as Error).message || 'AI question failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'local', label: 'Offline Smart Summary', icon: <Sparkles className="h-3.5 w-3.5" /> },
          { id: 'ai-summary', label: 'AI Deep Summary (BYOK)', icon: <Sparkles className="h-3.5 w-3.5" /> },
          { id: 'ai-chat', label: 'Ask / Chat with PDF (BYOK)', icon: <MessageSquare className="h-3.5 w-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as 'local' | 'ai-summary' | 'ai-chat')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-amber-600 text-white'
                : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab !== 'local' && <AISettingsPanel config={aiCfg} onChange={setAiCfg} compact />}

      <FileDropzone
        compact={Boolean(file)}
        onFiles={(list) => {
          setFile(list[0]);
          setAiSummaryText('');
          setChatHistory([]);
          void handleAnalyze(list[0]);
        }}
        title={file ? file.name : 'Select a PDF to summarize, analyze, or chat with'}
        buttonLabel="Choose PDF"
      />

      {summary && tab === 'local' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="flex items-center gap-3 text-xs font-semibold">
              Summary length: {sentenceLimit} sentences
              <input
                type="range"
                min={3}
                max={15}
                value={sentenceLimit}
                onChange={(e) => setSentenceLimit(Number(e.target.value))}
                className="w-36 accent-amber-600"
              />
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
              <h3 className="text-sm font-bold">Key Takeaways (100% Offline)</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(summary.keyTakeaways.map((s) => `• ${s}`).join('\n'));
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
              <p className="text-xs text-slate-500">No selectable text detected. Run OCR PDF first for scanned files.</p>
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

      {summary && tab === 'ai-summary' && (
        <div className="space-y-4">
          <button
            disabled={busy || !isAIConfigured(aiCfg)}
            onClick={runAISummary}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? 'Generating AI Summary...' : `Generate Deep Summary via ${aiCfg.provider}`}
          </button>
          {aiSummaryText && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold">AI Summary Output</h3>
                <button
                  onClick={() => downloadBlob(new Blob([aiSummaryText], { type: 'text/markdown' }), `${stripExtension(file?.name || 'doc')}_ai_summary.md`)}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold dark:border-slate-700"
                >
                  <Download className="h-3.5 w-3.5" /> .MD
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200">{aiSummaryText}</pre>
            </div>
          )}
        </div>
      )}

      {summary && tab === 'ai-chat' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="max-h-96 space-y-3 overflow-auto pr-1">
            {chatHistory.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Ask any question about <strong>{file?.name}</strong> — answers cite page numbers!
              </p>
            ) : (
              chatHistory.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-xl p-3 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-12 bg-indigo-600 text-white'
                      : 'mr-12 bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  <pre className="whitespace-pre-wrap font-sans">{m.content}</pre>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !busy && askQuestion()}
              placeholder="Ask something about this PDF..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              disabled={busy || !question.trim() || !isAIConfigured(aiCfg)}
              onClick={askQuestion}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Ask
            </button>
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
    </div>
  );
};
