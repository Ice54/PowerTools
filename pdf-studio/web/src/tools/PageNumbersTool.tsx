import React, { useState } from 'react';
import { Hash, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { addPageNumbers, PageNumberOptions } from '../lib/pdfEngine';
import { downloadAsZip, downloadBytes, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

const SLOTS: PageNumberOptions['position'][] = [
  'top-left', 'top-center', 'top-right',
  'bottom-left', 'bottom-center', 'bottom-right',
];

export const PageNumbersTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [opts, setOpts] = useState<PageNumberOptions>({
    position: 'bottom-center',
    facingPages: false,
    skipCover: false,
    startNumber: 1,
    margin: 'recommended',
    format: 'n-of-total',
    fontSize: 10,
    color: '#334155',
    batesPrefix: 'DOC-',
    batesSuffix: '',
    batesDigits: 6,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleApply = async () => {
    if (!files.length) return;
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const outputs = await Promise.all(
        files.map(async (f) => ({
          name: `${stripExtension(f.name)}_numbered.pdf`,
          data: await addPageNumbers(await readFileAsUint8Array(f), opts),
        }))
      );
      if (outputs.length === 1) downloadBytes(outputs[0].data, outputs[0].name);
      else await downloadAsZip(outputs, 'numbered_pdfs.zip');
      const summary = `Added page numbers to ${outputs.length} PDF(s)`;
      setMsg(summary);
      onDone(files[0].name, summary);
    } catch (e) {
      setError((e as Error).message || 'Failed to add page numbers.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        multiple
        compact={files.length > 0}
        onFiles={setFiles}
        title={files.length ? `${files.length} PDF file(s) selected` : 'Select PDF(s) to number'}
        buttonLabel="Choose PDF(s)"
      />

      {files.length > 0 && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <span className="mb-2 block text-xs font-semibold text-slate-500">Position Slot</span>
            <div className="grid max-w-xs grid-cols-3 gap-2">
              {SLOTS.map((slot) => (
                <button
                  key={slot}
                  onClick={() => setOpts({ ...opts, position: slot })}
                  className={`rounded-lg border px-2 py-2.5 text-[11px] font-semibold capitalize ${
                    opts.position === slot
                      ? 'border-purple-600 bg-purple-600 text-white'
                      : 'border-slate-200 hover:border-purple-300 dark:border-slate-700'
                  }`}
                >
                  {slot.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Format</span>
              <select value={opts.format} onChange={(e) => setOpts({ ...opts, format: e.target.value as PageNumberOptions['format'] })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="number">1, 2, 3</option>
                <option value="page-n">Page 1</option>
                <option value="n-of-total">1 / N</option>
                <option value="page-n-of-total">Page 1 of N</option>
                <option value="bates">Bates (e.g. DOC-000001)</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Margin</span>
              <select value={opts.margin} onChange={(e) => setOpts({ ...opts, margin: e.target.value as PageNumberOptions['margin'] })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="small">Small</option>
                <option value="recommended">Recommended</option>
                <option value="big">Big</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Start Number</span>
              <input type="number" min={1} value={opts.startNumber} onChange={(e) => setOpts({ ...opts, startNumber: Math.max(1, Number(e.target.value)) })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-500">Font Size ({opts.fontSize}pt)</span>
              <input type="number" min={6} max={32} value={opts.fontSize} onChange={(e) => setOpts({ ...opts, fontSize: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            </label>
          </div>

          {opts.format === 'bates' && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-purple-200 bg-purple-50/50 p-4 sm:grid-cols-3 dark:border-purple-900 dark:bg-purple-950/30">
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Bates Prefix</span>
                <input
                  value={opts.batesPrefix || ''}
                  onChange={(e) => setOpts({ ...opts, batesPrefix: e.target.value })}
                  placeholder="DOC-"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Zero-Pad Digits</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={opts.batesDigits ?? 6}
                  onChange={(e) => setOpts({ ...opts, batesDigits: Math.max(1, Number(e.target.value)) })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Bates Suffix</span>
                <input
                  value={opts.batesSuffix || ''}
                  onChange={(e) => setOpts({ ...opts, batesSuffix: e.target.value })}
                  placeholder="-EX"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap gap-6 text-xs font-medium">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={opts.skipCover} onChange={(e) => setOpts({ ...opts, skipCover: e.target.checked })} className="accent-purple-600" />
              Skip first page (cover page)
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={opts.facingPages} onChange={(e) => setOpts({ ...opts, facingPages: e.target.checked })} className="accent-purple-600" />
              Facing pages (mirror left/right)
            </label>
            <label className="inline-flex items-center gap-2">
              Color <input type="color" value={opts.color} onChange={(e) => setOpts({ ...opts, color: e.target.value })} className="h-7 w-10 cursor-pointer rounded border" />
            </label>
          </div>

          <button
            disabled={busy}
            onClick={handleApply}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 px-6 py-3 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Hash className="h-4 w-4" />}
            Insert Page Numbers & Download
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

