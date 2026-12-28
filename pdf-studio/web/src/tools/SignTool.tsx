import React, { useRef, useState } from 'react';
import { PenTool, Trash2, Download, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { stampAnnotationOverlays } from '../lib/pdfEngine';
import {
  downloadBytes,
  loadPdfJsDoc,
  readFileAsUint8Array,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfUtils';

const SIG_KEY = 'powertools_pdf_studio_saved_sig';

export const SignTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [previewUrl, setPreviewUrl] = useState('');
  const [sigMode, setSigMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [sigColor, setSigColor] = useState('#0f172a');
  const [typedName, setTypedName] = useState('John Doe');
  const [sigDataUrl, setSigDataUrl] = useState<string>(() => localStorage.getItem(SIG_KEY) || '');
  const [placed, setPlaced] = useState<{ page: number; xFrac: number; yFrac: number; scale: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const padRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const loadPage = async (data: Uint8Array, pageNum: number) => {
    const doc = await loadPdfJsDoc(data);
    setPageCount(doc.numPages);
    const c = await renderPageToCanvas(doc, pageNum, 1.3);
    setPreviewUrl(c.toDataURL('image/png'));
    await doc.destroy();
  };

  const handleFile = async (list: File[]) => {
    const f = list[0];
    setError('');
    setMsg('');
    try {
      const data = await readFileAsUint8Array(f);
      setFile(f);
      setBytes(data);
      setCurrentPage(1);
      await loadPage(data, 1);
    } catch {
      setError('Could not read PDF file.');
    }
  };

  const saveSig = (url: string) => {
    setSigDataUrl(url);
    try {
      localStorage.setItem(SIG_KEY, url);
    } catch {
      // ignore quota
    }
  };

  const padDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current!;
    const r = c.getBoundingClientRect();
    const ctx = c.getContext('2d')!;
    drawingRef.current = true;
    ctx.strokeStyle = sigColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
  };

  const padMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const c = padRef.current!;
    const r = c.getBoundingClientRect();
    const ctx = c.getContext('2d')!;
    ctx.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
    ctx.stroke();
  };

  const padUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    saveSig(padRef.current!.toDataURL('image/png'));
  };

  const generateTypedSig = () => {
    const c = document.createElement('canvas');
    c.width = 500;
    c.height = 140;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = sigColor;
    ctx.font = 'italic 62px "Brush Script MT", "Segoe Script", Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedName || 'Signature', 20, 74);
    saveSig(c.toDataURL('image/png'));
  };

  const handleApply = async () => {
    if (!bytes || !file || !sigDataUrl || !placed) {
      return setError('Create a signature and click anywhere on the PDF page to place it.');
    }
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const doc = await loadPdfJsDoc(bytes);
      const orig = await doc.getPage(placed.page);
      const vp = orig.getViewport({ scale: 1.5 });
      await doc.destroy();

      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.floor(vp.width));
      c.height = Math.max(1, Math.floor(vp.height));
      const ctx = c.getContext('2d')!;
      const img = new Image();
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.src = sigDataUrl;
      });
      const w = c.width * placed.scale;
      const h = (img.naturalHeight / img.naturalWidth) * w;
      ctx.drawImage(img, placed.xFrac * c.width - w / 2, placed.yFrac * c.height - h / 2, w, h);

      const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
      const out = await stampAnnotationOverlays(bytes, [
        { pageIndex: placed.page - 1, pngBytes: new Uint8Array(await blob.arrayBuffer()) },
      ]);
      const outName = `${stripExtension(file.name)}_signed.pdf`;
      downloadBytes(out, outName);
      const summary = `Signed page ${placed.page} (${outName})`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Signing failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={handleFile}
        title={file ? `${file.name} (${pageCount} pages)` : 'Select a PDF to sign'}
        buttonLabel="Choose PDF"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">1. Create Signature</h3>
          <div className="flex gap-1.5">
            {(['draw', 'type', 'upload'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setSigMode(m)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold capitalize ${
                  sigMode === m ? 'bg-purple-600 text-white' : 'border border-slate-200 dark:border-slate-700'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between text-xs font-medium">
            <span>Ink color</span>
            <input type="color" value={sigColor} onChange={(e) => setSigColor(e.target.value)} className="h-7 w-10 cursor-pointer rounded border" />
          </label>

          {sigMode === 'draw' && (
            <div className="space-y-2">
              <canvas
                ref={padRef}
                width={420}
                height={150}
                onPointerDown={padDown}
                onPointerMove={padMove}
                onPointerUp={padUp}
                onPointerLeave={padUp}
                className="w-full cursor-crosshair touch-none rounded-xl border border-slate-300 bg-white"
              />
              <button
                onClick={() => {
                  const c = padRef.current!;
                  c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
                  saveSig('');
                }}
                className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline"
              >
                <Trash2 className="h-3 w-3" /> Clear pad
              </button>
            </div>
          )}

          {sigMode === 'type' && (
            <div className="space-y-2">
              <input value={typedName} onChange={(e) => setTypedName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              <button onClick={generateTypedSig} className="w-full rounded-xl bg-purple-600 py-2 text-xs font-bold text-white hover:bg-purple-700">
                Use Typed Signature
              </button>
            </div>
          )}

          {sigMode === 'upload' && (
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => saveSig(String(r.result || ''));
                r.readAsDataURL(f);
              }}
              className="block w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-purple-100 file:px-3 file:py-2 file:font-semibold file:text-purple-700"
            />
          )}

          {sigDataUrl && (
            <div className="rounded-xl border border-dashed border-purple-300 bg-white p-2 text-center">
              <img src={sigDataUrl} alt="Your signature" className="mx-auto max-h-20" />
              <span className="text-[10px] text-slate-400">Saved locally in browser</span>
            </div>
          )}

          {placed && (
            <label className="block text-xs">
              <span className="mb-1 block font-medium text-slate-500">Signature Size ({Math.round(placed.scale * 100)}%)</span>
              <input type="range" min={0.12} max={0.55} step={0.02} value={placed.scale} onChange={(e) => setPlaced({ ...placed, scale: Number(e.target.value) })} className="w-full accent-purple-600" />
            </label>
          )}

          <button
            disabled={busy || !file || !sigDataUrl || !placed}
            onClick={handleApply}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenTool className="h-4 w-4" />}
            Download Signed PDF
          </button>
        </div>

        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100 p-4 workspace-grid lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          {previewUrl ? (
            <>
              <p className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                2. Click anywhere on the page to stamp your signature
              </p>
              <div
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setPlaced({
                    page: currentPage,
                    xFrac: (e.clientX - r.left) / r.width,
                    yFrac: (e.clientY - r.top) / r.height,
                    scale: placed?.scale || 0.25,
                  });
                }}
                className="relative inline-block cursor-crosshair overflow-hidden rounded-lg shadow-lg"
              >
                <img src={previewUrl} alt="Page" className="block max-h-[620px] w-auto select-none" draggable={false} />
                {placed && placed.page === currentPage && sigDataUrl && (
                  <img
                    src={sigDataUrl}
                    alt="Placed signature"
                    style={{
                      left: `${placed.xFrac * 100}%`,
                      top: `${placed.yFrac * 100}%`,
                      width: `${placed.scale * 100}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="pointer-events-none absolute border border-dashed border-purple-500 bg-white/40"
                  />
                )}
              </div>
              {pageCount > 1 && (
                <div className="mt-4 flex items-center gap-3 text-xs font-semibold">
                  <button
                    disabled={currentPage <= 1}
                    onClick={async () => {
                      const p = currentPage - 1;
                      setCurrentPage(p);
                      await loadPage(bytes!, p);
                    }}
                    className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700"
                  >
                    Prev
                  </button>
                  <span>Page {currentPage} / {pageCount}</span>
                  <button
                    disabled={currentPage >= pageCount}
                    onClick={async () => {
                      const p = currentPage + 1;
                      setCurrentPage(p);
                      await loadPage(bytes!, p);
                    }}
                    className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              <Download className="mr-2 h-4 w-4" /> Upload a PDF above to preview & place signature
            </div>
          )}
        </div>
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
