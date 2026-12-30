import React, { useEffect, useState } from 'react';
import { ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Search, Printer } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { extractStructuredLines } from '../lib/converters';
import { loadPdfJsDoc, readFileAsUint8Array, renderPageToCanvas } from '../lib/pdfUtils';

export const ReaderTool: React.FC<{ initialFile?: { name: string; data: Uint8Array } | null }> = ({ initialFile }) => {
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState('');
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.3);
  const [imgUrl, setImgUrl] = useState('');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<number[]>([]);
  const [pageTexts, setPageTexts] = useState<string[]>([]);
  const [error, setError] = useState('');

  const renderPage = async (data: Uint8Array, p: number, s: number) => {
    const doc = await loadPdfJsDoc(data);
    setPageCount(doc.numPages);
    const canvas = await renderPageToCanvas(doc, p, s);
    setImgUrl(canvas.toDataURL('image/png'));
    await doc.destroy();
  };

  const loadRawBytes = async (name: string, data: Uint8Array) => {
    setError('');
    try {
      setFileName(name);
      setBytes(data);
      setPageNum(1);
      await renderPage(data, 1, scale);
      const lines = await extractStructuredLines(data);
      setPageTexts(lines.map((l) => l.plainText));
    } catch {
      setError('Could not open this PDF.');
    }
  };

  useEffect(() => {
    if (initialFile?.data) {
      void loadRawBytes(initialFile.name, initialFile.data);
    }
  }, [initialFile]);

  const handleFile = async (list: File[]) => {
    const f = list[0];
    setFile(f);
    const data = await readFileAsUint8Array(f);
    await loadRawBytes(f.name, data);
  };

  const handleSearch = (q: string) => {
    setQuery(q);
    if (!q.trim()) {
      setHits([]);
      return;
    }
    const lower = q.toLowerCase();
    const matched: number[] = [];
    pageTexts.forEach((txt, idx) => {
      if (txt.toLowerCase().includes(lower)) matched.push(idx + 1);
    });
    setHits(matched);
  };

  const printFile = () => {
    if (!bytes) return;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: 'application/pdf' }));
    const win = window.open(url, '_blank');
    win?.addEventListener('load', () => win.print());
  };

  return (
    <div className="space-y-4">
      <FileDropzone
        compact={Boolean(file || fileName)}
        onFiles={handleFile}
        title={fileName || file ? `${fileName || file?.name} (${pageCount} pages)` : 'Open any PDF to read offline'}
        buttonLabel="Open PDF"
      />

      {imgUrl && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <button
                disabled={pageNum <= 1}
                onClick={async () => { const p = pageNum - 1; setPageNum(p); await renderPage(bytes!, p, scale); }}
                className="rounded-lg border p-1.5 disabled:opacity-40 dark:border-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={1}
                max={pageCount}
                value={pageNum}
                onChange={async (e) => {
                  const p = Math.max(1, Math.min(pageCount, Number(e.target.value) || 1));
                  setPageNum(p);
                  await renderPage(bytes!, p, scale);
                }}
                className="w-14 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-center dark:border-slate-700 dark:bg-slate-800"
              />
              <span>/ {pageCount}</span>
              <button
                disabled={pageNum >= pageCount}
                onClick={async () => { const p = pageNum + 1; setPageNum(p); await renderPage(bytes!, p, scale); }}
                className="rounded-lg border p-1.5 disabled:opacity-40 dark:border-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex items-center gap-2">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={query}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search text..."
                className="w-44 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              {hits.length > 0 && (
                <div className="flex gap-1 overflow-auto max-w-40">
                  {hits.slice(0, 6).map((h) => (
                    <button
                      key={h}
                      onClick={async () => { setPageNum(h); await renderPage(bytes!, h, scale); }}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${h === pageNum ? 'bg-sky-600 text-white' : 'bg-sky-100 text-sky-700'}`}
                    >
                      p.{h}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={async () => { const s = Math.max(0.6, scale - 0.25); setScale(s); await renderPage(bytes!, pageNum, s); }}
                className="rounded-lg border p-1.5 dark:border-slate-700"
                title="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="w-12 text-center text-xs font-semibold">{Math.round((scale / 1.3) * 100)}%</span>
              <button
                onClick={async () => { const s = Math.min(3.0, scale + 0.25); setScale(s); await renderPage(bytes!, pageNum, s); }}
                className="rounded-lg border p-1.5 dark:border-slate-700"
                title="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                onClick={printFile}
                className="ml-1 rounded-lg border p-1.5 dark:border-slate-700"
                title="Print"
              >
                <Printer className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex justify-center overflow-auto rounded-2xl border border-slate-200 bg-slate-200/70 p-6 workspace-grid dark:border-slate-800 dark:bg-slate-900">
            <img src={imgUrl} alt={`Page ${pageNum}`} className="max-w-none rounded bg-white shadow-2xl" />
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
    </div>
  );
};

