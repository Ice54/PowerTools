import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Layers,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { BatchPreset, InstalledApp, ScanDepth } from '../types';
import { formatBytes, getAppInitials } from '../data';

interface QueueViewProps {
  queuedApps: InstalledApp[];
  allApps: InstalledApp[];
  presets: BatchPreset[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemoveFromQueue: (id: string) => void;
  onClearQueue: () => void;
  onLoadPreset: (appIds: string[]) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onRunBatch: (apps: InstalledApp[], depth: ScanDepth) => void;
  onGoToApps: () => void;
}

export const QueueView: React.FC<QueueViewProps> = ({
  queuedApps,
  allApps,
  presets,
  onReorder,
  onRemoveFromQueue,
  onClearQueue,
  onLoadPreset,
  onSavePreset,
  onDeletePreset,
  onRunBatch,
  onGoToApps,
}) => {
  const [depth, setDepth] = useState<ScanDepth>('moderate');
  const [presetName, setPresetName] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);

  const totalBytes = queuedApps.reduce((s, a) => s + a.sizeBytes, 0);
  const totalLeftovers = queuedApps.reduce((s, a) => s + a.estimatedLeftovers, 0);

  const submitPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = presetName.trim();
    if (!clean || queuedApps.length === 0) return;
    onSavePreset(clean);
    setPresetName('');
    setSavingPreset(false);
  };

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      {/* Main queue list */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <div className="text-xs text-ink-secondary tabular-nums">
            <strong className="text-ink">{queuedApps.length}</strong> apps staged
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono">{formatBytes(totalBytes)}</span> total size
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono">~{totalLeftovers}</span> estimated leftovers
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-md bg-hover p-0.5 text-[11px]">
              {(['safe', 'moderate', 'advanced'] as ScanDepth[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setDepth(d)}
                  className={`rounded px-2 py-1 font-medium capitalize transition-colors ${
                    depth === d
                      ? 'bg-panel text-ink shadow-xs '
                      : 'text-ink-muted '
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            {queuedApps.length > 0 && (
              <>
                <button
                  onClick={() => setSavingPreset((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-hover"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save Preset
                </button>
                <button
                  onClick={onClearQueue}
                  className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-hover"
                >
                  Clear
                </button>
                <button
                  onClick={() => onRunBatch(queuedApps, depth)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-3.5 py-1.5 text-xs font-semibold text-on-danger hover:bg-danger-hover"
                >
                  <Play className="h-3.5 w-3.5" />
                  Run Batch ({queuedApps.length})
                </button>
              </>
            )}
          </div>
        </div>

        {savingPreset && (
          <form
            onSubmit={submitPreset}
            className="flex items-center gap-2 border-b border-line bg-chrome px-6 py-2.5"
          >
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name (e.g. Fresh Windows Debloat)"
              autoFocus
              className="flex-1 rounded-md border border-line-control bg-panel px-3 py-1.5 text-xs outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-on-accent hover:bg-accent-hover"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setSavingPreset(false)}
              className="rounded-md p-1.5 text-ink-muted hover:bg-active"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        )}

        <div className="min-h-0 flex-1 overflow-auto p-6">
          {queuedApps.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-line-control px-6 text-center">
              <Layers className="mb-3 h-7 w-7 text-ink-muted" />
              <p className="text-sm font-semibold text-ink">
                Your batch queue is empty
              </p>
              <p className="mt-1 max-w-sm text-xs text-ink-muted">
                Stage multiple programs from the Uninstaller list or load one of the saved presets on the right to remove everything in a single pass.
              </p>
              <button
                onClick={onGoToApps}
                className="mt-4 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-on-accent hover:bg-accent-hover"
              >
                Browse Installed Apps
              </button>
            </div>
          ) : (
            <div className="divide-y divide-line rounded-xl border border-line bg-panel">
              {queuedApps.map((app, index) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-5 font-mono text-[11px] tabular-nums text-ink-muted">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-hover text-[10px] font-semibold text-ink-secondary">
                      {getAppInitials(app.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">
                        {app.name}
                      </div>
                      <div className="truncate text-[11px] text-ink-muted">
                        {app.publisher} · {app.version}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums text-ink-secondary">
                      {formatBytes(app.sizeBytes)}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        disabled={index === 0}
                        onClick={() => onReorder(index, index - 1)}
                        title="Move up"
                        className="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        disabled={index === queuedApps.length - 1}
                        onClick={() => onReorder(index, index + 1)}
                        title="Move down"
                        className="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onRemoveFromQueue(app.id)}
                        title="Remove from queue"
                        className="ml-1 rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger-ink"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Saved Presets sidebar */}
      <aside className="hidden w-76 shrink-0 flex-col border-l border-line bg-panel lg:flex">
        <div className="border-b border-line px-5 py-3.5">
          <h3 className="text-xs font-semibold text-ink">Batch Presets</h3>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Load reusable uninstall lists in one click.
          </p>
        </div>
        <div className="flex-1 space-y-2.5 overflow-auto p-4">
          {presets.map((preset) => {
            const matchCount = preset.appIds.filter((id) =>
              allApps.some((a) => a.id === id)
            ).length;
            return (
              <div
                key={preset.id}
                className="rounded-lg border border-line p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-ink">
                      {preset.name}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                      {preset.description}
                    </p>
                  </div>
                  <button
                    onClick={() => onDeletePreset(preset.id)}
                    aria-label={`Delete preset ${preset.name}`}
                    className="rounded p-1 text-ink-muted hover:text-danger-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                    {matchCount} available
                  </span>
                  <button
                    disabled={matchCount === 0}
                    onClick={() => onLoadPreset(preset.appIds)}
                    className="rounded-md border border-line px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-hover disabled:opacity-40"
                  >
                    Load Queue
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
