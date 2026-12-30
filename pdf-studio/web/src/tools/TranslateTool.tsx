import React, { useState } from 'react';
import { Languages, Loader2, CheckCircle2, Download, Copy } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { AISettingsPanel } from '../components/AISettingsPanel';
import { AIConfig, aiTranslateText, isAIConfigured, loadAIConfig } from '../lib/aiClient';
import { extractStructuredLines, textPagesToPdf } from '../lib/converters';
import { downloadBlob, downloadBytes, formatBytes, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

const TARGET_LANGUAGES = [
  'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Dutch', 'Russian',
  'Arabic', 'Urdu', 'Hindi', 'Bengali', 'Chinese (Simplified)', 'Chinese (Traditional)',
  'Japanese', 'Korean', 'Turkish', 'Polish', 'Swedish', 'Norwegian', 'Greek',
  'Vietnamese', 'Thai', 'Indonesian', 'English',
];

export const TranslateTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [aiCfg, setAiCfg] = useState<AIConfig>(() => loadAIConfig());
  const [file, setFile] = useState<File | null>(null);
  const [targetLang, setTargetLang] = useState('Spanish');
  const [origPages, setOrigPages] = useState<string[]>([]);
  const [translatedPages, setTranslatedPages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const handleTranslate = async () => {
    if (!file) return;
    if (!isAIConfigured(aiCfg)) {
      return setError('Configure your API key (or local Ollama server) above before translating.');
    }
    setBusy(true);
    setError('');
    setTranslatedPages([]);
    setProgress(0);
    try {
      const data = await readFileAsUint8Array(file);
      const pages = await extractStructuredLines(data);
      const originals = pages.map((p) => p.plainText);
      setOrigPages(originals);

      const translated: string[] = [];
      for (let i = 0; i < originals.length; i++) {
        setProgress(Math.round((i / originals.length) * 100));
        setStatus(`Translating page ${i + 1} of ${originals.length} into ${targetLang}...`);
        const out = await aiTranslateText(aiCfg, originals[i], targetLang);
        translated.push(out);
      }
      setTranslatedPages(translated);
      setProgress(100);
      setStatus('Done');
      onDone(file.name, `Translated ${translated.length} page(s) to ${targetLang}`);
    } catch (e) {
      setError((e as Error).message || 'Translation failed.');
    } finally {
      setBusy(false);
    }
  };

  const downloadTranslatedPdf = async () => {
    if (!file || !translatedPages.length) return;
    try {
      const bytes = await textPagesToPdf(translatedPages);
      downloadBytes(bytes, `${stripExtension(file.name)}_${targetLang.toLowerCase().replace(/\W+/g, '_')}.pdf`);
    } catch {
      setError('Could not render non-Latin glyphs into standard PDF font — use Download .TXT / .MD to keep full Unicode.');
    }
  };

  return (
    <div className="space-y-6">
      <AISettingsPanel config={aiCfg} onChange={setAiCfg} compact />

      <FileDropzone
        compact={Boolean(file)}
        onFiles={(list) => {
          setFile(list[0]);
          setTranslatedPages([]);
          setOrigPages([]);
          setError('');
        }}
        title={file ? `${file.name} (${formatBytes(file.size)})` : 'Select a PDF to translate'}
        subtitle="Calls your own API key (or local Ollama) directly from your browser — zero server on our side."
        buttonLabel="Choose PDF"
      />

      {file && (
        <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <label className="text-xs">
            <span className="mb-1 block font-semibold text-slate-500">Target Language</span>
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {TARGET_LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          <button
            disabled={busy || !isAIConfigured(aiCfg)}
            onClick={handleTranslate}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-accent px-6 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
            {busy ? `${status} (${progress}%)` : `Translate to ${targetLang}`}
          </button>
        </div>
      )}

      {translatedPages.length > 0 && (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Translated {translatedPages.length} page(s) to {targetLang}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={downloadTranslatedPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
              <button
                onClick={() =>
                  downloadBlob(
                    new Blob([translatedPages.map((t, i) => `## Page ${i + 1}\n\n${t}`).join('\n\n---\n\n')], {
                      type: 'text/markdown;charset=utf-8',
                    }),
                    `${stripExtension(file!.name)}_${targetLang}.md`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> .MD (Unicode)
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(translatedPages.join('\n\n'));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
              >
                <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="max-h-[540px] space-y-4 overflow-auto">
            {translatedPages.map((tr, i) => (
              <div key={i} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 text-xs md:grid-cols-2 dark:border-slate-800">
                <div>
                  <div className="mb-1 font-bold text-slate-400">Original (Page {i + 1})</div>
                  <pre className="whitespace-pre-wrap font-sans text-slate-600 dark:text-slate-300">{origPages[i]}</pre>
                </div>
                <div className="border-t pt-2 md:border-l md:border-t-0 md:pl-3 md:pt-0 dark:border-slate-800">
                  <div className="mb-1 font-bold text-indigo-600 dark:text-indigo-400">{targetLang} (Page {i + 1})</div>
                  <pre className="whitespace-pre-wrap font-sans text-slate-900 dark:text-white">{tr}</pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
    </div>
  );
};

