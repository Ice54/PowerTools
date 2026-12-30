import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  FolderOpen,
  Info,
  Layers,
  ListPlus,
  MoreHorizontal,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { InstalledApp, ScanDepth } from '../types';
import { formatBytes, formatDate, formatLastUsed, getAppInitials } from '../data';
import { ContextMenu, ContextMenuAction } from './DesktopChrome';

type FilterTab = 'all' | 'large' | 'unused' | 'bloatware' | 'store';
type SortKey = 'name' | 'publisher' | 'sizeBytes' | 'installDate' | 'lastUsedDaysAgo';
export type RowDensity = 'comfortable' | 'compact';

interface AppsViewProps {
  apps: InstalledApp[];
  selectedIds: Set<string>;
  queuedIds: Set<string>;
  searchQuery: string;
  density: RowDensity;
  showSystem: boolean;
  scanDepth: ScanDepth;
  onSearchChange: (q: string) => void;
  onDensityChange: (d: RowDensity) => void;
  onShowSystemChange: (show: boolean) => void;
  onScanDepthChange: (depth: ScanDepth) => void;
  onToggleSelect: (id: string, rangeFrom?: string | null) => void;
  onSetSelectedIds: (ids: Set<string>) => void;
  onAddToQueue: (ids: string[]) => void;
  onRemoveFromQueue: (id: string) => void;
  onStartBatch: (apps: InstalledApp[], depth: ScanDepth, forceRemove?: boolean) => void;
  onOpenLocation: (path: string) => void;
  onCopyText: (label: string, value: string) => void;
  onFilteredCountChange?: (count: number) => void;
  loading?: boolean;
}

export const AppsView: React.FC<AppsViewProps> = ({
  apps,
  selectedIds,
  queuedIds,
  searchQuery,
  density,
  showSystem,
  scanDepth,
  onSearchChange,
  onDensityChange,
  onShowSystemChange,
  onScanDepthChange,
  onToggleSelect,
  onSetSelectedIds,
  onAddToQueue,
  onRemoveFromQueue,
  onStartBatch,
  onOpenLocation,
  onCopyText,
  onFilteredCountChange,
  loading = false,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [sortKey, setSortKey] = useState<SortKey>('sizeBytes');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [inspectorWidth, setInspectorWidth] = useState(320);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    app: InstalledApp;
  } | null>(null);
  const lastClickedRef = useRef<string | null>(null);
  const rowRefs = useRef<Map<string, HTMLTableRowElement>>(new Map());
  const optionsRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef(false);

  const counts = useMemo(() => {
    const visibleBase = showSystem ? apps : apps.filter((a) => !a.isSystem);
    return {
      all: visibleBase.length,
      large: visibleBase.filter((a) => a.sizeBytes >= 500 * 1024 * 1024).length,
      unused: visibleBase.filter((a) => a.lastUsedDaysAgo >= 90).length,
      bloatware: visibleBase.filter((a) => a.category === 'bloatware').length,
      store: visibleBase.filter((a) => a.source === 'store').length,
    };
  }, [apps, showSystem]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = apps.filter((a) => {
      if (!showSystem && a.isSystem) return false;
      if (filter === 'large' && a.sizeBytes < 500 * 1024 * 1024) return false;
      if (filter === 'unused' && a.lastUsedDaysAgo < 90) return false;
      if (filter === 'bloatware' && a.category !== 'bloatware') return false;
      if (filter === 'store' && a.source !== 'store') return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.publisher.toLowerCase().includes(q) ||
        a.version.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name' || sortKey === 'publisher' || sortKey === 'installDate') {
        cmp = a[sortKey].localeCompare(b[sortKey]);
      } else {
        cmp = a[sortKey] - b[sortKey];
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [apps, filter, showSystem, searchQuery, sortKey, sortDir]);

  useEffect(() => {
    onFilteredCountChange?.(filteredApps.length);
  }, [filteredApps.length, onFilteredCountChange]);

  useEffect(() => {
    if (!optionsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [optionsOpen]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      const next = Math.max(280, Math.min(480, window.innerWidth - e.clientX));
      setInspectorWidth(next);
    };
    const onUp = () => {
      resizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const inspectedApp = useMemo(
    () => apps.find((a) => a.id === inspectedId) ?? null,
    [apps, inspectedId]
  );

  const selectedApps = useMemo(
    () => apps.filter((a) => selectedIds.has(a.id)),
    [apps, selectedIds]
  );

  const selectedBytes = useMemo(
    () => selectedApps.reduce((sum, a) => sum + a.sizeBytes, 0),
    [selectedApps]
  );

  const allVisibleSelected =
    filteredApps.length > 0 && filteredApps.every((a) => selectedIds.has(a.id));

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'publisher' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 opacity-0 transition-opacity group-hover/th:opacity-50" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-ink" />
    ) : (
      <ArrowDown className="h-3 w-3 text-ink" />
    );
  };

  const toggleSelectAllVisible = () => {
    const next = new Set(selectedIds);
    if (allVisibleSelected) {
      filteredApps.forEach((a) => next.delete(a.id));
    } else {
      filteredApps.forEach((a) => next.add(a.id));
    }
    onSetSelectedIds(next);
  };

  const selectUnused = () => {
    const unused = filteredApps.filter((a) => a.lastUsedDaysAgo >= 90).map((a) => a.id);
    onSetSelectedIds(new Set(unused));
    setOptionsOpen(false);
  };

  const invertSelection = () => {
    const next = new Set<string>();
    filteredApps.forEach((a) => {
      if (!selectedIds.has(a.id)) next.add(a.id);
    });
    onSetSelectedIds(next);
    setOptionsOpen(false);
  };

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (filteredApps.length === 0) return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') {
      return;
    }

    const currentIdx = focusedId ? filteredApps.findIndex((a) => a.id === focusedId) : -1;

    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const targetIdx = e.key === 'Home' ? 0 : filteredApps.length - 1;
      const nextApp = filteredApps[targetIdx];
      setFocusedId(nextApp.id);
      rowRefs.current.get(nextApp.id)?.scrollIntoView({ block: 'nearest' });
      return;
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      const nextIdx =
        currentIdx === -1
          ? 0
          : Math.max(0, Math.min(filteredApps.length - 1, currentIdx + delta));
      const nextApp = filteredApps[nextIdx];
      setFocusedId(nextApp.id);
      rowRefs.current.get(nextApp.id)?.scrollIntoView({ block: 'nearest' });
      if (e.shiftKey) {
        const nextSet = new Set(selectedIds);
        if (currentIdx !== -1) nextSet.add(filteredApps[currentIdx].id);
        nextSet.add(nextApp.id);
        onSetSelectedIds(nextSet);
      }
      return;
    }

    if (e.key === ' ' && focusedId) {
      e.preventDefault();
      onToggleSelect(focusedId, e.shiftKey ? lastClickedRef.current : null);
      lastClickedRef.current = focusedId;
      return;
    }

    if (e.key === 'Enter' && focusedId) {
      e.preventDefault();
      setInspectedId((prev) => (prev === focusedId ? null : focusedId));
      return;
    }

    if (e.key === 'Escape') {
      if (optionsOpen) setOptionsOpen(false);
      else if (contextMenu) setContextMenu(null);
      else if (inspectedId) setInspectedId(null);
      return;
    }

    if ((e.key === 'Delete' || e.key === 'Backspace') && (selectedApps.length > 0 || focusedId)) {
      e.preventDefault();
      if (selectedApps.length > 0) {
        onStartBatch(selectedApps, scanDepth);
      } else if (focusedId) {
        const app = filteredApps.find((a) => a.id === focusedId);
        if (app) onStartBatch([app], scanDepth);
      }
    }
  };

  const buildContextActions = (app: InstalledApp): ContextMenuAction[] => {
    const queued = queuedIds.has(app.id);
    const checked = selectedIds.has(app.id);
    return [
      {
        id: 'inspect',
        label: inspectedId === app.id ? 'Hide Inspector' : 'Details',
        shortcut: 'Enter',
        icon: <Info className="h-3.5 w-3.5" />,
        onSelect: () => {
          setFocusedId(app.id);
          setInspectedId((prev) => (prev === app.id ? null : app.id));
        },
      },
      {
        id: 'toggle-select',
        label: checked ? 'Deselect' : 'Select',
        shortcut: 'Space',
        icon: <Check className="h-3.5 w-3.5" />,
        onSelect: () => onToggleSelect(app.id),
      },
      {
        id: 'queue',
        label: queued ? 'Remove from Queue' : 'Add to Queue',
        icon: <Layers className="h-3.5 w-3.5" />,
        onSelect: () => (queued ? onRemoveFromQueue(app.id) : onAddToQueue([app.id])),
      },
      { id: 'sep-1', label: '', separator: true },
      {
        id: 'open',
        label: 'Open Install Folder',
        icon: <FolderOpen className="h-3.5 w-3.5" />,
        onSelect: () => onOpenLocation(app.installPath),
      },
      {
        id: 'copy-path',
        label: 'Copy Path',
        icon: <Copy className="h-3.5 w-3.5" />,
        onSelect: () => onCopyText('Install path', app.installPath),
      },
      { id: 'sep-2', label: '', separator: true },
      {
        id: 'uninstall',
        label: 'Uninstall…',
        shortcut: 'Del',
        danger: true,
        icon: <Trash2 className="h-3.5 w-3.5" />,
        onSelect: () => onStartBatch([app], scanDepth),
      },
      {
        id: 'force',
        label: 'Force Remove…',
        danger: true,
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
        onSelect: () => onStartBatch([app], 'advanced', true),
      },
    ];
  };

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'large', label: 'Large', count: counts.large },
    { id: 'unused', label: 'Unused', count: counts.unused },
    { id: 'bloatware', label: 'Bundled', count: counts.bloatware },
    { id: 'store', label: 'Store', count: counts.store },
  ];

  const rowHeightClass = density === 'compact' ? 'h-9' : 'h-12';

  return (
    <div
      className="relative flex h-full min-h-0 overflow-hidden outline-none"
      onKeyDown={handleGridKeyDown}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Single clean underline-tab strip + overflow options menu */}
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line px-3 sm:px-6">
          <div role="tablist" aria-label="Application filters" className="flex h-full min-w-0 flex-1 items-center gap-3.5 overflow-x-auto sm:gap-5">
            {tabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`relative flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] transition-colors ${
                    active
                      ? 'font-medium text-ink'
                      : 'text-ink-muted hover:text-ink-secondary'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                    {tab.count}
                  </span>
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-accent" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {selectedApps.length > 0 && (
              <button
                type="button"
                onClick={() => onStartBatch(selectedApps, scanDepth)}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-danger px-2.5 text-xs font-medium text-on-danger transition-colors hover:bg-danger-hover"
              >
                Uninstall {selectedApps.length}
              </button>
            )}

            <div className="relative" ref={optionsRef}>
              <button
                type="button"
                onClick={() => setOptionsOpen((v) => !v)}
                aria-label="List options"
                aria-expanded={optionsOpen}
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {optionsOpen && (
                <div className="absolute right-0 top-9 z-40 w-52 rounded-lg border border-line-control bg-elevated p-1.5 shadow-lg text-xs">
                  <button
                    type="button"
                    onClick={selectUnused}
                    className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-ink hover:bg-hover"
                  >
                    Select unused (90d+)
                  </button>
                  <button
                    type="button"
                    onClick={invertSelection}
                    className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-ink hover:bg-hover"
                  >
                    Invert selection
                  </button>
                  <div className="my-1 h-px bg-line" />
                  <button
                    type="button"
                    onClick={() => {
                      onShowSystemChange(!showSystem);
                      setOptionsOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-ink hover:bg-hover"
                  >
                    <span>Show system apps</span>
                    {showSystem && <Check className="h-3.5 w-3.5 text-ink" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDensityChange(density === 'compact' ? 'comfortable' : 'compact');
                      setOptionsOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-ink hover:bg-hover"
                  >
                    <span>Compact rows</span>
                    {density === 'compact' && <Check className="h-3.5 w-3.5 text-ink" />}
                  </button>
                  <div className="my-1 h-px bg-line" />
                  <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                    Leftover scan
                  </div>
                  {(['safe', 'moderate', 'advanced'] as ScanDepth[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        onScanDepthChange(d);
                        setOptionsOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left capitalize text-ink hover:bg-hover"
                    >
                      <span>{d}</span>
                      {scanDepth === d && <Check className="h-3.5 w-3.5 text-ink" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean, airy table */}
        <div
          className="scroll-safe-table min-h-0 flex-1 overflow-auto pb-20"
          tabIndex={0}
          aria-label="Installed applications table"
        >
          {loading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-md bg-hover" />
              ))}
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center px-6 text-center">
              <Search className="mb-3 h-5 w-5 text-ink-muted" />
              <p className="text-sm font-medium text-ink">No matching apps</p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  onSearchChange('');
                }}
                className="mt-3 text-xs font-medium text-ink underline underline-offset-4 hover:opacity-75"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-line bg-canvas text-[11px] font-medium text-ink-muted">
                <tr>
                  <th className="w-10 py-2.5 pl-3 pr-1 sm:w-14 sm:pl-6 sm:pr-2">
                    <button
                      type="button"
                      onClick={toggleSelectAllVisible}
                      aria-label={allVisibleSelected ? 'Deselect all' : 'Select all'}
                      className="flex h-6 w-6 items-center justify-center rounded hover:bg-hover"
                    >
                      <span
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border transition-colors ${
                          allVisibleSelected
                            ? 'border-accent bg-accent text-on-accent'
                            : 'border-line-control bg-transparent'
                        }`}
                      >
                        {allVisibleSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                    </button>
                  </th>
                  <th className="group/th py-2.5 pr-3 sm:pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-ink"
                    >
                      Name {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="group/th hidden py-2.5 pr-4 lg:table-cell">
                    <button
                      type="button"
                      onClick={() => toggleSort('publisher')}
                      className="inline-flex items-center gap-1 hover:text-ink"
                    >
                      Publisher {renderSortIcon('publisher')}
                    </button>
                  </th>
                  <th className="group/th hidden py-2.5 pr-4 sm:table-cell">
                    <button
                      type="button"
                      onClick={() => toggleSort('lastUsedDaysAgo')}
                      className="inline-flex items-center gap-1 hover:text-ink"
                    >
                      Last used {renderSortIcon('lastUsedDaysAgo')}
                    </button>
                  </th>
                  <th className="group/th py-2.5 pr-2 text-right sm:pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('sizeBytes')}
                      className="inline-flex items-center justify-end gap-1 hover:text-ink"
                    >
                      Size {renderSortIcon('sizeBytes')}
                    </button>
                  </th>
                  <th className="w-16 py-2.5 pr-3 text-right sm:w-20 sm:pr-6" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredApps.map((app) => {
                  const checked = selectedIds.has(app.id);
                  const queued = queuedIds.has(app.id);
                  const active = inspectedId === app.id;
                  const focused = focusedId === app.id;
                  return (
                    <tr
                      key={app.id}
                      ref={(el) => {
                        if (el) rowRefs.current.set(app.id, el);
                        else rowRefs.current.delete(app.id);
                      }}
                      aria-selected={checked}
                      onClick={() => {
                        setFocusedId(app.id);
                        setInspectedId(active ? null : app.id);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setFocusedId(app.id);
                        setContextMenu({ x: e.clientX, y: e.clientY, app });
                      }}
                      className={`group cursor-pointer transition-colors ${rowHeightClass} ${
                        focused ? 'ring-1 ring-inset ring-line-strong' : ''
                      } ${
                        checked
                          ? 'bg-accent-soft'
                          : active
                          ? 'bg-hover'
                          : 'hover:bg-hover/65'
                      }`}
                    >
                      <td
                        className="pl-3 pr-1 sm:pl-6 sm:pr-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedId(app.id);
                          onToggleSelect(app.id, e.shiftKey ? lastClickedRef.current : null);
                          lastClickedRef.current = app.id;
                        }}
                      >
                        <button
                          type="button"
                          aria-label={`Select ${app.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded hover:bg-active"
                        >
                          <span
                            className={`flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border transition-colors ${
                              checked
                                ? 'border-accent bg-accent text-on-accent'
                                : 'border-line-control bg-transparent group-hover:border-ink-muted'
                            }`}
                          >
                            {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </span>
                        </button>
                      </td>
                      <td className="max-w-0 py-1.5 pr-3 sm:max-w-none sm:pr-4">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div
                            className={`flex shrink-0 items-center justify-center rounded-md border border-line bg-chrome font-medium text-ink-secondary ${
                              density === 'compact' ? 'h-5 w-5 text-[9px]' : 'h-7 w-7 text-[10px]'
                            }`}
                          >
                            {getAppInitials(app.name)}
                          </div>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium text-ink">{app.name}</span>
                            {queued && (
                              <span className="shrink-0 text-[11px] text-ink-muted">
                                Queued
                              </span>
                            )}
                            {app.isSystem && (
                              <span className="shrink-0 text-[11px] text-warning-ink">
                                System
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="hidden truncate py-1.5 pr-4 text-xs text-ink-muted lg:table-cell">
                        {app.publisher}
                      </td>
                      <td className="hidden whitespace-nowrap py-1.5 pr-4 text-xs tabular-nums sm:table-cell">
                        <span
                          className={
                            app.lastUsedDaysAgo >= 120
                              ? 'text-warning-ink'
                              : 'text-ink-muted'
                          }
                        >
                          {formatLastUsed(app.lastUsedDaysAgo)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-1.5 pr-2 text-right font-mono text-xs tabular-nums text-ink sm:pr-4">
                        {formatBytes(app.sizeBytes)}
                      </td>
                      <td className="py-1 pr-3 text-right sm:pr-6" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-0.5 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={() =>
                              queued ? onRemoveFromQueue(app.id) : onAddToQueue([app.id])
                            }
                            aria-label={queued ? `Remove ${app.name} from queue` : `Queue ${app.name}`}
                            title={queued ? 'Remove from queue' : 'Add to queue'}
                            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                              queued
                                ? 'text-ink hover:bg-active'
                                : 'text-ink-muted hover:bg-active hover:text-ink'
                            }`}
                          >
                            <ListPlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartBatch([app], scanDepth)}
                            aria-label={`Uninstall ${app.name}`}
                            title="Uninstall"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger-ink"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Minimal floating batch bar (visible only when items are selected) */}
        {selectedIds.size > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-3 sm:px-6">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-line-control bg-elevated px-3.5 py-2 shadow-lg">
              <span className="pr-1 text-xs font-medium text-ink tabular-nums">
                {selectedIds.size} selected
              </span>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                {formatBytes(selectedBytes)}
              </span>

              <div className="mx-1 h-4 w-px bg-line" />

              <button
                type="button"
                onClick={() => onAddToQueue(selectedApps.map((a) => a.id))}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line-control px-2.5 text-xs font-medium text-ink transition-colors hover:bg-hover"
              >
                Queue
              </button>

              <button
                type="button"
                onClick={() => onStartBatch(selectedApps, scanDepth)}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-danger px-3 text-xs font-medium text-on-danger transition-colors hover:bg-danger-hover"
              >
                Uninstall
              </button>

              <button
                type="button"
                onClick={() => onSetSelectedIds(new Set())}
                aria-label="Clear selection"
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quiet Inspector Side Drawer (overlay sheet on narrow screens, resizable column on md+) */}
      {inspectedApp && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize details pane"
            onDoubleClick={() => setInspectorWidth(320)}
            onMouseDown={() => {
              resizingRef.current = true;
              document.body.style.cursor = 'col-resize';
              document.body.style.userSelect = 'none';
            }}
            className="hidden w-px shrink-0 cursor-col-resize bg-line transition-colors hover:bg-ink-muted md:block"
          />
          <aside
            style={{ '--inspector-w': `${inspectorWidth}px` } as React.CSSProperties}
            className="fixed inset-y-0 right-0 z-30 flex w-full max-w-sm shrink-0 flex-col border-l border-line bg-panel shadow-2xl md:static md:w-[var(--inspector-w)] md:max-w-none md:border-l-0 md:shadow-none"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-chrome text-xs font-semibold text-ink-secondary">
                  {getAppInitials(inspectedApp.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-ink">
                    {inspectedApp.name}
                  </h3>
                  <p className="truncate text-xs text-ink-muted">
                    {inspectedApp.publisher}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedId(null)}
                aria-label="Close details"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-auto p-5 text-xs">
              <dl className="grid grid-cols-2 gap-y-4 border-b border-line pb-5">
                <div>
                  <dt className="text-ink-muted">Size</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-ink">
                    {formatBytes(inspectedApp.sizeBytes)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Leftovers</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-ink">
                    {inspectedApp.estimatedLeftovers}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Version</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-ink">
                    {inspectedApp.version}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Last used</dt>
                  <dd className="mt-0.5 tabular-nums text-ink">
                    {formatLastUsed(inspectedApp.lastUsedDaysAgo)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Installed</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-ink">
                    {formatDate(inspectedApp.installDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Source</dt>
                  <dd className="mt-0.5 uppercase text-ink">
                    {inspectedApp.packageManager
                      ? inspectedApp.packageManager.toUpperCase()
                      : inspectedApp.source}
                  </dd>
                </div>
              </dl>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-ink-muted">
                  <span>Location</span>
                  <button
                    type="button"
                    onClick={() => onCopyText('Install path', inspectedApp.installPath)}
                    className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] hover:bg-hover hover:text-ink"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <div className="break-all rounded-md border border-line bg-canvas p-2.5 font-mono text-[11px] leading-relaxed text-ink-secondary">
                  {inspectedApp.installPath || 'Not reported by OS'}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-ink-muted">
                  <span>Uninstall command</span>
                  <button
                    type="button"
                    onClick={() => onCopyText('Uninstall command', inspectedApp.uninstallCommand)}
                    className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] hover:bg-hover hover:text-ink"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <div className="break-all rounded-md border border-line bg-canvas p-2.5 font-mono text-[11px] leading-relaxed text-ink-secondary">
                  {inspectedApp.uninstallCommand || 'Use Force Remove'}
                </div>
              </div>

              {inspectedApp.isSystem && (
                <div className="flex items-start gap-2 rounded-md border border-warning bg-warning-soft p-3 text-warning-ink">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>System component. Removing it may affect OS features.</span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-line p-5">
              <button
                type="button"
                onClick={() => onStartBatch([inspectedApp], scanDepth)}
                className="flex h-8 w-full items-center justify-center gap-2 rounded-md bg-danger px-3 text-xs font-medium text-on-danger transition-colors hover:bg-danger-hover"
              >
                Uninstall
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onStartBatch([inspectedApp], 'advanced', true)}
                  className="flex h-8 items-center justify-center rounded-md border border-line-control px-2 text-xs font-medium text-ink transition-colors hover:bg-hover"
                >
                  Force remove
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLocation(inspectedApp.installPath)}
                  className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-line-control px-2 text-xs font-medium text-ink transition-colors hover:bg-hover"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Reveal
                </button>
              </div>
            </div>
          </aside>
        </>
      )}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          actions={buildContextActions(contextMenu.app)}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
};
