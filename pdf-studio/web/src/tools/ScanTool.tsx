import React, { useRef, useState } from 'react';
import { Camera, StopCircle, Trash2, Download, Loader2, CheckCircle2, Sparkles } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { dataUrlsToScanPdf } from '../lib/converters';
import { downloadBytes } from '../lib/pdfUtils';

type ScanFilter = 'color' | 'enhanced' | 'bw';

async function applyFilter(dataUrl: string, filter: ScanFilter): Promise<string> {
  if (filter === 'color') return dataUrl;
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej();
    img.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const im = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (filter === 'bw') {
      const v = lum > 152 ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v;
    } else {
      // Enhanced document contrast
      const v = Math.max(0, Math.min(255, (lum - 128) * 1.45 + 140));
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  }
  ctx.putImageData(im, 0, 0);
  return canvas.toDataURL('image/png');
}

export const ScanTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [filter, setFilter] = useState<ScanFilter>('enhanced');
  const [rawScans, setRawScans] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const startCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch {
      setError('Camera access denied or unavailable. You can still upload photos below.');
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  const snap = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const c = document.createElement('canvas');
    c.width = v.videoWidth || 1280;
    c.height = v.videoHeight || 720;
    c.getContext('2d')!.drawImage(v, 0, 0);
    setRawScans((p) => [...p, c.toDataURL('image/png')]);
  };

  const handlePhotos = (files: File[]) => {
    files.forEach((f) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setRawScans((p) => [...p, reader.result as string]);
      };
      reader.readAsDataURL(f);
    });
  };

  const handleExport = async () => {
    if (!rawScans.length) return;
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const processed = await Promise.all(rawScans.map((u) => applyFilter(u, filter)));
      const bytes = await dataUrlsToScanPdf(processed, pageSize);
      downloadBytes(bytes, 'scanned_document.pdf');
      const summary = `Scanned ${processed.length} page(s) (${filter} mode)`;
      setMsg(summary);
      onDone('scanned_document.pdf', summary);
    } catch (e) {
      setError((e as Error).message || 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <video ref={videoRef} playsInline muted className={`w-full rounded-xl bg-slate-950 ${cameraOn ? 'aspect-video object-cover' : 'hidden'}`} />
          {!cameraOn ? (
            <button
              onClick={startCamera}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-orange-600"
            >
              <Camera className="h-4 w-4" /> Open Camera Scanner
            </button>
          ) : (
            <div className="flex gap-2">
              <button onClick={snap} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white">
                <Camera className="h-4 w-4" /> Capture Page
              </button>
              <button onClick={stopCamera} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">
                <StopCircle className="h-4 w-4" /> Stop
              </button>
            </div>
          )}
          <p className="text-xs text-slate-500">Uses your webcam/mobile camera locally.</p>
        </div>

        <FileDropzone
          accept="image/*"
          multiple
          compact
          onFiles={handlePhotos}
          title="Or upload document photos"
          subtitle="JPG, PNG, or WebP images."
          buttonLabel="Select Photos"
        />
      </div>

      {rawScans.length > 0 && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                <Sparkles className="h-3.5 w-3.5" /> Filter:
              </span>
              {(['color', 'enhanced', 'bw'] as ScanFilter[]).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    filter === f ? 'bg-orange-500 text-white' : 'border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {f === 'color' ? 'Original Color' : f === 'enhanced' ? 'Enhanced Gray' : 'Crisp B&W'}
                </button>
              ))}
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter' | 'fit')}
                className="ml-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
                <option value="fit">Fit Image</option>
              </select>
            </div>
            <button
              disabled={busy}
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Export {rawScans.length} Scan(s) to PDF
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {rawScans.map((src, idx) => (
              <div key={idx} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-1.5 dark:border-slate-700 dark:bg-slate-800">
                <img
                  src={src}
                  alt={`Scan ${idx + 1}`}
                  className={`aspect-[3/4] w-full rounded-lg object-cover ${
                    filter === 'enhanced' ? 'grayscale contrast-125' : filter === 'bw' ? 'grayscale contrast-200' : ''
                  }`}
                />
                <button
                  onClick={() => setRawScans((p) => p.filter((_, i) => i !== idx))}
                  className="absolute right-2.5 top-2.5 rounded-full bg-slate-900/80 p-1 text-white hover:bg-rose-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <div className="mt-1 text-center text-[11px] font-semibold">Page {idx + 1}</div>
              </div>
            ))}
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
