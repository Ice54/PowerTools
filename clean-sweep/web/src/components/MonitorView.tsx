import React, { useState } from 'react';
import { Camera, Check, GitCompare, Trash2 } from 'lucide-react';
import { InstallSnapshot, LeftoverItem, SnapshotDiffResult } from '../types';
import { formatBytes } from '../data';

interface MonitorViewProps {
  snapshots: InstallSnapshot[];
  diffResult: SnapshotDiffResult | null;
  busy: boolean;
  onTakeSnapshot: (name: string) => void;
  onCompareSnapshot: (id: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onToggleDiffItem: (id: string) => void;
  onCleanDiffItems: (permanent: boolean) => void;
}

export const MonitorView: React.FC<MonitorViewProps> = ({
  snapshots,
  diffResult,
  busy,
  onTakeSnapshot,
  onCompareSnapshot,
  onDeleteSnapshot,
  onToggleDiffItem,
  onCleanDiffItems,
}) => {
  const [name, setName] = useState('');

  const selectedAdded: LeftoverItem[] = diffResult
    ? diffResult.added.filter((i) => i.selected)
    : [];
  const selectedBytes = selectedAdded.reduce((sum, i) => sum + i.sizeBytes, 0);

  const handleCapture = (e: React.FormEvent) => {
    e.preventDefault();
    onTakeSnapshot(name.trim());
    setName('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Top capture bar */}
      <form
        onSubmit={handleCapture}
        className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6"
      >
        <p className="text-xs text-ink-muted">
          Snapshot your system before installing an app, then compare later to remove every added file and registry key.
        </p>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Label (optional, e.g. Before Figma)"
            className="h-8 min-w-0 flex-1 rounded-md border border-line bg-chrome px-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-line-strong focus:bg-canvas sm:w-56 sm:flex-initial"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-on-accent transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5" />
            Take Snapshot
          </button>
        </div>
      </form>

      <div className="min-h-0 flex-1 overflow-auto space-y-6 p-4 sm:p-6">
        {/* Saved snapshots */}
        <section>
          <h2 className="mb-2.5 text-xs font-medium text-ink-muted">
            Saved snapshots ({snapshots.length})
          </h2>
          {snapshots.length === 0 ? (
            <div className="rounded-xl border border-line bg-panel px-6 py-10 text-center text-xs text-ink-muted">
              No snapshots yet. Capture one before installing software to track everything it adds.
            </div>
          ) : (
            <div className="divide-y divide-line rounded-xl border border-line bg-panel">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-ink">{snap.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                      {new Date(snap.createdAt).toLocaleString()} · {snap.entryCount.toLocaleString()} paths
                      {snap.registryCount > 0 ? ` · ${snap.registryCount.toLocaleString()} registry keys` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onCompareSnapshot(snap.id)}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line-control px-2.5 text-xs font-medium text-ink transition-colors hover:bg-hover disabled:opacity-50"
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                      Compare Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label={`Delete snapshot ${snap.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger-ink"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Diff results */}
        {diffResult && (
          <section>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-medium text-ink">
                  Changes since <span className="font-semibold">{diffResult.snapshotName}</span> ({diffResult.added.length})
                </h2>
                <p className="text-[11px] text-ink-muted tabular-nums">
                  {selectedAdded.length} selected · {formatBytes(selectedBytes)}
                </p>
              </div>
              {diffResult.added.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedAdded.length === 0}
                    onClick={() => onCleanDiffItems(false)}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md bg-danger px-3 text-xs font-medium text-on-danger hover:bg-danger-hover disabled:opacity-40"
                  >
                    Move to Trash ({selectedAdded.length})
                  </button>
                  <button
                    type="button"
                    disabled={selectedAdded.length === 0}
                    onClick={() => onCleanDiffItems(true)}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-danger-line px-2.5 text-xs font-medium text-danger-ink hover:bg-danger-soft disabled:opacity-40"
                  >
                    Delete Permanently
                  </button>
                </div>
              )}
            </div>

            {diffResult.added.length === 0 ? (
              <div className="rounded-xl border border-line bg-panel px-6 py-8 text-center text-xs text-ink-muted">
                No new folders, files, or registry keys detected since this snapshot.
              </div>
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line bg-panel">
                {diffResult.added.map((item) => (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3 text-xs transition-colors hover:bg-hover/60"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        onClick={(e) => {
                          e.preventDefault();
                          onToggleDiffItem(item.id);
                        }}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          item.selected
                            ? 'border-accent bg-accent text-on-accent'
                            : 'border-line-control bg-transparent'
                        }`}
                      >
                        {item.selected && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-ink">{item.appName}</span>
                          <span className="font-mono text-[10px] uppercase text-ink-muted">
                            {item.kind}
                          </span>
                        </div>
                        <div className="truncate font-mono text-[11px] text-ink-muted">
                          {item.path}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono tabular-nums text-ink-secondary">
                      {item.sizeBytes > 0 ? formatBytes(item.sizeBytes) : 'Key'}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
