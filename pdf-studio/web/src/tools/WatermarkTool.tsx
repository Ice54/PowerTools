import React, { useState } from 'react';
import { Stamp, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { watermarkPdf, WatermarkPosition } from '../lib/pdfEngine';
import {
  downloadAsZip,
  downloadBytes,
  getPdfPageCount,
  readFileAsUint8Array,
  stripExtension,
} from '../lib/pdfUtils';

const POSITIONS: WatermarkPosition[] = [
  'top-left', 'top-center', 'top-right',
  'mid-left', 'center', 'mid-right',
  'bottom-left', 'bottom-center', 'bottom-right',
];

export const WatermarkTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [maxPages, setMaxPages] = useState(1);
  const [kind, setKind] = useState<'text' | 'image'>('text');
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(48);
  const [color, setColor] = useState('#dc2626');
  const [opacity, setOpacity] = useState(0.28);
  const [rotation, setRotation] = useState(45);
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [layer, setLayer] = useState<'over' | 'under'>('over');
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imageScale, setImageScale] = useState(0.35);
  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleFiles = async (list: File[]) => {
    setFiles(list);
    setMsg('');
    setError('');
    try {
      const cnt = await getPdfPageCount(await readFileAsUint8Array(list[0]));
      setMaxPages(cnt);
      setFromPage(1);
      setToPage(cnt);
    } catch {
      setError('Could not read PDF page count.');
    }
  };

  const apply = async () => {
    if (!files.length) return;
    if (kind === 'image' && !imgFile) return setError('Upload a watermark image first.');
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const imgBytes = imgFile ? await readFileAsUint8Array(imgFile) : undefined;
      const outputs: { name: string; data: Uint8Array }[] = [];
      for (const f of files) {
        const data = await readFileAsUint8Array(f);
        const out = await watermarkPdf(data, {
          kind,
          text,
          fontSize,
          color,
          opacity,
          rotation,
          position,
          layer,
          imageBytes: imgBytes,
          imageMime: imgFile?.type,
          imageScale,
          fromPage,
          toPage: files.length > 1 ? 99999 : toPage,
        });
        outputs.push({ name: `${stripExtension(f.name)}_watermarked.pdf`, data: out });
      }
      if (outputs.length === 1) downloadBytes(outputs[0].data, outputs[0].name);
      else await downloadAsZip(outputs, 'watermarked_pdfs.zip');
      const summary = `Watermarked ${outputs.length} PDF(s)`;
      setMsg(summary);
      onDone(files[0].name, summary);
    } catch (e) {
      setError((e as Error).message || 'Watermark failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        multiple
        compact={files.length > 0}
        onFiles={handleFiles}
        title={files.length ? `${files.length} PDF file(s) selected` : 'Select PDF(s) to watermark'}
        buttonLabel="Choose PDF(s)"
      />

      {files.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex gap-2">
              {(['text', 'image'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold capitalize ${
                    kind === k ? 'bg-fuchsia-600 text-white' : 'border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {k} Watermark
                </button>
              ))}
            </div>

            {kind === 'text' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs sm:col-span-2">
                  <span className="mb-1 block font-semibold text-slate-500">Watermark Text</span>
                  <input value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-slate-500">Font Size ({fontSize}pt)</span>
                  <input type="range" min="14" max="120" value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full accent-fuchsia-600" />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-slate-500">Color</span>
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-slate-200" />
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => setImgFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-fuchsia-100 file:px-3 file:py-2 file:font-semibold file:text-fuchsia-700"
                />
                <label className="block text-xs">
                  <span className="mb-1 block font-semibold text-slate-500">Width Scale ({Math.round(imageScale * 100)}%)</span>
                  <input type="range" min="0.1" max="0.85" step="0.05" value={imageScale} onChange={(e) => setImageScale(Number(e.target.value))} className="w-full accent-fuchsia-600" />
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Opacity ({Math.round(opacity * 100)}%)</span>
                <input type="range" min="0.05" max="1" step="0.05" value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full accent-fuchsia-600" />
              </label>
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Rotation ({rotation}°)</span>
                <input type="range" min="-90" max="90" step="5" value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-full accent-fuchsia-600" />
              </label>
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-500">Layer Order</span>
                <select value={layer} onChange={(e) => setLayer(e.target.value as 'over' | 'under')} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <option value="over">Over page content</option>
                  <option value="under">Behind page content</option>
                </select>
              </label>
              {files.length === 1 && (
                <div className="flex gap-2 text-xs">
                  <label className="flex-1">
                    <span className="mb-1 block font-semibold text-slate-500">From</span>
                    <input type="number" min={1} max={maxPages} value={fromPage} onChange={(e) => setFromPage(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800" />
                  </label>
                  <label className="flex-1">
                    <span className="mb-1 block font-semibold text-slate-500">To</span>
                    <input type="number" min={1} max={maxPages} value={toPage} onChange={(e) => setToPage(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800" />
                  </label>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={apply}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stamp className="h-4 w-4" />}
              Apply Watermark & Download
            </button>
          </div>

          {/* 9-grid position + live preview */}
          <div className="space-y-4 rounded-lg border border-line bg-panel p-5">
            <h3 className="text-xs font-semibold text-ink-secondary">Placement</h3>
            <div className="grid grid-cols-3 gap-2">
              {POSITIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-label={`Position ${p}`}
                  onClick={() => setPosition(p)}
                  className={`aspect-square rounded-md border text-[10px] font-medium transition-colors ${
                    position === p
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-line bg-chrome text-ink-muted hover:border-line-strong'
                  }`}
                >
                  ●
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPosition('mosaic')}
              className={`w-full rounded-md border py-2 text-xs font-medium transition-colors ${
                position === 'mosaic' ? 'border-accent bg-accent text-on-accent' : 'border-line bg-chrome text-ink-secondary hover:text-ink'
              }`}
            >
              Tiled Mosaic
            </button>
            <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-center shadow-inner">
              <div
                style={{
                  color,
                  opacity,
                  transform: `rotate(${-rotation}deg)`,
                  fontSize: Math.min(26, fontSize * 0.45),
                }}
                className="select-none font-black tracking-wide"
              >
                {kind === 'text' ? text || 'WATERMARK' : imgFile?.name || 'IMAGE'}
              </div>
            </div>
          </div>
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
