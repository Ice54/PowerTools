import React, { useState } from 'react';
import {
  Check,
  Crosshair,
  Download,
  ExternalLink,
  FolderOpen,
  History,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  HistoryRecord,
  InstalledApp,
  JunkGroup,
  RunningProcess,
  StartupItem,
} from '../types';
import { downloadTextFile, formatBytes } from '../data';

// ---------------------------------------------------------------------------
// Startup Manager
// ---------------------------------------------------------------------------

interface StartupViewProps {
  items: StartupItem[];
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}

export const StartupView: React.FC<StartupViewProps> = ({ items, onToggle, onRemove }) => {
  const enabledCount = items.filter((i) => i.enabled).length;
  const highImpactCount = items.filter((i) => i.enabled && i.impact === 'high').length;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 text-xs text-ink-secondary tabular-nums sm:px-6">
        <div>
          <strong className="text-ink">{enabledCount}</strong> enabled at sign-in
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{highImpactCount} high-impact entries</span>
        </div>
        <span className="hidden sm:inline">Toggle entries off to speed up boot without uninstalling</span>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead className="sticky top-0 z-10 border-b border-line bg-panel/95 text-[11px] font-semibold text-ink-muted backdrop-blur-sm">
            <tr>
              <th className="py-2.5 pl-4 pr-3 sm:pl-6 sm:pr-4">Program</th>
              <th className="hidden py-2.5 pr-4 lg:table-cell">Location</th>
              <th className="py-2.5 pr-3 sm:pr-4">Impact</th>
              <th className="py-2.5 pr-3 text-right sm:pr-4">Enabled</th>
              <th className="w-12 py-2.5 pr-4 text-right sm:w-16 sm:pr-6" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((item) => (
              <tr
                key={item.id}
                className="h-14 transition-colors hover:bg-hover/60"
              >
                <td className="py-2 pl-6 pr-4">
                  <div className="font-medium text-ink">{item.name}</div>
                  <div className="truncate font-mono text-[11px] text-ink-muted">
                    {item.publisher}
                  </div>
                </td>
                <td className="hidden max-w-sm truncate py-2 pr-4 font-mono text-[11px] text-ink-muted lg:table-cell">
                  {item.location}
                </td>
                <td className="py-2 pr-4 text-xs">
                  <span
                    className={
                      item.impact === 'high'
                        ? 'font-medium text-danger-ink '
                        : item.impact === 'medium'
                        ? 'font-medium text-warning-ink '
                        : 'font-medium text-success-ink '
                    }
                  >
                    {item.impact === 'high' ? 'High' : item.impact === 'medium' ? 'Medium' : 'Low'}
                  </span>
                </td>
                <td className="py-2 pr-4 text-right">
                  <button
                    role="switch"
                    aria-checked={item.enabled}
                    aria-label={`Toggle ${item.name} at startup`}
                    onClick={() => onToggle(item.id)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      item.enabled ? 'bg-accent' : 'bg-active '
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-panel transition-transform ${
                        item.enabled ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </td>
                <td className="py-2 pr-6 text-right">
                  <button
                    onClick={() => onRemove(item.id)}
                    title="Delete startup entry"
                    className="rounded p-1.5 text-ink-muted hover:bg-danger-soft hover:text-danger-ink"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Junk Cleaner
// ---------------------------------------------------------------------------

interface JunkViewProps {
  groups: JunkGroup[];
  onToggleGroup: (id: string) => void;
  onClean: () => void;
  onRescan: () => void;
  scanning: boolean;
}

export const JunkView: React.FC<JunkViewProps> = ({
  groups,
  onToggleGroup,
  onClean,
  onRescan,
  scanning,
}) => {
  const selectedGroups = groups.filter((g) => g.selected && g.sizeBytes > 0);
  const reclaimable = selectedGroups.reduce((sum, g) => sum + g.sizeBytes, 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 sm:px-6">
        <div className="text-xs text-ink-secondary tabular-nums">
          <strong className="text-ink">{selectedGroups.length}</strong> selected ·{' '}
          <span className="font-mono">{formatBytes(reclaimable)}</span> reclaimable
        </div>

        <div className="flex items-center gap-2">
          <button
            disabled={scanning}
            onClick={onRescan}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium text-ink-secondary hover:bg-hover disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
            Rescan
          </button>
          <button
            disabled={selectedGroups.length === 0}
            onClick={onClean}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-danger px-3 text-xs font-medium text-on-danger hover:bg-danger-hover disabled:opacity-40"
          >
            Clean ({formatBytes(reclaimable)})
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
        <div className="divide-y divide-line rounded-xl border border-line bg-panel">
          {groups.map((g) => (
            <label
              key={g.id}
              className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-chrome"
            >
              <div className="flex min-w-0 items-start gap-3.5">
                <div
                  onClick={(e) => {
                    e.preventDefault();
                    onToggleGroup(g.id);
                  }}
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    g.selected
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-line-control bg-panel'
                  }`}
                >
                  {g.selected && <Check className="h-3 w-3 stroke-[3]" />}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-ink">{g.name}</div>
                  {g.description && (
                    <div className="mt-0.5 text-xs text-ink-muted">{g.description}</div>
                  )}
                  <div className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                    {g.path}
                    {g.fileCount > 0 ? ` · ${g.fileCount.toLocaleString()} files` : ''}
                  </div>
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink">
                {g.sizeBytes === 0 ? 'Clean' : formatBytes(g.sizeBytes)}
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Hunter Mode
// ---------------------------------------------------------------------------

interface HunterViewProps {
  processes: RunningProcess[];
  apps: InstalledApp[];
  isDesktop: boolean;
  onKillProcess: (proc: RunningProcess) => void;
  onForceRemoveApp: (app: InstalledApp) => void;
  onOpenLocation: (path: string) => void;
  onPickFile: () => void;
  onFloatCrosshair: () => void;
}

export const HunterView: React.FC<HunterViewProps> = ({
  processes,
  apps,
  isDesktop,
  onKillProcess,
  onForceRemoveApp,
  onOpenLocation,
  onPickFile,
  onFloatCrosshair,
}) => {
  const [selectedPid, setSelectedPid] = useState<number | null>(processes[0]?.pid ?? null);
  const selectedProc = processes.find((p) => p.pid === selectedPid) ?? null;
  const linkedApp = selectedProc
    ? (selectedProc.appId
        ? apps.find((a) => a.id === selectedProc.appId)
        : selectedProc.path
          ? apps.find(
              (a) =>
                a.installPath &&
                selectedProc.path!.toLowerCase().startsWith(a.installPath.toLowerCase())
            )
          : undefined) ?? null
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-6 overflow-auto p-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Drop / Target Panel */}
        <div className="flex flex-col justify-between rounded-xl border border-line bg-panel p-6 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
                <Crosshair className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={onFloatCrosshair}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-control px-2.5 text-xs font-medium text-ink transition-colors hover:bg-hover"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Float Crosshair
              </button>
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              Hunter Mode
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              Target any stubborn running process, desktop shortcut, or executable to trace its owning program, terminate it immediately, or launch a forced leftover uninstall.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <button
              onClick={onPickFile}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-control bg-chrome px-4 py-8 text-center transition-colors hover:border-accent hover:bg-accent-soft/40"
            >
              <Upload className="h-5 w-5 text-ink-muted" />
              <span className="text-xs font-medium text-ink">
                Choose executable or folder to inspect
              </span>
              <span className="text-[11px] text-ink-muted">
                {isDesktop
                  ? 'Supports .exe, .lnk, .app, and install folders'
                  : 'Native file picking requires the desktop app'}
              </span>
            </button>

            {selectedProc && (
              <div className="rounded-lg border border-line bg-chrome p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">
                    {selectedProc.name}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                    PID {selectedProc.pid}
                  </span>
                </div>
                {selectedProc.path && (
                  <div className="mt-1.5 break-all font-mono text-[11px] text-ink-muted">
                    {selectedProc.path}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => onKillProcess(selectedProc)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-[11px] font-medium text-canvas hover:opacity-90"
                  >
                    <Square className="h-3 w-3" />
                    Kill Process
                  </button>
                  {selectedProc.path && (
                    <button
                      onClick={() => onOpenLocation(selectedProc.path!)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-[11px] font-medium text-ink-secondary hover:bg-panel"
                    >
                      <FolderOpen className="h-3 w-3" />
                      Open Folder
                    </button>
                  )}
                  {linkedApp && (
                    <button
                      onClick={() => onForceRemoveApp(linkedApp)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-danger px-3 py-1.5 text-[11px] font-medium text-on-danger hover:bg-danger-hover"
                    >
                      <Trash2 className="h-3 w-3" />
                      Force Uninstall
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Running Process Selector */}
        <div className="overflow-hidden rounded-xl border border-line bg-panel lg:col-span-7">
          <div className="border-b border-line px-5 py-3.5 text-xs font-semibold text-ink">
            Active Background Processes ({processes.length})
          </div>
          <div className="divide-y divide-line">
            {processes.map((proc) => {
              const active = selectedPid === proc.pid;
              return (
                <button
                  key={proc.pid}
                  onClick={() => setSelectedPid(proc.pid)}
                  className={`flex w-full items-center justify-between gap-4 px-5 py-3 text-left text-xs transition-colors ${
                    active
                      ? 'bg-accent-soft '
                      : 'hover:bg-chrome '
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-mono font-medium text-ink">
                      {proc.name}
                    </div>
                    <div className="truncate text-[11px] text-ink-muted">
                      PID {proc.pid}
                      {proc.path ? ` · ${proc.path}` : ''}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono tabular-nums text-ink-secondary">
                    {proc.memory}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// History & Backups
// ---------------------------------------------------------------------------

interface HistoryViewProps {
  records: HistoryRecord[];
  onRestore: (id: string) => void;
  onClear: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ records, onRestore, onClear }) => {
  const exportAllCsv = () => {
    const header = 'Timestamp,Action,Title,Apps Removed,Leftovers Cleaned,Bytes Freed,Mode';
    const rows = records.map((r) =>
      [
        new Date(r.timestamp).toISOString(),
        r.action,
        `"${r.title.replace(/"/g, '""')}"`,
        `"${r.appsRemoved.join('; ')}"`,
        r.leftoversRemoved,
        r.freedBytes,
        r.mode,
      ].join(',')
    );
    downloadTextFile(
      `cull-history-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows].join('\n'),
      'text/csv'
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-line px-6 py-3">
        <div className="text-xs text-ink-secondary tabular-nums">
          {records.length} cleanup logs saved locally
        </div>
        {records.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={exportAllCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-hover"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              onClick={onClear}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-danger-ink hover:bg-danger-soft"
            >
              Clear Log
            </button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-6">
        {records.length === 0 ? (
          <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-line-control px-6 text-center">
            <History className="mb-3 h-7 w-7 text-ink-muted" />
            <p className="text-sm font-semibold text-ink">
              No uninstall activity yet
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Completed batch uninstalls, leftover cleanups, and junk purges will be logged here with restore snapshots.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-line bg-panel p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <span>{rec.title}</span>
                      {rec.restored && (
                        <span className="text-[11px] font-medium text-success-ink">
                          Restored
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
                      <span>{new Date(rec.timestamp).toLocaleString()}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatBytes(rec.freedBytes)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.leftoversRemoved} leftovers</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{rec.mode === 'trash' ? 'Trash' : 'Permanent'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {rec.mode === 'trash' && !rec.restored && (
                      <button
                        onClick={() => onRestore(rec.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink-secondary hover:bg-hover"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>
                    )}
                    <button
                      onClick={() =>
                        downloadTextFile(
                          `${rec.id}.json`,
                          JSON.stringify(rec, null, 2),
                          'application/json'
                        )
                      }
                      className="rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink-secondary hover:bg-hover"
                    >
                      JSON
                    </button>
                  </div>
                </div>
                {rec.appsRemoved.length > 0 && (
                  <div className="mt-3 flex items-center gap-2 border-t border-line pt-2.5 text-[11px] text-ink-muted">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span className="truncate">{rec.appsRemoved.join(', ')}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
