import React, { useState } from 'react';
import {
  RotateCw,
  RotateCcw,
  Trash2,
  Copy,
  FilePlus,
  ArrowLeft,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { buildOrganizedPdf, rotatePdf } from '../lib/pdfEngine';
import {
  downloadAsZip,
  downloadBytes,
  loadPdfJsDoc,
  readFileAsUint8Array,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfUtils';

export type GridMode = 'organize' | 'remove-pages' | 'extract-pages' | 'rotate';

interface PageThumb {
  id: string;
  sourceIndex: number; // -1 for blank
  pageIndex: number; // 0-based
  sourceName: string;
  thumbUrl: string;
  rotation: number;
  selected: boolean;
  isPortrait: boolean;
}

export const PageGridTool: React.FC<{
  mode: GridMode;
  onDone: (fileName: string, summary: string) => void;
}> = ({ mode, onDone }) => {
  const [sources, setSources] = useState<Uint8Array[]>([]);
  const [firstName, setFirstName] = useState('document.pdf');
  const [pages, setPages] = useState<PageThumb[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [extractZip, setExtractZip] = useState(false);
  const [rotateTarget, setRotateTarget] = useState<'all' | 'portrait' | 'landscape'>('all');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const addFiles = async (files: File[]) => {
    setLoading(true);
    setError('');
    setMsg('');
    try {
      const nextSources = mode === 'organize' ? [...sources] : [];
      const nextThumbs: PageThumb[] = mode === 'organize' ? [...pages] : [];

      for (const f of files) {
        const bytes = await readFileAsUint8Array(f);
        const srcIdx = nextSources.length;
        nextSources.push(bytes);
        if (srcIdx === 0) setFirstName(f.name);

        const pdfDoc = await loadPdfJsDoc(bytes);
        for (let p = 1; p <= pdfDoc.numPages; p++) {
          const origPage = await pdfDoc.getPage(p);
          const vp = origPage.getViewport({ scale: 1 });
          const canvas = await renderPageToCanvas(pdfDoc, p, 0.35);
          nextThumbs.push({
            id: `${srcIdx}-${p}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sourceIndex: srcIdx,
            pageIndex: p - 1,
            sourceName: f.name,
            thumbUrl: canvas.toDataURL('image/jpeg', 0.72),
            rotation: 0,
            selected: mode === 'extract-pages',
            isPortrait: vp.height >= vp.width,
          });
        }
        await pdfDoc.destroy();
      }
      setSources(nextSources);
      setPages(nextThumbs);
    } catch {
      setError('Could not load PDF thumbnails. Check that the file is valid and unencrypted.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p)));
  };

  const selectPattern = (kind: 'all' | 'none' | 'odd' | 'even') => {
    setPages((prev) =>
      prev.map((p, idx) => ({
        ...p,
        selected:
          kind === 'all'
            ? true
            : kind === 'none'
            ? false
            : kind === 'odd'
            ? idx % 2 === 0
            : idx % 2 === 1,
      }))
    );
  };

  const rotateOne = (id: string, delta: number) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p))
    );
  };

  const rotateFiltered = (delta: number) => {
    setPages((prev) =>
      prev.map((p) => {
        const match =
          rotateTarget === 'all' ||
          (rotateTarget === 'portrait' && p.isPortrait) ||
          (rotateTarget === 'landscape' && !p.isPortrait);
        return match ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p;
      })
    );
  };

  const move = (idx: number, dir: -1 | 1) => {
    setPages((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const duplicate = (idx: number) => {
    setPages((prev) => {
      const copy = { ...prev[idx], id: `dup-${Date.now()}-${Math.random().toString(36).slice(2)}` };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const insertBlank = () => {
    setPages((prev) => [
      ...prev,
      {
        id: `blank-${Date.now()}`,
        sourceIndex: -1,
        pageIndex: 0,
        sourceName: 'Blank Page',
        thumbUrl: '',
        rotation: 0,
        selected: false,
        isPortrait: true,
      },
    ]);
  };

  const handleExport = async () => {
    if (!sources.length || !pages.length) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const base = stripExtension(firstName);
      if (mode === 'remove-pages') {
        const keep = pages.filter((p) => !p.selected);
        if (!keep.length) throw new Error('You cannot remove every page in the document.');
        const out = await buildOrganizedPdf(sources, keep);
        downloadBytes(out, `${base}_removed.pdf`);
        const summary = `Removed ${pages.length - keep.length} page(s), kept ${keep.length}`;
        setMsg(summary);
        onDone(firstName, summary);
      } else if (mode === 'extract-pages') {
        const chosen = pages.filter((p) => p.selected);
        if (!chosen.length) throw new Error('Select at least one page to extract.');
        if (extractZip && chosen.length > 1) {
          const files = await Promise.all(
            chosen.map(async (pg, i) => ({
              name: `${base}_page-${pg.pageIndex + 1}.pdf`,
              data: await buildOrganizedPdf(sources, [chosen[i]]),
            }))
          );
          await downloadAsZip(files, `${base}_extracted.zip`);
        } else {
          const out = await buildOrganizedPdf(sources, chosen);
          downloadBytes(out, `${base}_extracted.pdf`);
        }
        const summary = `Extracted ${chosen.length} page(s)`;
        setMsg(summary);
        onDone(firstName, summary);
      } else if (mode === 'rotate') {
        const out = await buildOrganizedPdf(sources, pages);
        downloadBytes(out, `${base}_rotated.pdf`);
        const summary = `Saved rotated PDF (${pages.length} pages)`;
        setMsg(summary);
        onDone(firstName, summary);
        void rotatePdf;
      } else {
        const out = await buildOrganizedPdf(sources, pages);
        downloadBytes(out, `${base}_organized.pdf`);
        const summary = `Organized ${pages.length} page(s)`;
        setMsg(summary);
        onDone(firstName, summary);
      }
    } catch (e) {
      setError((e as Error).message || 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  const actionLabel =
    mode === 'remove-pages'
      ? `Delete Selected (${pages.filter((p) => p.selected).length}) & Download`
      : mode === 'extract-pages'
      ? `Extract Selected (${pages.filter((p) => p.selected).length}) & Download`
      : mode === 'rotate'
      ? 'Apply Rotations & Download'
      : 'Save Organized PDF';

  return (
    <div className="space-y-6">
      <FileDropzone
        multiple={mode === 'organize'}
        onFiles={addFiles}
        compact={pages.length > 0}
        title={
          pages.length
            ? mode === 'organize'
              ? 'Add more PDFs to mix pages together'
              : `${firstName} — ${pages.length} pages loaded`
            : 'Select a PDF to inspect pages'
        }
        buttonLabel={pages.length && mode === 'organize' ? 'Add PDFs' : pages.length ? 'Replace PDF' : 'Choose PDF'}
      />

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-white py-10 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-rose-500" />
          Rendering page previews locally...
        </div>
      )}

      {pages.length > 0 && !loading && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              {(mode === 'remove-pages' || mode === 'extract-pages') && (
                <>
                  <button onClick={() => selectPattern('all')} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-rose-400 dark:border-slate-700">All</button>
                  <button onClick={() => selectPattern('none')} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-rose-400 dark:border-slate-700">None</button>
                  <button onClick={() => selectPattern('odd')} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-rose-400 dark:border-slate-700">Odd</button>
                  <button onClick={() => selectPattern('even')} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:border-rose-400 dark:border-slate-700">Even</button>
                  {mode === 'extract-pages' && (
                    <label className="ml-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium">
                      <input type="checkbox" checked={extractZip} onChange={(e) => setExtractZip(e.target.checked)} className="accent-rose-600" />
                      Separate files (ZIP)
                    </label>
                  )}
                </>
              )}

              {mode === 'rotate' && (
                <>
                  <select
                    value={rotateTarget}
                    onChange={(e) => setRotateTarget(e.target.value as 'all' | 'portrait' | 'landscape')}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="all">All Pages</option>
                    <option value="portrait">Portrait Only</option>
                    <option value="landscape">Landscape Only</option>
                  </select>
                  <button onClick={() => rotateFiltered(-90)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-rose-400 dark:border-slate-700">
                    <RotateCcw className="h-3.5 w-3.5" /> Left 90°
                  </button>
                  <button onClick={() => rotateFiltered(90)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-rose-400 dark:border-slate-700">
                    <RotateCw className="h-3.5 w-3.5" /> Right 90°
                  </button>
                </>
              )}

              {mode === 'organize' && (
                <button
                  onClick={insertBlank}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-rose-400 dark:border-slate-700"
                >
                  <FilePlus className="h-3.5 w-3.5" /> Insert Blank Page
                </button>
              )}
            </div>

            <button
              disabled={busy}
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {actionLabel}
            </button>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {pages.map((pg, idx) => {
              const isHighlighted =
                (mode === 'remove-pages' || mode === 'extract-pages') && pg.selected;
              return (
                <div
                  key={pg.id}
                  onClick={() => (mode === 'remove-pages' || mode === 'extract-pages') && toggleSelect(pg.id)}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border-2 bg-white p-2.5 shadow-sm transition dark:bg-slate-900 ${
                    mode === 'remove-pages' || mode === 'extract-pages' ? 'cursor-pointer' : ''
                  } ${
                    isHighlighted
                      ? mode === 'remove-pages'
                        ? 'border-rose-500 ring-2 ring-rose-500/20'
                        : 'border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                  }`}
                >
                  <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                    {pg.sourceIndex === -1 ? (
                      <span className="text-xs font-medium text-slate-400">Blank Page</span>
                    ) : (
                      <img
                        src={pg.thumbUrl}
                        alt={`Page ${idx + 1}`}
                        style={{ transform: `rotate(${pg.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform duration-200"
                      />
                    )}
                    {isHighlighted && mode === 'remove-pages' && (
                      <div className="absolute inset-0 flex items-center justify-center bg-rose-600/35 text-xs font-black uppercase tracking-wider text-white">
                        Remove
                      </div>
                    )}
                    {isHighlighted && mode === 'extract-pages' && (
                      <div className="absolute right-1.5 top-1.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        Keep
                      </div>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span>#{idx + 1}</span>
                    {pg.rotation !== 0 && <span className="text-rose-500">{pg.rotation}°</span>}
                  </div>

                  {(mode === 'organize' || mode === 'rotate') && (
                    <div className="mt-2 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                      <button onClick={() => rotateOne(pg.id, -90)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" title="Rotate Left">
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => rotateOne(pg.id, 90)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" title="Rotate Right">
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      {mode === 'organize' && (
                        <>
                          <button onClick={() => move(idx, -1)} disabled={idx === 0} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800" title="Move Left">
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => move(idx, 1)} disabled={idx === pages.length - 1} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800" title="Move Right">
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => duplicate(idx)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" title="Duplicate">
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => setPages((p) => p.filter((x) => x.id !== pg.id))} className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40" title="Delete">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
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
