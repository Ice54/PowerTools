import React, { useEffect, useRef, useState } from 'react';
import {
  Pen,
  Highlighter,
  Type,
  Square,
  Circle,
  ArrowRight,
  Undo2,
  Trash2,
  Download,
  Loader2,
  CheckCircle2,
  ImagePlus,
} from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { stampAnnotationOverlays } from '../lib/pdfEngine';
import {
  downloadBytes,
  loadPdfJsDoc,
  readFileAsUint8Array,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfUtils';

type DrawMode = 'pen' | 'highlight' | 'text' | 'rect' | 'circle' | 'arrow' | 'image';

interface OverlayAction {
  mode: DrawMode;
  color: string;
  size: number;
  points?: { x: number; y: number }[];
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
  text?: string;
  imgUrl?: string;
}

export const EditAnnotateTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [bgUrl, setBgUrl] = useState('');
  const [dims, setDims] = useState({ w: 800, h: 1000 });
  const [actionsByPage, setActionsByPage] = useState<Record<number, OverlayAction[]>>({});
  const [drawMode, setDrawMode] = useState<DrawMode>('pen');
  const [color, setColor] = useState('#e11d48');
  const [size, setSize] = useState(4);
  const [textInput, setTextInput] = useState('Note');
  const [stampImgUrl, setStampImgUrl] = useState<string>('');
  const [drawing, setDrawing] = useState<OverlayAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const loadPage = async (data: Uint8Array, pageNum: number) => {
    const doc = await loadPdfJsDoc(data);
    setPageCount(doc.numPages);
    const c = await renderPageToCanvas(doc, pageNum, 1.5);
    setDims({ w: c.width, h: c.height });
    setBgUrl(c.toDataURL('image/png'));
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
      setActionsByPage({});
      await loadPage(data, 1);
    } catch {
      setError('Could not load PDF for editing.');
    }
  };

  const renderActionsToCtx = async (
    ctx: CanvasRenderingContext2D,
    actions: OverlayAction[],
    w: number,
    h: number
  ) => {
    ctx.clearRect(0, 0, w, h);
    for (const a of actions) {
      ctx.save();
      ctx.strokeStyle = a.color;
      ctx.fillStyle = a.color;
      ctx.lineWidth = a.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (a.mode === 'highlight') {
        ctx.globalAlpha = 0.32;
        ctx.lineWidth = a.size * 5;
      }
      if ((a.mode === 'pen' || a.mode === 'highlight') && a.points?.length) {
        ctx.beginPath();
        ctx.moveTo(a.points[0].x * w, a.points[0].y * h);
        a.points.forEach((pt) => ctx.lineTo(pt.x * w, pt.y * h));
        ctx.stroke();
      } else if (a.mode === 'rect' && a.x !== undefined && a.x2 !== undefined) {
        ctx.strokeRect(a.x * w, a.y! * h, (a.x2 - a.x) * w, (a.y2! - a.y!) * h);
      } else if (a.mode === 'circle' && a.x !== undefined && a.x2 !== undefined) {
        const rx = Math.abs((a.x2 - a.x) * w) / 2;
        const ry = Math.abs((a.y2! - a.y!) * h) / 2;
        const cx = ((a.x + a.x2) / 2) * w;
        const cy = ((a.y! + a.y2!) / 2) * h;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (a.mode === 'arrow' && a.x !== undefined && a.x2 !== undefined) {
        const sx = a.x * w;
        const sy = a.y! * h;
        const ex = a.x2 * w;
        const ey = a.y2! * h;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        const ang = Math.atan2(ey - sy, ex - sx);
        const head = 12 + a.size * 1.5;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - head * Math.cos(ang - 0.5), ey - head * Math.sin(ang - 0.5));
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - head * Math.cos(ang + 0.5), ey - head * Math.sin(ang + 0.5));
        ctx.stroke();
      } else if (a.mode === 'text' && a.x !== undefined) {
        ctx.font = `bold ${a.size * 4 + 12}px sans-serif`;
        ctx.fillText(a.text || '', a.x * w, a.y! * h);
      } else if (a.mode === 'image' && a.imgUrl && a.x !== undefined) {
        const img = new Image();
        await new Promise<void>((res) => {
          img.onload = () => res();
          img.onerror = () => res();
          img.src = a.imgUrl!;
        });
        const iw = Math.min(w * 0.35, img.naturalWidth || 160);
        const ih = img.naturalWidth ? (img.naturalHeight / img.naturalWidth) * iw : 80;
        ctx.drawImage(img, a.x * w, a.y! * h, iw, ih);
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const list = [...(actionsByPage[currentPage] || []), ...(drawing ? [drawing] : [])];
    void renderActionsToCtx(ctx, list, dims.w, dims.h);
  }, [actionsByPage, drawing, currentPage, dims]);

  const getRel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getRel(e);
    if (drawMode === 'text') {
      const act: OverlayAction = { mode: 'text', color, size, x: pt.x, y: pt.y, text: textInput || 'Text' };
      setActionsByPage((p) => ({ ...p, [currentPage]: [...(p[currentPage] || []), act] }));
      return;
    }
    if (drawMode === 'image') {
      if (!stampImgUrl) {
        setError('Pick an image first using the Image button.');
        return;
      }
      const act: OverlayAction = { mode: 'image', color, size, x: pt.x, y: pt.y, imgUrl: stampImgUrl };
      setActionsByPage((p) => ({ ...p, [currentPage]: [...(p[currentPage] || []), act] }));
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (drawMode === 'pen' || drawMode === 'highlight') {
      setDrawing({ mode: drawMode, color, size, points: [pt] });
    } else {
      setDrawing({ mode: drawMode, color, size, x: pt.x, y: pt.y, x2: pt.x, y2: pt.y });
    }
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const pt = getRel(e);
    if (drawing.mode === 'pen' || drawing.mode === 'highlight') {
      setDrawing({ ...drawing, points: [...(drawing.points || []), pt] });
    } else {
      setDrawing({ ...drawing, x2: pt.x, y2: pt.y });
    }
  };

  const onUp = () => {
    if (!drawing) return;
    setActionsByPage((p) => ({ ...p, [currentPage]: [...(p[currentPage] || []), drawing] }));
    setDrawing(null);
  };

  const handleSave = async () => {
    if (!bytes || !file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const overlays: { pageIndex: number; pngBytes: Uint8Array }[] = [];
      const doc = await loadPdfJsDoc(bytes);
      for (const [pgStr, acts] of Object.entries(actionsByPage)) {
        if (!acts.length) continue;
        const pNum = Number(pgStr);
        const orig = await doc.getPage(pNum);
        const vp = orig.getViewport({ scale: 1.5 });
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.floor(vp.width));
        c.height = Math.max(1, Math.floor(vp.height));
        const ctx = c.getContext('2d')!;
        await renderActionsToCtx(ctx, acts, c.width, c.height);
        const blob = await new Promise<Blob>((res, rej) =>
          c.toBlob((b) => (b ? res(b) : rej(new Error('PNG export failed'))), 'image/png')
        );
        overlays.push({ pageIndex: pNum - 1, pngBytes: new Uint8Array(await blob.arrayBuffer()) });
      }
      await doc.destroy();

      const out = await stampAnnotationOverlays(bytes, overlays);
      const outName = `${stripExtension(file.name)}_edited.pdf`;
      downloadBytes(out, outName);
      const summary = `Saved edited PDF (${overlays.length} annotated page(s))`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Could not export edited PDF.');
    } finally {
      setBusy(false);
    }
  };

  const tools: { id: DrawMode; label: string; icon: React.ReactNode }[] = [
    { id: 'pen', label: 'Draw', icon: <Pen className="h-4 w-4" /> },
    { id: 'highlight', label: 'Highlight', icon: <Highlighter className="h-4 w-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="h-4 w-4" /> },
    { id: 'rect', label: 'Box', icon: <Square className="h-4 w-4" /> },
    { id: 'circle', label: 'Circle', icon: <Circle className="h-4 w-4" /> },
    { id: 'arrow', label: 'Arrow', icon: <ArrowRight className="h-4 w-4" /> },
    { id: 'image', label: 'Image', icon: <ImagePlus className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-4">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={handleFile}
        title={file ? `${file.name} (${pageCount} pages)` : 'Select a PDF to edit & annotate'}
        buttonLabel="Choose PDF"
      />

      {bgUrl && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-1.5">
              {tools.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setDrawMode(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    drawMode === t.id ? 'bg-violet-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.icon} <span className="hidden sm:inline">{t.label}</span>
                </button>
              ))}
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="ml-2 h-8 w-9 cursor-pointer rounded border" />
              <input type="range" min={1} max={12} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-20 accent-violet-600" title="Stroke / font size" />
              {drawMode === 'text' && (
                <input value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="Type text to stamp" className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
              )}
              {drawMode === 'image' && (
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setStampImgUrl(URL.createObjectURL(f));
                  }}
                  className="text-[11px] file:rounded file:border-0 file:bg-violet-100 file:px-2 file:py-1 file:text-violet-700"
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setActionsByPage((p) => ({
                    ...p,
                    [currentPage]: (p[currentPage] || []).slice(0, -1),
                  }))
                }
                className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Undo"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setActionsByPage((p) => ({ ...p, [currentPage]: [] }))}
                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                title="Clear page"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                disabled={busy}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Save PDF
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100 p-4 workspace-grid dark:border-slate-800 dark:bg-slate-900">
            <div className="relative inline-block max-w-full shadow-xl">
              <img src={bgUrl} alt="PDF Page" className="block max-h-[680px] w-auto select-none rounded" draggable={false} />
              <canvas
                ref={canvasRef}
                width={dims.w}
                height={dims.h}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
              />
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
                  className="rounded-lg border bg-white px-3 py-1.5 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700"
                >
                  Prev Page
                </button>
                <span>Page {currentPage} of {pageCount}</span>
                <button
                  disabled={currentPage >= pageCount}
                  onClick={async () => {
                    const p = currentPage + 1;
                    setCurrentPage(p);
                    await loadPage(bytes!, p);
                  }}
                  className="rounded-lg border bg-white px-3 py-1.5 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-700"
                >
                  Next Page
                </button>
              </div>
            )}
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
