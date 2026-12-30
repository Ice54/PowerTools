import React, { useMemo, useState } from 'react';
import {
  Check,
  FileText,
  Folder,
  FolderOpen,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { LeftoverItem, LeftoverKind } from '../types';
import { formatBytes } from '../data';

interface LeftoversViewProps {
  items: LeftoverItem[];
  onToggleItem: (id: string) => void;
  onSelectMode: (mode: 'all' | 'safe' | 'none') => void;
  onCleanSelected: (permanent: boolean) => void;
  onRescan: () => void;
  onOpenPath: (path: string) => void;
  scanning: boolean;
}

export const LeftoversView: React.FC<LeftoversViewProps> = ({
  items,
  onToggleItem,
  onSelectMode,
  onCleanSelected,
  onRescan,
  onOpenPath,
  scanning,
}) => {
  const [kindFilter, setKindFilter] = useState<'all' | LeftoverKind>('all');
  const [permanent, setPermanent] = useState(false);

  const filtered = useMemo(() => {
    if (kindFilter === 'all') return items;
    return items.filter((i) => i.kind === kindFilter);
  }, [items, kindFilter]);

  const selected = useMemo(() => items.filter((i) => i.selected), [items]);
  const selectedBytes = useMemo(
    () => selected.reduce((sum, i) => sum + i.sizeBytes, 0),
    [selected]
  );

  const renderIcon = (kind: LeftoverKind) => {
    if (kind === 'registry') return <KeyRound className="h-4 w-4 text-accent-ink" />;
    if (kind === 'folder' || kind === 'cache') return <Folder className="h-4 w-4 text-ink-secondary" />;
    return <FileText className="h-4 w-4 text-ink-muted" />;
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-hover p-0.5 text-xs">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'folder', label: 'Folders' },
              { id: 'cache', label: 'Caches' },
              { id: 'registry', label: 'Registry' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setKindFilter(tab.id)}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                kindFilter === tab.id
                  ? 'bg-panel text-ink shadow-xs '
                  : 'text-ink-secondary hover:text-ink '
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onSelectMode('safe')}
            className="rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-hover"
          >
            Select Safe
          </button>
          <button
            onClick={() => onSelectMode('all')}
            className="rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-hover"
          >
            Select All
          </button>
          <button
            onClick={() => onSelectMode('none')}
            className="rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-hover"
          >
            None
          </button>
          <button
            disabled={scanning}
            onClick={onRescan}
            className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-hover disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
            Rescan
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-chrome px-4 py-2.5 text-xs sm:px-6">
        <div className="text-ink-secondary tabular-nums">
          {selected.length} of {items.length} orphaned items selected
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono font-medium text-ink">
            {formatBytes(selectedBytes)}
          </span>{' '}
          reclaimable
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 text-ink-secondary">
            <input
              type="checkbox"
              checked={permanent}
              onChange={(e) => setPermanent(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-line-control accent-red-600"
            />
            <span>Permanent delete</span>
          </label>
          <button
            disabled={selected.length === 0}
            onClick={() => onCleanSelected(permanent)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-3.5 py-1.5 text-xs font-semibold text-on-danger transition-colors hover:bg-danger-hover disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {permanent ? `Shred (${selected.length})` : `Move to Trash (${selected.length})`}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {filtered.length === 0 ? (
          <div className="flex h-72 flex-col items-center justify-center px-6 text-center">
            <ShieldCheck className="mb-3 h-7 w-7 text-emerald-500" />
            <p className="text-sm font-semibold text-ink">
              All clear — no orphaned leftovers found
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Run a rescan after uninstalling programs outside Cull.
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 border-b border-line bg-panel/95 text-[11px] font-semibold text-ink-muted backdrop-blur-sm">
              <tr>
                <th className="w-11 py-2.5 pl-6 pr-2" />
                <th className="py-2.5 pr-4">Source App</th>
                <th className="py-2.5 pr-4">Path / Registry Key</th>
                <th className="hidden py-2.5 pr-4 md:table-cell">Risk</th>
                <th className="py-2.5 pr-4 text-right">Size</th>
                <th className="w-14 py-2.5 pr-6 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => onToggleItem(item.id)}
                  className={`h-12 cursor-pointer transition-colors ${
                    item.selected
                      ? 'bg-accent-soft '
                      : 'hover:bg-hover/60 '
                  }`}
                >
                  <td className="py-2 pl-6 pr-2">
                    <div
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        item.selected
                          ? 'border-accent bg-accent text-on-accent'
                          : 'border-line-control bg-panel '
                      }`}
                    >
                      {item.selected && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>
                  </td>
                  <td className="py-2 pr-4">
                    <div className="flex items-center gap-2.5">
                      {renderIcon(item.kind)}
                      <div>
                        <div className="font-medium text-ink">
                          {item.appName}
                        </div>
                        <div className="text-[11px] capitalize text-ink-muted">
                          {item.kind}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2 pr-4">
                    <div className="max-w-md truncate font-mono text-[11px] text-ink-secondary">
                      {item.path}
                    </div>
                    {item.note && (
                      <div className="truncate text-[11px] text-ink-muted">
                        {item.note}
                      </div>
                    )}
                  </td>
                  <td className="hidden py-2 pr-4 text-xs md:table-cell">
                    <span
                      className={
                        item.risk === 'safe'
                          ? 'font-medium text-success-ink '
                          : item.risk === 'moderate'
                          ? 'font-medium text-warning-ink '
                          : 'font-medium text-danger-ink '
                      }
                    >
                      {item.risk === 'safe'
                        ? 'Safe'
                        : item.risk === 'moderate'
                        ? 'Moderate'
                        : 'Advanced'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-2 pr-4 text-right font-mono text-xs tabular-nums text-ink">
                    {formatBytes(item.sizeBytes)}
                  </td>
                  <td
                    className="py-2 pr-6 text-right"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPath(item.path);
                    }}
                  >
                    {item.kind !== 'registry' && (
                      <button
                        title="Reveal in folder"
                        className="rounded p-1.5 text-ink-muted hover:bg-active hover:text-ink"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
