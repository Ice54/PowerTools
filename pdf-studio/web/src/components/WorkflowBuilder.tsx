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
  { type: 'rotate', label: 'Rotate Pages', icon: <RotateCw className="h-3.5 w-3.5" />, defaultConfig: { angle: 90, target: 'all' } },
  { type: 'watermark', label: 'Watermark Text', icon: <Stamp className="h-3.5 w-3.5" />, defaultConfig: { text: 'CONFIDENTIAL', fontSize: 42, color: '#8f2d38', opacity: 0.25, rotation: 45, position: 'center' } },
  { type: 'page-numbers', label: 'Page Numbers', icon: <Hash className="h-3.5 w-3.5" />, defaultConfig: { position: 'bottom-center', format: 'n-of-total', skipCover: false, facingPages: false, startNumber: 1, fontSize: 10, color: '#334155' } },
  { type: 'compress', label: 'Compress PDF', icon: <Minimize2 className="h-3.5 w-3.5" />, defaultConfig: { level: 'recommended' } },
  { type: 'metadata', label: 'Set Metadata', icon: <Tags className="h-3.5 w-3.5" />, defaultConfig: { title: '', author: '' } },
  { type: 'protect', label: 'Encrypt Password', icon: <Lock className="h-3.5 w-3.5" />, defaultConfig: { password: '' } },
];

interface WorkflowBuilderProps {
  onLogHistory: (toolName: string, fileName: string, summary: string) => void;
}

export const WorkflowBuilder: React.FC<WorkflowBuilderProps> = ({ onLogHistory }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [steps, setSteps] = useState<WorkflowStep[]>([
    { id: 'w1', type: 'watermark', config: { text: 'DRAFT', fontSize: 42, color: '#8f2d38', opacity: 0.25, rotation: 45, position: 'center' } },
    { id: 'w2', type: 'page-numbers', config: { position: 'bottom-center', format: 'n-of-total', skipCover: false, facingPages: false, startNumber: 1, fontSize: 10, color: '#334155' } },
  ]);
  const [name, setName] = useState('Untitled Workflow');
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
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <p className="text-xs text-ink-secondary">
          Chain multiple PDF actions into one local pipeline. Multiple inputs are merged in order first.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Workflow preset name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-8 rounded-md border border-line bg-chrome px-2.5 text-xs text-ink outline-none focus:border-line-strong focus:bg-canvas"
          />
          <button
            type="button"
            onClick={savePreset}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-control px-3 text-xs font-medium text-ink transition-colors hover:bg-hover"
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
                <span
                  key={`${f.name}-${i}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1 text-xs text-ink"
                >
                  {f.name}
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}
                    className="text-ink-muted hover:text-danger-ink"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="space-y-2.5">
            {steps.map((step, idx) => {
              const def = STEP_TYPES.find((s) => s.type === step.type)!;
              return (
                <div key={step.id} className="rounded-lg border border-line bg-panel p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-medium text-ink">
                      <span className="flex h-5 w-5 items-center justify-center rounded border border-line bg-chrome font-mono text-[10px] tabular-nums text-ink-secondary">
                        {idx + 1}
                      </span>
                      <span className="text-ink-muted">{def.icon}</span>
                      {def.label}
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Move ${def.label} up`}
                        onClick={() => move(idx, -1)}
                        className="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${def.label} down`}
                        onClick={() => move(idx, 1)}
                        className="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${def.label} step`}
                        onClick={() => setSteps((p) => p.filter((s) => s.id !== step.id))}
                        className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger-ink"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {step.type === 'rotate' && (
                      <>
                        <label className="text-xs">
                          <span className="mb-1 block text-ink-muted">Angle</span>
                          <select
                            value={String(step.config.angle)}
                            onChange={(e) => updateConfig(step.id, 'angle', Number(e.target.value))}
                            className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink"
                          >
                            <option value="90">90° Clockwise</option>
                            <option value="180">180°</option>
                            <option value="270">90° Counter-clockwise</option>
                          </select>
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-ink-muted">Apply to</span>
                          <select
                            value={String(step.config.target)}
                            onChange={(e) => updateConfig(step.id, 'target', e.target.value)}
                            className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink"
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
                          <span className="mb-1 block text-ink-muted">Text</span>
                          <input
                            value={String(step.config.text)}
                            onChange={(e) => updateConfig(step.id, 'text', e.target.value)}
                            className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink"
                          />
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-ink-muted">Opacity ({step.config.opacity})</span>
                          <input
                            type="range"
                            min="0.08"
                            max="0.9"
                            step="0.05"
                            value={Number(step.config.opacity)}
                            onChange={(e) => updateConfig(step.id, 'opacity', Number(e.target.value))}
                            className="mt-1.5 w-full accent-[var(--accent-solid)]"
                          />
                        </label>
                      </>
                    )}
                    {step.type === 'page-numbers' && (
                      <>
                        <label className="text-xs">
                          <span className="mb-1 block text-ink-muted">Position</span>
                          <select
                            value={String(step.config.position)}
                            onChange={(e) => updateConfig(step.id, 'position', e.target.value)}
                            className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink"
                          >
                            <option value="bottom-center">Bottom Center</option>
                            <option value="bottom-right">Bottom Right</option>
                            <option value="bottom-left">Bottom Left</option>
                            <option value="top-right">Top Right</option>
                          </select>
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-ink-muted">Format</span>
                          <select
                            value={String(step.config.format)}
                            onChange={(e) => updateConfig(step.id, 'format', e.target.value)}
                            className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink"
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
                        <span className="mb-1 block text-ink-muted">Compression Level</span>
                        <select
                          value={String(step.config.level)}
                          onChange={(e) => updateConfig(step.id, 'level', e.target.value)}
                          className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink"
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
                          <span className="mb-1 block text-ink-muted">Title</span>
                          <input
                            value={String(step.config.title || '')}
                            onChange={(e) => updateConfig(step.id, 'title', e.target.value)}
                            placeholder="Document title"
                            className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink placeholder:text-ink-muted"
                          />
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block text-ink-muted">Author</span>
                          <input
                            value={String(step.config.author || '')}
                            onChange={(e) => updateConfig(step.id, 'author', e.target.value)}
                            placeholder="Author name"
                            className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink placeholder:text-ink-muted"
                          />
                        </label>
                      </>
                    )}
                    {step.type === 'protect' && (
                      <label className="text-xs sm:col-span-2">
                        <span className="mb-1 block text-ink-muted">Encryption Password (AES-256)</span>
                        <input
                          type="password"
                          value={String(step.config.password || '')}
                          onChange={(e) => updateConfig(step.id, 'password', e.target.value)}
                          placeholder="Leave blank to skip encryption"
                          className="h-8 w-full rounded-md border border-line bg-chrome px-2.5 text-xs text-ink placeholder:text-ink-muted"
                        />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {error && (
            <p className="rounded-md border border-danger-line bg-danger-soft px-3.5 py-2 text-xs font-medium text-danger-ink">
              {error}
            </p>
          )}
          {doneMsg && (
            <p className="inline-flex w-full items-center gap-2 rounded-md border border-accent-line bg-accent-soft px-3.5 py-2 text-xs font-medium text-accent-ink">
              <CheckCircle2 className="h-4 w-4" /> {doneMsg}
            </p>
          )}
          <button
            type="button"
            disabled={running}
            onClick={run}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent px-5 text-xs font-medium text-on-accent transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {running ? `${status} (${progress}%)` : 'Run Workflow & Download PDF'}
          </button>
        </div>

        <aside className="space-y-4">
          <div className="rounded-lg border border-line bg-panel p-4">
            <h3 className="mb-3 text-[12px] font-medium text-ink-secondary">
              Add Step
            </h3>
            <div className="space-y-1.5">
              {STEP_TYPES.map((st) => (
                <button
                  key={st.type}
                  type="button"
                  onClick={() => addStep(st.type)}
                  className="flex h-8 w-full items-center justify-between rounded-md border border-line bg-chrome px-3 text-xs text-ink transition-colors hover:border-line-strong hover:bg-hover"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-ink-muted">{st.icon}</span>
                    {st.label}
                  </span>
                  <Plus className="h-3.5 w-3.5 text-ink-muted" />
                </button>
              ))}
            </div>
          </div>

          {saved.length > 0 && (
            <div className="rounded-lg border border-line bg-panel p-4">
              <h3 className="mb-3 text-[12px] font-medium text-ink-secondary">
                Saved Presets
              </h3>
              <div className="space-y-1.5">
                {saved.map((wf) => (
                  <div
                    key={wf.id}
                    className="flex items-center justify-between rounded-md border border-line bg-chrome px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setName(wf.name);
                        setSteps(wf.steps);
                      }}
                      className="truncate text-left font-medium text-ink hover:underline"
                    >
                      {wf.name}{' '}
                      <span className="font-mono text-[10px] tabular-nums text-ink-muted">
                        ({wf.steps.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete preset ${wf.name}`}
                      onClick={() => {
                        const next = saved.filter((x) => x.id !== wf.id);
                        setSaved(next);
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                      }}
                      className="ml-2 text-ink-muted hover:text-danger-ink"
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
