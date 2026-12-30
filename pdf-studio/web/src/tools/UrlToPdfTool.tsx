import React, { useState } from 'react';
import { Globe, Loader2, CheckCircle2, Download, MonitorDown } from 'lucide-react';
import { downloadBytes, formatBytes, getElectronAPI } from '../lib/pdfUtils';

export const UrlToPdfTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const api = getElectronAPI();
  const isDesktop = Boolean(api?.urlToPdf);

  const [url, setUrl] = useState('https://example.com');
  const [pageSize, setPageSize] = useState<'A4' | 'Letter' | 'Legal'>('A4');
  const [landscape, setLandscape] = useState(false);
  const [printBackground, setPrintBackground] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleCapture = async () => {
    setError('');
    setMsg('');
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      return setError('Enter a valid http:// or https:// URL.');
    }
    if (!api?.urlToPdf) {
      return setError('Live URL capture requires the Folio Desktop App (browsers block cross-origin webpages via CORS).');
    }

    setBusy(true);
    try {
      const res = await api.urlToPdf(trimmed, { pageSize, landscape, printBackground });
      if (!res.ok || !res.data) {
        throw new Error(res.error || 'Failed to render URL to PDF.');
      }
      const host = new URL(trimmed).hostname.replace(/[^a-z0-9.-]/gi, '_');
      const outName = `${host}.pdf`;
      downloadBytes(new Uint8Array(res.data), outName);
      const summary = `Captured ${trimmed} (${formatBytes(res.data.byteLength)})`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Capture failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!isDesktop && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-chrome p-4 text-sm text-ink-secondary sm:flex-row sm:items-center sm:justify-between">
          <div>
            <strong className="text-ink">Desktop App Feature (Native Chromium Renderer):</strong> Web browsers block reading arbitrary external websites (CORS). Use the free <strong className="text-ink">Folio Desktop App</strong> for pixel-perfect URL → PDF conversion — or use <strong className="text-ink">HTML / MD to PDF</strong> in the browser.
          </div>
          <a
            href="https://github.com/Ice54/PowerTools/releases"
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line-control bg-panel px-3.5 py-2 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-hover"
          >
            <MonitorDown className="h-4 w-4" /> Download Desktop
          </a>
        </div>
      )}

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <label className="block text-xs">
          <span className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">Webpage URL</span>
          <div className="relative">
            <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="text-xs">
            <span className="mb-1 block font-semibold text-slate-500">Page Size</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as 'A4' | 'Letter' | 'Legal')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="A4">A4</option>
              <option value="Letter">US Letter</option>
              <option value="Legal">US Legal</option>
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs font-medium">
            <input
              type="checkbox"
              checked={landscape}
              onChange={(e) => setLandscape(e.target.checked)}
              className="accent-sky-600"
            />
            Landscape orientation
          </label>
          <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs font-medium">
            <input
              type="checkbox"
              checked={printBackground}
              onChange={(e) => setPrintBackground(e.target.checked)}
              className="accent-sky-600"
            />
            Include background graphics
          </label>
        </div>

        <button
          disabled={busy || !isDesktop}
          onClick={handleCapture}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-3 text-sm font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? 'Rendering webpage with Chromium...' : 'Capture Webpage to PDF'}
        </button>
      </div>

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
      {msg && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </p>
      )}
    </div>
  );
};

