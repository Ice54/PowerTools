import React, { useState } from 'react';
import { ClipboardList, Plus, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { ExtractedFormField, fillAndSaveForm, readFormFields } from '../lib/pdfEngine';
import { downloadBytes, loadPdfJsDoc, readFileAsUint8Array, renderPageToCanvas, stripExtension } from '../lib/pdfUtils';

export const FormsTool: React.FC<{ onDone: (fileName: string, summary: string) => void }> = ({ onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [fields, setFields] = useState<ExtractedFormField[]>([]);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [flatten, setFlatten] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [addMode, setAddMode] = useState<'none' | 'text' | 'checkbox'>('none');
  const [newFields, setNewFields] = useState<
    { pageIndex: number; type: 'text' | 'checkbox'; label: string; xFrac: number; yFrac: number; wFrac: number; hFrac: number }[]
  >([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleFile = async (list: File[]) => {
    const f = list[0];
    setError('');
    setMsg('');
    try {
      const data = await readFileAsUint8Array(f);
      const extracted = await readFormFields(data);
      const map: Record<string, string | boolean> = {};
      extracted.forEach((ef) => (map[ef.name] = ef.value));
      const doc = await loadPdfJsDoc(data);
      const canvas = await renderPageToCanvas(doc, 1, 1.0);
      setPreviewUrl(canvas.toDataURL('image/png'));
      await doc.destroy();

      setFile(f);
      setBytes(data);
      setFields(extracted);
      setValues(map);
      setNewFields([]);
    } catch {
      setError('Could not inspect form fields in this PDF.');
    }
  };

  const handleSave = async () => {
    if (!bytes || !file) return;
    setBusy(true);
    setError('');
    try {
      const out = await fillAndSaveForm(bytes, values, newFields, flatten);
      const outName = `${stripExtension(file.name)}_form.pdf`;
      downloadBytes(out, outName);
      const summary = `Saved form (${fields.length} existing, ${newFields.length} added${flatten ? ', flattened' : ''})`;
      setMsg(summary);
      onDone(outName, summary);
    } catch (e) {
      setError((e as Error).message || 'Could not save PDF form.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={handleFile}
        title={file ? `${file.name} (${fields.length} field(s) detected)` : 'Select a PDF form to fill or add fields'}
        buttonLabel="Choose PDF"
      />

      {file && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Detected Form Fields ({fields.length})</h3>
            {fields.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-slate-800">
                No interactive AcroForm fields found. Click the preview on the right to add new fillable text boxes or checkboxes!
              </p>
            ) : (
              <div className="max-h-96 space-y-3 overflow-auto pr-1">
                {fields.map((f) => (
                  <label key={f.name} className="block text-xs">
                    <span className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">{f.name}</span>
                    {f.type === 'checkbox' ? (
                      <input
                        type="checkbox"
                        checked={Boolean(values[f.name])}
                        onChange={(e) => setValues({ ...values, [f.name]: e.target.checked })}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    ) : f.type === 'dropdown' || f.type === 'radio' ? (
                      <select
                        value={String(values[f.name] || '')}
                        onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="">— Select —</option>
                        {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input
                        value={String(values[f.name] || '')}
                        onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    )}
                  </label>
                ))}
              </div>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} className="accent-indigo-600" />
              Flatten form fields (make non-editable)
            </label>

            <button
              disabled={busy}
              onClick={handleSave}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardList className="h-4 w-4" />}
              Save PDF Form
            </button>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">Add Fillable Fields (Page 1)</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setAddMode(addMode === 'text' ? 'none' : 'text')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${addMode === 'text' ? 'bg-indigo-600 text-white' : 'border bg-white dark:bg-slate-800 dark:border-slate-700'}`}
                >
                  <Plus className="h-3 w-3" /> Text Field
                </button>
                <button
                  onClick={() => setAddMode(addMode === 'checkbox' ? 'none' : 'checkbox')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${addMode === 'checkbox' ? 'bg-indigo-600 text-white' : 'border bg-white dark:bg-slate-800 dark:border-slate-700'}`}
                >
                  <Plus className="h-3 w-3" /> Checkbox
                </button>
              </div>
            </div>

            {previewUrl && (
              <div
                onClick={(e) => {
                  if (addMode === 'none') return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const xFrac = (e.clientX - r.left) / r.width;
                  const yFrac = (e.clientY - r.top) / r.height;
                  setNewFields((p) => [
                    ...p,
                    {
                      pageIndex: 0,
                      type: addMode,
                      label: addMode === 'text' ? 'Text' : 'Check',
                      xFrac,
                      yFrac,
                      wFrac: addMode === 'text' ? 0.28 : 0.04,
                      hFrac: addMode === 'text' ? 0.045 : 0.035,
                    },
                  ]);
                }}
                className={`relative inline-block overflow-hidden rounded shadow ${addMode !== 'none' ? 'cursor-crosshair' : ''}`}
              >
                <img src={previewUrl} alt="Page 1" className="block max-h-[520px] w-auto" />
                {newFields.map((nf, i) => (
                  <div
                    key={i}
                    style={{
                      left: `${nf.xFrac * 100}%`,
                      top: `${nf.yFrac * 100}%`,
                      width: `${nf.wFrac * 100}%`,
                      height: `${nf.hFrac * 100}%`,
                    }}
                    className="pointer-events-none absolute flex items-center border-2 border-indigo-500 bg-indigo-500/20 px-1 text-[9px] font-bold text-indigo-800"
                  >
                    {nf.type === 'checkbox' ? '☐' : nf.label}
                  </div>
                ))}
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
