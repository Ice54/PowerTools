import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  Save,
  RotateCw,
  Stamp,
  Hash,
  Minimize2,
  Lock,
  Tags,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { SavedWorkflow, WorkflowStep } from '../types/tools';
import { FileDropzone } from './FileDropzone';
import { downloadBytes, formatBytes, readFileAsUint8Array } from '../lib/pdfUtils';
import { runWorkflowPipeline } from '../lib/workflowEngine';

const STORAGE_KEY = 'powertools_pdf_studio_workflows_v1';

const STEP_TYPES: {
  type: WorkflowStep['type'];
  label: string;
  icon: React.ReactNode;
  defaultConfig: WorkflowStep['config'];
}[] = [
  { type: 'rotate', label: 'Rotate Pages', icon: <RotateCw className="h-4 w-4" />, defaultConfig: { angle: 90, target: 'all' } },
  { type: 'watermark', label: 'Watermark Text', icon: <Stamp className="h-4 w-4" />, defaultConfig: { text: 'CONFIDENTIAL', fontSize: 42, color: '#dc2626', opacity: 0.25, rotation: 45, position: 'center' } },
  { type: 'page-numbers', label: 'Page Numbers', icon: <Hash className="h-4 w-4" />, defaultConfig: { position: 'bottom-center', format: 'n-of-total', skipCover: false, facingPages: false, startNumber: 1, fontSize: 10, color: '#334155' } },
  { type: 'compress', label: 'Compress PDF', icon: <Minimize2 className="h-4 w-4" />, defaultConfig: { level: 'recommended' } },
  { type: 'metadata', label: 'Set Metadata', icon: <Tags className="h-4 w-4" />, defaultConfig: { title: '', author: '' } },
  { type: 'protect', label: 'Encrypt Password', icon: <Lock className="h-4 w-4" />, defaultConfig: { password: '' } },
];

interface WorkflowBuilderProps {
  onLogHistory: (toolName: string, fileName: string, summary: string) => void;
}

export const WorkflowBuilder: React.FC<WorkflowBuilderProps> = ({ onLogHistory }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [steps, setSteps] = useState<WorkflowStep[]>([
    { id: 'w1', type: 'watermark', config: { text: 'DRAFT', fontSize: 42, color: '#dc2626', opacity: 0.25, rotation: 45, position: 'center' } },
    { id: 'w2', type: 'page-numbers', config: { position: 'bottom-center', format: 'n-of-total', skipCover: false, facingPages: false, startNumber: 1, fontSize: 10, color: '#334155' } },
  ]);
  const [name, setName] = useState('My Custom Workflow');
  const [saved, setSaved] = useState<SavedWorkflow[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const addStep = (type: WorkflowStep['type']) => {
    const def = STEP_TYPES.find((s) => s.type === type)!;
    setSteps((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type, config: { ...def.defaultConfig } },
    ]);
  };

  const updateConfig = (id: string, key: string, val: string | number | boolean) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, config: { ...s.config, [key]: val } } : s)));
  };

  const move = (idx: number, dir: -1 | 1) => {
    setSteps((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const savePreset = () => {
    const entry: SavedWorkflow = {
      id: `${Date.now()}`,
      name: name.trim() || 'Untitled Workflow',
      steps,
      createdAt: Date.now(),
    };
    const next = [entry, ...saved].slice(0, 15);
    setSaved(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const run = async () => {
    if (!files.length) return setError('Please add at least one PDF file.');
    if (!steps.length) return setError('Add at least one workflow step.');
    setError('');
    setDoneMsg('');
    setRunning(true);
    setProgress(0);
    try {
      const buffers = await Promise.all(files.map(readFileAsUint8Array));
      const out = await runWorkflowPipeline(buffers, steps, (pct, st) => {
        setProgress(pct);
        setStatus(st);
      });
      const outName = `workflow_${files[0].name}`;
      downloadBytes(out, outName);
      setDoneMsg(`Saved ${outName} (${formatBytes(out.byteLength)})`);
      onLogHistory('Workflow Builder', outName, `${files.length} file(s), ${steps.length} step(s)`);
    } catch (e) {
      setError((e as Error).message || 'Workflow failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Workflow Builder</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Chain multiple PDF tools into one automated pipeline. Multiple input PDFs are merged first.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            onClick={savePreset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:border-rose-400 dark:border-slate-700 dark:bg-slate-900"
          >
            <Save className="h-3.5 w-3.5" /> Save Preset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <FileDropzone
            multiple
            compact
            onFiles={(list) => setFiles((prev) => [...prev, ...list])}
            title={files.length ? `${files.length} PDF file(s) queued` : 'Drop PDFs to run through this workflow'}
            subtitle="Multiple PDFs are automatically merged in order before step 1."
            buttonLabel="Add PDFs"
          />
          {files.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
                  {f.name}
                  <button onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-500">×</button>
                </span>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {steps.map((step, idx) => {
              const def = STEP_TYPES.find((s) => s.type === step.type)!;
              return (
                <div key={step.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                        {idx + 1}
                      </span>
                      {def.icon}
                      {def.label}
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => move(idx, -1)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button onClick={() => move(idx, 1)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button onClick={() => setSteps((p) => p.filter((s) => s.id !== step.id))} className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {step.type === 'rotate' && (
                      <>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Angle</span>
                          <select
                            value={String(step.config.angle)}
                            onChange={(e) => updateConfig(step.id, 'angle', Number(e.target.value))}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          >
                            <option value="90">90° Clockwise</option>
                            <option value="180">180°</option>
                            <option value="270">90° Counter-clockwise</option>
                          </select>
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Apply to</span>
                          <select
                            value={String(step.config.target)}
                            onChange={(e) => updateConfig(step.id, 'target', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          >
                            <option value="all">All pages</option>
                            <option value="portrait">Portrait only</option>
                            <option value="landscape">Landscape only</option>
                          </select>
                        </label>
                      </>
                    )}
                    {step.type === 'watermark' && (
                      <>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Text</span>
                          <input
                            value={String(step.config.text)}
                            onChange={(e) => updateConfig(step.id, 'text', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Opacity ({step.config.opacity})</span>
                          <input
                            type="range"
                            min="0.08"
                            max="0.9"
                            step="0.05"
                            value={Number(step.config.opacity)}
                            onChange={(e) => updateConfig(step.id, 'opacity', Number(e.target.value))}
                            className="w-full accent-rose-600"
                          />
                        </label>
                      </>
                    )}
                    {step.type === 'page-numbers' && (
                      <>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Position</span>
                          <select
                            value={String(step.config.position)}
                            onChange={(e) => updateConfig(step.id, 'position', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          >
                            <option value="bottom-center">Bottom Center</option>
                            <option value="bottom-right">Bottom Right</option>
                            <option value="bottom-left">Bottom Left</option>
                            <option value="top-right">Top Right</option>
                          </select>
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Format</span>
                          <select
                            value={String(step.config.format)}
                            onChange={(e) => updateConfig(step.id, 'format', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          >
                            <option value="number">1, 2, 3</option>
                            <option value="page-n">Page 1</option>
                            <option value="n-of-total">1 / N</option>
                            <option value="page-n-of-total">Page 1 of N</option>
                          </select>
                        </label>
                      </>
                    )}
                    {step.type === 'compress' && (
                      <label className="text-xs sm:col-span-2">
                        <span className="mb-1 block text-slate-500">Compression Level</span>
                        <select
                          value={String(step.config.level)}
                          onChange={(e) => updateConfig(step.id, 'level', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="extreme">Extreme (smallest)</option>
                          <option value="recommended">Recommended (balanced)</option>
                          <option value="less">Less (high quality)</option>
                          <option value="lossless">Lossless repack</option>
                        </select>
                      </label>
                    )}
                    {step.type === 'metadata' && (
                      <>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Title</span>
                          <input
                            value={String(step.config.title || '')}
                            onChange={(e) => updateConfig(step.id, 'title', e.target.value)}
                            placeholder="Document title"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-slate-500">Author</span>
                          <input
                            value={String(step.config.author || '')}
                            onChange={(e) => updateConfig(step.id, 'author', e.target.value)}
                            placeholder="Author name"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </label>
                      </>
                    )}
                    {step.type === 'protect' && (
                      <label className="text-xs sm:col-span-2">
                        <span className="mb-1 block text-slate-500">Encryption Password (AES-256)</span>
                        <input
                          type="password"
                          value={String(step.config.password || '')}
                          onChange={(e) => updateConfig(step.id, 'password', e.target.value)}
                          placeholder="Leave blank to skip encryption"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {error && <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
          {doneMsg && (
            <p className="inline-flex w-full items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> {doneMsg}
            </p>
          )}
          <button
            disabled={running}
            onClick={run}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {running ? `${status} (${progress}%)` : 'Run Workflow & Download PDF'}
          </button>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Add Step</h3>
            <div className="space-y-2">
              {STEP_TYPES.map((st) => (
                <button
                  key={st.type}
                  onClick={() => addStep(st.type)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium transition hover:border-rose-400 hover:bg-rose-50/50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <span className="flex items-center gap-2">{st.icon} {st.label}</span>
                  <Plus className="h-3.5 w-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          </div>

          {saved.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Saved Presets</h3>
              <div className="space-y-2">
                {saved.map((wf) => (
                  <div key={wf.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800">
                    <button
                      onClick={() => { setName(wf.name); setSteps(wf.steps); }}
                      className="text-left font-medium hover:text-rose-600"
                    >
                      {wf.name} <span className="text-slate-400">({wf.steps.length})</span>
                    </button>
                    <button
                      onClick={() => {
                        const next = saved.filter((x) => x.id !== wf.id);
                        setSaved(next);
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                      }}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
