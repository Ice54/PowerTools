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
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition ${
              tab === t.id
                ? 'bg-accent text-on-accent'
                : 'border border-line-control bg-panel text-ink-secondary hover:bg-hover hover:text-ink'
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel p-4">
            <label className="flex items-center gap-3 text-xs font-medium text-ink-secondary">
              Summary length: <span className="font-mono tabular-nums text-ink">{sentenceLimit}</span> sentences
              <input
                type="range"
                min={3}
                max={15}
                value={sentenceLimit}
                onChange={(e) => setSentenceLimit(Number(e.target.value))}
                className="w-36 accent-[var(--accent-solid)]"
              />
            </label>
            <button
              disabled={busy}
              onClick={() => handleAnalyze()}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-50"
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
              <div key={s.label} className="rounded-lg border border-line bg-panel p-4 text-center">
                <div className="font-mono text-2xl font-semibold tabular-nums text-ink">{s.val}</div>
                <div className="mt-0.5 text-xs text-ink-muted">{s.label}</div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-line bg-panel p-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Key Takeaways (100% Offline)</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(summary.keyTakeaways.map((s) => `• ${s}`).join('\n'));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line-control bg-chrome px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-hover"
                >
                  <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy'}
                </button>
                <button
                  onClick={() => {
                    const md = `# Summary: ${file?.name}\n\n## Key Takeaways\n${summary.keyTakeaways.map((s) => `- ${s}`).join('\n')}\n\n## Top Keywords\n${summary.topKeywords.map((k) => `${k.word} (${k.count})`).join(', ')}\n`;
                    downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${stripExtension(file?.name || 'doc')}_summary.md`);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line-control bg-chrome px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-hover"
                >
                  <Download className="h-3.5 w-3.5" /> .MD
                </button>
              </div>
            </div>
            {summary.keyTakeaways.length ? (
              <ul className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
                {summary.keyTakeaways.map((s, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="mt-2 h-1 w-1 shrink-0 bg-accent" aria-hidden="true" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted">No selectable text detected. Run OCR PDF first for scanned files.</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-line bg-panel p-5">
              <h3 className="mb-3 text-sm font-semibold text-ink">Top Keywords</h3>
              <div className="flex flex-wrap gap-2">
                {summary.topKeywords.map((k) => (
                  <span key={k.word} className="rounded-md border border-line bg-chrome px-2.5 py-1 font-mono text-xs text-ink-secondary">
                    {k.word} <span className="text-ink-muted">({k.count})</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-panel p-5">
              <h3 className="mb-3 text-sm font-semibold text-ink">Detected Outline / Headings</h3>
              {summary.headings.length ? (
                <ul className="max-h-56 space-y-1.5 overflow-auto text-xs text-ink-secondary">
                  {summary.headings.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              ) : (
                <p className="text-xs text-ink-muted">No distinct headings detected.</p>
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
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-2.5 text-sm font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? 'Generating AI Summary...' : `Generate Deep Summary via ${aiCfg.provider}`}
          </button>
          {aiSummaryText && (
            <div className="rounded-lg border border-line bg-panel p-6">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">AI Summary Output</h3>
                <button
                  onClick={() => downloadBlob(new Blob([aiSummaryText], { type: 'text/markdown' }), `${stripExtension(file?.name || 'doc')}_ai_summary.md`)}
                  className="inline-flex items-center gap-1 rounded-md border border-line-control bg-chrome px-2.5 py-1 text-xs font-medium text-ink"
                >
                  <Download className="h-3.5 w-3.5" /> .MD
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-secondary">{aiSummaryText}</pre>
            </div>
          )}
        </div>
      )}

      {summary && tab === 'ai-chat' && (
        <div className="space-y-4 rounded-lg border border-line bg-panel p-5">
          <div className="max-h-96 space-y-3 overflow-auto pr-1">
            {chatHistory.length === 0 ? (
              <p className="py-8 text-center text-xs text-ink-muted">
                Ask any question about <strong className="text-ink">{file?.name}</strong> — answers cite page numbers!
              </p>
            ) : (
              chatHistory.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-md border p-3 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-12 border-accent-line bg-accent text-on-accent'
                      : 'mr-12 border-line bg-chrome text-ink'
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
              className="flex-1 rounded-md border border-line-control bg-chrome px-4 py-2 text-sm text-ink outline-none focus:border-line-strong"
            />
            <button
              disabled={busy || !question.trim() || !isAIConfigured(aiCfg)}
              onClick={askQuestion}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-5 py-2 text-sm font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Ask
            </button>
          </div>
        </div>
      )}

      {error && <p className="rounded-md border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger-ink">{error}</p>}
    </div>
  );
};
