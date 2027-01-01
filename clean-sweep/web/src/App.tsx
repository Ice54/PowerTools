import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  FolderSearch,
  History,
  Layers,
  Menu,
  Power,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppearanceMode,
  AppSettings,
  BatchPreset,
  HistoryRecord,
  InstalledApp,
  InstallSnapshot,
  JunkGroup,
  LeftoverItem,
  NavSection,
  RunningProcess,
  ScanDepth,
  SnapshotDiffResult,
  StartupItem,
} from './types';
import {
  DEFAULT_PRESETS,
  INITIAL_APPS,
  INITIAL_JUNK_GROUPS,
  INITIAL_ORPHAN_LEFTOVERS,
  INITIAL_PROCESSES,
  INITIAL_SNAPSHOTS,
  INITIAL_STARTUP_ITEMS,
  formatBytes,
} from './data';
import { AppsView } from './components/AppsView';
import { BatchWizard } from './components/BatchWizard';
import { QueueView } from './components/QueueView';
import { LeftoversView } from './components/LeftoversView';
import { MonitorView } from './components/MonitorView';
import {
  HistoryView,
  HunterView,
  JunkView,
  StartupView,
} from './components/SecondaryViews';
import { ConfirmDialog, ConfirmDialogProps } from './components/DesktopChrome';
import { DEFAULT_KEYBINDINGS, DEFAULT_SETTINGS, SettingsView } from './components/SettingsView';

const STORAGE_SETTINGS = 'cleansweep_settings_v6';
const STORAGE_HISTORY = 'cleansweep_history_v1';
const STORAGE_PRESETS = 'cleansweep_presets_v1';
const STORAGE_LAST_SECTION = 'cleansweep_last_section_v1';

function appearanceFromSuiteTheme(suiteTheme?: string): AppearanceMode | null {
  const id = String(suiteTheme || '').trim().toLowerCase();
  if (id === 'powertools-obsidian' || id === 'obsidian') return 'dark';
  if (id === 'powertools-alabaster' || id === 'alabaster') return 'light';
  return null;
}

interface WizardState {
  apps: InstalledApp[];
  depth: ScanDepth;
  forceRemove: boolean;
}

interface UndoEntry {
  label: string;
  restore: () => void;
}

interface ToastState {
  message: string;
  canUndo?: boolean;
}

function eventMatchesShortcut(e: KeyboardEvent, combo: string): boolean {
  if (!combo) return false;
  const parts = combo.split('+').map((p) => p.trim().toLowerCase());
  const wantCtrl = parts.includes('ctrl') || parts.includes('cmd');
  const wantShift = parts.includes('shift');
  const wantAlt = parts.includes('alt');
  const mainKey = parts.find((p) => !['ctrl', 'cmd', 'shift', 'alt'].includes(p)) || '';
  const hasCtrl = e.ctrlKey || e.metaKey;
  if (hasCtrl !== wantCtrl || e.shiftKey !== wantShift || e.altKey !== wantAlt) return false;
  const pressed = e.key === ' ' ? 'space' : e.key.toLowerCase();
  return pressed === mainKey;
}

export default function App() {
  const isDesktop = typeof window !== 'undefined' && Boolean(window.cleanSweepAPI?.isDesktop);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        const validAccents = ['slate', 'crimson', 'plum', 'mono'];
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          accent: validAccents.includes(String(parsed.accent))
            ? (parsed.accent as AppSettings['accent'])
            : 'slate',
          keybindings: { ...DEFAULT_KEYBINDINGS, ...(parsed.keybindings || {}) },
        };
      }
    } catch {
      // fallback to defaults
    }
    const suiteAppearance = appearanceFromSuiteTheme(window.cleanSweepAPI?.suiteTheme);
    return suiteAppearance ? { ...DEFAULT_SETTINGS, appearance: suiteAppearance } : DEFAULT_SETTINGS;
  });

  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );
  const effectiveDark =
    settings.appearance === 'system' ? systemDark : settings.appearance === 'dark';

  const [showSystem, setShowSystem] = useState(false);
  const [scanDepth, setScanDepth] = useState<ScanDepth>(settings.defaultScanDepth);
  const [section, setSection] = useState<NavSection>(() => {
    if (!settings.restoreLastSession) return 'apps';
    const saved = localStorage.getItem(STORAGE_LAST_SECTION) as NavSection | null;
    const valid: NavSection[] = [
      'apps',
      'queue',
      'leftovers',
      'monitor',
      'startup',
      'junk',
      'hunter',
      'history',
      'settings',
    ];
    return saved && valid.includes(saved) ? saved : 'apps';
  });
  const [updatesSignal, setUpdatesSignal] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingApps, setLoadingApps] = useState(isDesktop);

  const [apps, setApps] = useState<InstalledApp[]>(isDesktop ? [] : INITIAL_APPS);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [queuedOrder, setQueuedOrder] = useState<string[]>([]);
  const [leftovers, setLeftovers] = useState<LeftoverItem[]>(
    isDesktop ? [] : INITIAL_ORPHAN_LEFTOVERS
  );
  const [startupItems, setStartupItems] = useState<StartupItem[]>(
    isDesktop ? [] : INITIAL_STARTUP_ITEMS
  );
  const [junkGroups, setJunkGroups] = useState<JunkGroup[]>(
    isDesktop ? [] : INITIAL_JUNK_GROUPS
  );
  const [snapshots, setSnapshots] = useState<InstallSnapshot[]>(() => {
    if (isDesktop) return [];
    try {
      const raw = localStorage.getItem('cleansweep_snapshots_v1');
      return raw ? (JSON.parse(raw) as InstallSnapshot[]) : INITIAL_SNAPSHOTS;
    } catch {
      return INITIAL_SNAPSHOTS;
    }
  });
  const [diffResult, setDiffResult] = useState<SnapshotDiffResult | null>(null);
  const [monitorBusy, setMonitorBusy] = useState(false);
  const [processes, setProcesses] = useState<RunningProcess[]>(
    isDesktop ? [] : INITIAL_PROCESSES
  );
  const [scanningLeftovers, setScanningLeftovers] = useState(false);
  const [scanningJunk, setScanningJunk] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [floatingCrosshairPreview, setFloatingCrosshairPreview] = useState(false);

  const [presets, setPresets] = useState<BatchPreset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PRESETS);
      return raw ? JSON.parse(raw) : DEFAULT_PRESETS;
    } catch {
      return DEFAULT_PRESETS;
    }
  });

  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [wizard, setWizard] = useState<WizardState | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmDialogProps | null>(null);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.defaultScanDepth) setScanDepth(patch.defaultScanDepth);
      return next;
    });
  }, []);

  const showToast = useCallback((message: string, undo?: UndoEntry) => {
    if (undo) setUndoEntry(undo);
    setToast({ message, canUndo: Boolean(undo) });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const performUndo = useCallback(() => {
    if (!undoEntry) return;
    undoEntry.restore();
    const label = undoEntry.label;
    setUndoEntry(null);
    setToast({ message: `Undid: ${label}` });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, [undoEntry]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const api = window.cleanSweepAPI;
    const unsub = api?.onOpenUpdates?.(() => {
      setSection('settings');
      setUpdatesSignal((value) => value + 1);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', effectiveDark);
    root.setAttribute('data-accent', settings.accent);
    root.setAttribute('data-contrast', settings.highContrast ? 'high' : 'normal');
    root.setAttribute('data-motion', settings.reducedMotion ? 'reduced' : 'normal');
    root.setAttribute('data-dwc', settings.differentiateWithoutColor ? 'on' : 'off');
    root.style.fontSize = `${settings.fontScale}%`;
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
  }, [settings, effectiveDark]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LAST_SECTION, section);
  }, [section]);

  useEffect(() => {
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PRESETS, JSON.stringify(presets));
  }, [presets]);

  useEffect(() => {
    if (!isDesktop) {
      localStorage.setItem('cleansweep_snapshots_v1', JSON.stringify(snapshots));
    }
  }, [snapshots, isDesktop]);

  const loadDesktopData = useCallback(async () => {
    const api = window.cleanSweepAPI;
    if (!api) return;
    setLoadingApps(true);
    try {
      const [appRes, suRes, junkRes, procRes, snapRes] = await Promise.all([
        api.listInstalledApps(),
        api.listStartupItems(),
        api.scanJunk(),
        api.listRunningProcesses(),
        api.listSnapshots(),
      ]);
      if (Array.isArray(appRes)) setApps(appRes);
      if (Array.isArray(suRes)) setStartupItems(suRes);
      if (Array.isArray(junkRes)) setJunkGroups(junkRes);
      if (Array.isArray(procRes)) setProcesses(procRes);
      if (Array.isArray(snapRes)) setSnapshots(snapRes);
    } finally {
      setLoadingApps(false);
    }
  }, []);

  useEffect(() => {
    if (isDesktop) loadDesktopData();
  }, [isDesktop, loadDesktopData]);

  const openTargetPathInWizard = useCallback(
    (rawPath: string) => {
      const trimmed = rawPath.trim().replace(/[\\/]+$/, '');
      if (!trimmed) return;
      const lower = trimmed.toLowerCase();
      const base = trimmed.split(/[\\/]/).pop() || trimmed;
      const cleanName = base.replace(/\.(exe|app|lnk|desktop|msi|dmg)$/i, '') || base;

      const matched = apps.find((a) => {
        const inst = a.installPath?.trim().replace(/[\\/]+$/, '').toLowerCase();
        if (inst && (lower.includes(inst) || inst.includes(lower))) return true;
        return a.name.toLowerCase() === cleanName.toLowerCase();
      });

      if (matched) {
        setWizard({ apps: [matched], depth: 'advanced', forceRemove: true });
        return;
      }

      const synthetic: InstalledApp = {
        id: `dropped-${Date.now()}`,
        name: cleanName,
        publisher: 'Dropped target',
        version: '—',
        sizeBytes: 0,
        installDate: new Date().toISOString().slice(0, 10),
        lastUsedDaysAgo: -1,
        installPath: trimmed,
        uninstallCommand: '',
        quietUninstallCommand: '',
        source: 'win32',
        category: 'desktop',
        isSystem: false,
        estimatedLeftovers: 0,
      };
      setWizard({ apps: [synthetic], depth: 'advanced', forceRemove: true });
    },
    [apps]
  );

  // Global drag-and-drop onto the window to inspect & uninstall any app/folder/executable
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Boolean(e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files'));

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setDragActive(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDragActive(false);
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setDragActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      const targetPath = window.cleanSweepAPI?.getPathForFile?.(file) || file.name;
      openTargetPathInWizard(targetPath);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [openTargetPathInWizard]);

  // Listen for target paths sent from the floating desktop Hunter crosshair window
  useEffect(() => {
    const unsubscribe = window.cleanSweepAPI?.onHunterPicked?.((filePath) => {
      if (filePath) openTargetPathInWizard(filePath);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [openTargetPathInWizard]);

  const handleResetDemo = useCallback(() => {
    setApps(INITIAL_APPS);
    setLeftovers(INITIAL_ORPHAN_LEFTOVERS);
    setStartupItems(INITIAL_STARTUP_ITEMS);
    setJunkGroups(INITIAL_JUNK_GROUPS);
    setSnapshots(INITIAL_SNAPSHOTS);
    setDiffResult(null);
    setProcesses(INITIAL_PROCESSES);
    setSelectedIds(new Set());
    setQueuedOrder([]);
    setUndoEntry(null);
    showToast('List refreshed');
  }, [showToast]);

  useEffect(() => {
    const navOrder: NavSection[] = [
      'apps',
      'queue',
      'leftovers',
      'monitor',
      'startup',
      'junk',
      'hunter',
      'history',
      'settings',
    ];

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
      const kb = settings.keybindings;

      if (eventMatchesShortcut(e, kb.settings)) {
        e.preventDefault();
        setSection((prev) => (prev === 'settings' ? 'apps' : 'settings'));
        return;
      }

      if (eventMatchesShortcut(e, kb.search)) {
        e.preventDefault();
        setSection('apps');
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (eventMatchesShortcut(e, kb.undo) && !inInput && undoEntry) {
        e.preventDefault();
        performUndo();
        return;
      }

      if (eventMatchesShortcut(e, kb.selectAll) && !inInput && section === 'apps' && !wizard && !confirmState) {
        e.preventDefault();
        setSelectedIds(new Set(apps.filter((a) => showSystem || !a.isSystem).map((a) => a.id)));
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a' && !inInput) {
        e.preventDefault();
        const prev = new Set(selectedIds);
        setSelectedIds(new Set());
        if (prev.size > 0) {
          showToast('Selection cleared', {
            label: 'Clear selection',
            restore: () => setSelectedIds(prev),
          });
        }
        return;
      }

      if (eventMatchesShortcut(e, kb.refresh) && !inInput && isDesktop) {
        e.preventDefault();
        loadDesktopData();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        setSection(navOrder[Number(e.key) - 1]);
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    settings.keybindings,
    apps,
    showSystem,
    section,
    selectedIds,
    wizard,
    confirmState,
    undoEntry,
    performUndo,
    showToast,
    isDesktop,
    loadDesktopData,
  ]);

  const queuedIds = useMemo(() => new Set(queuedOrder), [queuedOrder]);
  const queuedApps = useMemo(
    () => queuedOrder.map((id) => apps.find((a) => a.id === id)).filter(Boolean) as InstalledApp[],
    [queuedOrder, apps]
  );

  const handleToggleSelect = (id: string, rangeFrom?: string | null) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (rangeFrom) {
        const idxA = apps.findIndex((a) => a.id === rangeFrom);
        const idxB = apps.findIndex((a) => a.id === id);
        if (idxA !== -1 && idxB !== -1) {
          const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          for (let i = start; i <= end; i++) next.add(apps[i].id);
          return next;
        }
      }
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddToQueue = (ids: string[]) => {
    const prevQueue = [...queuedOrder];
    const next = [...queuedOrder];
    let added = 0;
    ids.forEach((id) => {
      if (!next.includes(id)) {
        next.push(id);
        added++;
      }
    });
    if (added === 0) {
      showToast('Already in queue');
      return;
    }
    setQueuedOrder(next);
    showToast(`Added ${added} to queue`, {
      label: `Add ${added} to queue`,
      restore: () => setQueuedOrder(prevQueue),
    });
  };

  const handleRemoveFromQueue = (id: string) => {
    const prevQueue = [...queuedOrder];
    const appName = apps.find((a) => a.id === id)?.name || 'app';
    setQueuedOrder((prev) => prev.filter((item) => item !== id));
    showToast(`Removed ${appName}`, {
      label: `Remove ${appName}`,
      restore: () => setQueuedOrder(prevQueue),
    });
  };

  const handleWizardComplete = (record: HistoryRecord, removedIds: string[]) => {
    const prevApps = [...apps];
    const prevSelected = new Set(selectedIds);
    const prevQueue = [...queuedOrder];
    setHistory((prev) => [record, ...prev]);

    if (removedIds.length > 0) {
      const removedSet = new Set(removedIds);
      setApps((prev) => prev.filter((a) => !removedSet.has(a.id)));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        removedIds.forEach((id) => next.delete(id));
        return next;
      });
      setQueuedOrder((prev) => prev.filter((id) => !removedSet.has(id)));
    }

    if (settings.notificationsEnabled && settings.notifyBatchDone) {
      if (!isDesktop && removedIds.length > 0) {
        showToast(`${record.title} (${formatBytes(record.freedBytes)})`, {
          label: record.title,
          restore: () => {
            setApps(prevApps);
            setSelectedIds(prevSelected);
            setQueuedOrder(prevQueue);
            setHistory((prev) => prev.map((r) => (r.id === record.id ? { ...r, restored: true } : r)));
          },
        });
      } else {
        showToast(`${record.title} (${formatBytes(record.freedBytes)})`);
      }
    }
  };

  const handleOpenPath = (targetPath: string) => {
    if (window.cleanSweepAPI) window.cleanSweepAPI.openPath(targetPath);
    else showToast(targetPath);
  };

  const handleCopyText = (label: string, value: string) => {
    navigator.clipboard?.writeText(value);
    showToast(`${label} copied`);
  };

  const executeCleanLeftovers = async (permanent: boolean) => {
    const chosen = leftovers.filter((i) => i.selected);
    if (!chosen.length) return;
    const prevLeftovers = [...leftovers];
    const okIds = new Set(chosen.map((c) => c.id));
    let firstError = '';
    let failedCount = 0;

    if (window.cleanSweepAPI) {
      let results: { id: string; ok: boolean; error?: string }[];
      try {
        results = await window.cleanSweepAPI.deleteLeftovers({ items: chosen, permanent });
      } catch (err) {
        showToast((err as Error)?.message || 'Could not delete leftovers');
        return;
      }
      if (!Array.isArray(results)) {
        showToast('Could not delete leftovers');
        return;
      }
      okIds.clear();
      results.forEach((r) => {
        if (r.ok) okIds.add(r.id);
      });
      const failed = results.filter((r) => !r.ok);
      failedCount = failed.length;
      if (failed.length) firstError = failed[0].error || 'Could not delete this item.';
    }

    const succeeded = chosen.filter((c) => okIds.has(c.id));
    if (!succeeded.length) {
      showToast(firstError || 'Could not delete the selected leftovers');
      return;
    }

    const freed = succeeded.reduce((s, c) => s + c.sizeBytes, 0);
    const recId = `hist-${Date.now()}`;
    setLeftovers((prev) => prev.filter((i) => !okIds.has(i.id)));
    setHistory((prev) => [
      {
        id: recId,
        timestamp: Date.now(),
        action: 'leftover-clean',
        title:
          failedCount > 0
            ? `Cleaned ${succeeded.length} of ${chosen.length} leftovers`
            : `Cleaned ${succeeded.length} leftovers`,
        appsRemoved: [],
        leftoversRemoved: succeeded.length,
        freedBytes: freed,
        mode: permanent ? 'permanent' : 'trash',
        depth: scanDepth,
      },
      ...prev,
    ]);
    const toastMessage =
      failedCount > 0
        ? `Cleaned ${succeeded.length} of ${chosen.length} leftovers (${formatBytes(freed)}). ${failedCount} failed${firstError ? `: ${firstError}` : ''}`
        : `Cleaned ${succeeded.length} leftovers (${formatBytes(freed)})`;
    showToast(
      toastMessage,
      !permanent && !isDesktop
        ? {
            label: 'Clean leftovers',
            restore: () => {
              setLeftovers(prevLeftovers);
              setHistory((prev) => prev.map((r) => (r.id === recId ? { ...r, restored: true } : r)));
            },
          }
        : undefined
    );
  };

  const handleCleanLeftovers = (permanent: boolean) => {
    const chosen = leftovers.filter((i) => i.selected);
    if (!chosen.length) return;
    if (permanent) {
      setConfirmState({
        title: `Delete ${chosen.length} leftovers permanently?`,
        description: 'These items will bypass Trash and cannot be recovered.',
        confirmLabel: 'Delete permanently',
        danger: true,
        onCancel: () => setConfirmState(null),
        onConfirm: () => {
          setConfirmState(null);
          executeCleanLeftovers(true);
        },
      });
      return;
    }
    executeCleanLeftovers(false);
  };

  const handleRescanLeftovers = async () => {
    setScanningLeftovers(true);
    if (window.cleanSweepAPI) {
      const res = await window.cleanSweepAPI.scanLeftovers({
        apps,
        depth: scanDepth,
        orphansOnly: true,
      });
      if (Array.isArray(res)) setLeftovers(res);
      else showToast(res?.error || 'Could not scan leftovers');
    } else {
      await new Promise((r) => setTimeout(r, 400));
      setLeftovers(INITIAL_ORPHAN_LEFTOVERS);
    }
    setScanningLeftovers(false);
    showToast('Orphaned leftovers updated');
  };

  const applyStartupToggle = async (target: StartupItem, desiredEnabled: boolean) => {
    const prevEnabled = target.enabled;
    const prevLocation = target.location;
    setStartupItems((prev) =>
      prev.map((s) => (s.id === target.id ? { ...s, enabled: desiredEnabled } : s))
    );
    let nextLocation = prevLocation;
    if (window.cleanSweepAPI) {
      const res = await window.cleanSweepAPI.toggleStartupItem({
        item: target,
        enabled: desiredEnabled,
      });
      if (!res?.ok) {
        setStartupItems((prev) =>
          prev.map((s) =>
            s.id === target.id ? { ...s, enabled: prevEnabled, location: prevLocation } : s
          )
        );
        showToast(res?.error || `Could not update ${target.name}`);
        return;
      }
      if (res.location) {
        nextLocation = res.location;
        setStartupItems((prev) =>
          prev.map((s) => (s.id === target.id ? { ...s, location: nextLocation } : s))
        );
      }
    }
    const updatedTarget: StartupItem = { ...target, enabled: desiredEnabled, location: nextLocation };
    const undoAction = {
      label: `Toggle ${target.name}`,
      restore: () => {
        applyStartupToggle(updatedTarget, prevEnabled);
      },
    };
    if (settings.notificationsEnabled && settings.notifyStartupChange) {
      showToast(`${target.name} ${desiredEnabled ? 'enabled' : 'disabled'}`, undoAction);
    } else {
      setUndoEntry(undoAction);
    }
  };

  const handleToggleStartup = (id: string) => {
    const target = startupItems.find((s) => s.id === id);
    if (!target) return;
    applyStartupToggle(target, !target.enabled);
  };

  const handleRemoveStartup = (id: string) => {
    const prevList = [...startupItems];
    const target = startupItems.find((s) => s.id === id);
    setStartupItems((prev) => prev.filter((s) => s.id !== id));
    showToast(`Removed ${target?.name || 'entry'}`, {
      label: 'Remove startup entry',
      restore: () => setStartupItems(prevList),
    });
  };

  const handleCleanJunk = async () => {
    const chosen = junkGroups.filter((g) => g.selected && g.sizeBytes > 0);
    if (!chosen.length) return;
    const prevGroups = [...junkGroups];
    let results: { path: string; ok: boolean; cleaned: number; failed: number; error?: string }[] =
      chosen.map((c) => ({ path: c.path, ok: true, cleaned: c.fileCount, failed: 0 }));

    if (window.cleanSweepAPI) {
      try {
        const res = await window.cleanSweepAPI.cleanJunk(chosen.map((c) => c.path));
        if (!res || typeof res !== 'object' || !Array.isArray(res.results)) {
          showToast('Junk cleanup failed: unexpected response from the desktop process.');
          return;
        }
        results = res.results;
      } catch (err) {
        showToast((err as Error)?.message || 'Junk cleanup failed.');
        return;
      }
    }

    const succeededPaths = new Set(results.filter((r) => r.ok).map((r) => r.path));
    const succeededChosen = chosen.filter((c) => succeededPaths.has(c.path));
    const failedResults = results.filter((r) => !r.ok);

    if (!succeededChosen.length) {
      const firstError = failedResults[0]?.error || 'Could not delete the selected junk files.';
      showToast(firstError);
      return;
    }

    const freed = succeededChosen.reduce((s, c) => s + c.sizeBytes, 0);
    const removedFiles = succeededChosen.reduce((s, c) => s + c.fileCount, 0);
    const recId = `hist-${Date.now()}`;
    setJunkGroups((prev) =>
      prev.map((g) => {
        if (!g.selected) return g;
        return succeededPaths.has(g.path)
          ? { ...g, sizeBytes: 0, fileCount: 0, selected: false }
          : g;
      })
    );
    setHistory((prev) => [
      {
        id: recId,
        timestamp: Date.now(),
        action: 'junk-clean',
        title:
          failedResults.length > 0
            ? `Cleared ${succeededChosen.length} of ${chosen.length} junk categories`
            : `Cleared ${succeededChosen.length} junk categories`,
        appsRemoved: [],
        leftoversRemoved: removedFiles,
        freedBytes: freed,
        mode: 'trash',
        depth: 'safe',
      },
      ...prev,
    ]);
    const firstError = failedResults[0]?.error || '';
    const toastText =
      failedResults.length > 0
        ? `Cleared ${succeededChosen.length} of ${chosen.length} junk categories (${formatBytes(freed)}). ${failedResults.length} failed${firstError ? `: ${firstError}` : ''}`
        : `Cleared ${formatBytes(freed)}`;
    showToast(
      toastText,
      !isDesktop
        ? {
            label: 'Clear junk',
            restore: () => {
              setJunkGroups(prevGroups);
              setHistory((prev) => prev.map((r) => (r.id === recId ? { ...r, restored: true } : r)));
            },
          }
        : undefined
    );
  };

  const handleRescanJunk = async () => {
    setScanningJunk(true);
    if (window.cleanSweepAPI) {
      const res = await window.cleanSweepAPI.scanJunk();
      if (Array.isArray(res)) setJunkGroups(res);
    } else {
      await new Promise((r) => setTimeout(r, 380));
      setJunkGroups(INITIAL_JUNK_GROUPS);
    }
    setScanningJunk(false);
    showToast('Junk scan updated');
  };

  const handleTakeSnapshot = async (name: string) => {
    setMonitorBusy(true);
    try {
      if (window.cleanSweepAPI) {
        const res = await window.cleanSweepAPI.takeSnapshot(name || undefined);
        if ('error' in res) {
          showToast(res.error);
          return;
        }
        setSnapshots((prev) => [res, ...prev]);
        showToast(`Snapshot "${res.name}" saved`);
      } else {
        await new Promise((r) => setTimeout(r, 250));
        const snap: InstallSnapshot = {
          id: `snap-${Date.now()}`,
          name: name || `Snapshot ${snapshots.length + 1}`,
          createdAt: Date.now(),
          entryCount: 418 + Math.floor(Math.random() * 40),
          registryCount: 128 + Math.floor(Math.random() * 20),
        };
        setSnapshots((prev) => [snap, ...prev]);
        showToast(`Snapshot "${snap.name}" saved`);
      }
    } finally {
      setMonitorBusy(false);
    }
  };

  const handleCompareSnapshot = async (id: string) => {
    const snap = snapshots.find((s) => s.id === id);
    if (!snap) return;
    setMonitorBusy(true);
    try {
      if (window.cleanSweepAPI) {
        const res = await window.cleanSweepAPI.diffSnapshot(id);
        if ('error' in res) {
          showToast(res.error);
          return;
        }
        setDiffResult(res);
      } else {
        await new Promise((r) => setTimeout(r, 300));
        setDiffResult({
          snapshotId: snap.id,
          snapshotName: snap.name,
          comparedAt: Date.now(),
          added: [
            {
              id: `diff-folder-${id}`,
              appId: 'monitor',
              appName: 'SampleInstaller',
              path: 'C:\\Users\\User\\AppData\\Local\\SampleInstaller',
              kind: 'folder',
              sizeBytes: 42 * 1024 * 1024,
              risk: 'safe',
              selected: true,
            },
            {
              id: `diff-cache-${id}`,
              appId: 'monitor',
              appName: 'SampleInstaller',
              path: 'C:\\ProgramData\\SampleInstaller\\Cache',
              kind: 'cache',
              sizeBytes: 18 * 1024 * 1024,
              risk: 'safe',
              selected: true,
            },
            {
              id: `diff-reg-${id}`,
              appId: 'monitor',
              appName: 'SampleInstaller',
              path: 'HKCU\\Software\\SampleInstaller',
              kind: 'registry',
              sizeBytes: 0,
              risk: 'moderate',
              selected: false,
            },
          ],
        });
      }
    } finally {
      setMonitorBusy(false);
    }
  };

  const handleDeleteSnapshot = async (id: string) => {
    if (window.cleanSweepAPI) {
      await window.cleanSweepAPI.deleteSnapshot(id);
    }
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
    setDiffResult((prev) => (prev?.snapshotId === id ? null : prev));
    showToast('Snapshot deleted');
  };

  const handleToggleDiffItem = (id: string) => {
    setDiffResult((prev) =>
      prev
        ? {
            ...prev,
            added: prev.added.map((item) =>
              item.id === id ? { ...item, selected: !item.selected } : item
            ),
          }
        : null
    );
  };

  const executeCleanDiffItems = async (permanent: boolean) => {
    if (!diffResult) return;
    const chosen = diffResult.added.filter((i) => i.selected);
    if (!chosen.length) return;
    const okIds = new Set(chosen.map((i) => i.id));
    let firstError = '';
    let failedCount = 0;
    if (window.cleanSweepAPI) {
      let results: { id: string; ok: boolean; error?: string }[];
      try {
        results = await window.cleanSweepAPI.deleteLeftovers({ items: chosen, permanent });
      } catch (err) {
        showToast((err as Error)?.message || 'Could not delete monitored changes');
        return;
      }
      if (!Array.isArray(results)) {
        showToast('Could not delete monitored changes');
        return;
      }
      okIds.clear();
      results.forEach((r) => {
        if (r.ok) okIds.add(r.id);
      });
      const failed = results.filter((r) => !r.ok);
      failedCount = failed.length;
      if (failed.length) firstError = failed[0].error || 'Could not delete this item.';
    }
    const succeeded = chosen.filter((i) => okIds.has(i.id));
    if (!succeeded.length) {
      showToast(firstError || 'Could not delete the selected changes');
      return;
    }
    const freed = succeeded.reduce((s, c) => s + c.sizeBytes, 0);
    setDiffResult((prev) =>
      prev ? { ...prev, added: prev.added.filter((i) => !okIds.has(i.id)) } : null
    );
    setHistory((prev) => [
      {
        id: `hist-${Date.now()}`,
        timestamp: Date.now(),
        action: 'leftover-clean',
        title:
          failedCount > 0
            ? `Cleaned ${succeeded.length} of ${chosen.length} monitored changes`
            : `Cleaned ${succeeded.length} monitored changes`,
        appsRemoved: [],
        leftoversRemoved: succeeded.length,
        freedBytes: freed,
        mode: permanent ? 'permanent' : 'trash',
        depth: 'advanced',
      },
      ...prev,
    ]);
    showToast(
      failedCount > 0
        ? `Cleaned ${succeeded.length} of ${chosen.length} items (${formatBytes(freed)}). ${failedCount} failed${firstError ? `: ${firstError}` : ''}`
        : `Cleaned ${succeeded.length} item${succeeded.length === 1 ? '' : 's'} (${formatBytes(freed)})`
    );
  };

  const handleCleanDiffItems = (permanent: boolean) => {
    if (!diffResult) return;
    const chosen = diffResult.added.filter((i) => i.selected);
    if (!chosen.length) return;
    if (permanent) {
      setConfirmState({
        title: `Delete ${chosen.length} tracked changes permanently?`,
        description: 'These items will bypass Trash and cannot be recovered.',
        confirmLabel: 'Delete permanently',
        danger: true,
        onCancel: () => setConfirmState(null),
        onConfirm: () => {
          setConfirmState(null);
          executeCleanDiffItems(true);
        },
      });
      return;
    }
    executeCleanDiffItems(false);
  };

  const handleKillProcess = async (proc: RunningProcess) => {
    if (window.cleanSweepAPI) {
      const res = await window.cleanSweepAPI.killProcess(proc.pid);
      if (!res.ok) {
        showToast(res.error || 'Could not stop process');
        return;
      }
    }
    setProcesses((prev) => prev.filter((p) => p.pid !== proc.pid));
    showToast(`Stopped ${proc.name}`);
  };

  const handlePickTargetFile = async () => {
    if (window.cleanSweepAPI) {
      const picked = await window.cleanSweepAPI.pickTargetFile();
      if (picked) openTargetPathInWizard(picked);
    } else {
      const candidate = apps.find((a) => a.id === 'mcafee-webadvisor') || apps[0];
      if (candidate) setWizard({ apps: [candidate], depth: 'advanced', forceRemove: true });
    }
  };

  const handleFloatCrosshair = async () => {
    if (window.cleanSweepAPI?.launchHunterOverlay) {
      await window.cleanSweepAPI.launchHunterOverlay();
      showToast('Floating crosshair opened');
    } else {
      setFloatingCrosshairPreview((v) => !v);
    }
  };

  const handleRestoreHistory = (id: string) => {
    setHistory((prev) => prev.map((r) => (r.id === id ? { ...r, restored: true } : r)));
    showToast('Marked as restored');
  };

  const confirmClearHistory = () => {
    setConfirmState({
      title: 'Clear history?',
      description: 'Removes locally stored cleanup records. Installed apps are untouched.',
      confirmLabel: 'Clear',
      danger: true,
      onCancel: () => setConfirmState(null),
      onConfirm: () => {
        setConfirmState(null);
        setHistory([]);
        showToast('History cleared');
      },
    });
  };

  const primaryNav: { id: NavSection; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'apps', label: 'Apps', icon: <Trash2 className="h-3.5 w-3.5" /> },
    { id: 'queue', label: 'Queue', icon: <Layers className="h-3.5 w-3.5" />, count: queuedOrder.length || undefined },
    { id: 'leftovers', label: 'Leftovers', icon: <FolderSearch className="h-3.5 w-3.5" /> },
  ];

  const toolsNav: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'monitor', label: 'Monitor', icon: <Camera className="h-3.5 w-3.5" /> },
    { id: 'startup', label: 'Startup', icon: <Power className="h-3.5 w-3.5" /> },
    { id: 'junk', label: 'Junk', icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: 'hunter', label: 'Hunter', icon: <Crosshair className="h-3.5 w-3.5" /> },
    { id: 'history', label: 'History', icon: <History className="h-3.5 w-3.5" /> },
  ];

  const sectionTitle: Record<NavSection, string> = {
    apps: 'Applications',
    queue: 'Queue',
    leftovers: 'Leftovers',
    monitor: 'Install Monitor',
    startup: 'Startup',
    junk: 'Junk Cleaner',
    hunter: 'Hunter',
    history: 'History',
    settings: 'Settings',
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-ink">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:text-on-accent"
      >
        Skip to content
      </a>

      {/* Quiet minimal sidebar (collapses into drawer on narrow windows) */}
      <aside className="hidden w-48 shrink-0 flex-col border-r border-line bg-chrome md:flex">
        <div className="flex h-14 items-center gap-2 border-b border-line px-4">
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 7h14l-1.5 11.5a2 2 0 0 1-2 1.75h-7a2 2 0 0 1-2-1.75L5 7Z"
              className="fill-panel stroke-accent"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M3.5 7h17M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2" className="stroke-ink" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M10 11.5l4 4M14 11.5l-4 4" className="stroke-danger" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          <span className="text-[14px] font-semibold tracking-tight text-ink">
            Cull
          </span>
        </div>

        <nav aria-label="Main navigation" className="flex-1 overflow-auto px-2.5 pb-4 pt-3">
          <div className="space-y-0.5">
            {primaryNav.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setSection(item.id)}
                  className={`flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] transition-colors ${
                    active
                      ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                      : 'text-ink-secondary hover:bg-hover hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={active ? 'text-accent-ink' : 'text-ink-muted'}>{item.icon}</span>
                    {item.label}
                  </span>
                  {item.count !== undefined && (
                    <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mb-1.5 mt-6 px-2.5 text-[11px] font-medium text-ink-muted">
            Tools
          </div>
          <div className="space-y-0.5">
            {toolsNav.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setSection(item.id)}
                  className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors ${
                    active
                      ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                      : 'text-ink-secondary hover:bg-hover hover:text-ink'
                  }`}
                >
                  <span className={active ? 'text-accent-ink' : 'text-ink-muted'}>{item.icon}</span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-line p-2.5">
          <button
            type="button"
            aria-current={section === 'settings' ? 'page' : undefined}
            onClick={() => setSection('settings')}
            className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors ${
              section === 'settings'
                ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                : 'text-ink-secondary hover:bg-hover hover:text-ink'
            }`}
          >
            <Settings className={`h-3.5 w-3.5 ${section === 'settings' ? 'text-accent-ink' : 'text-ink-muted'}`} />
            Settings
          </button>
        </div>
      </aside>

      {/* Narrow / mobile slide-out navigation drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs md:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="flex h-full w-60 flex-col border-r border-line bg-chrome shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <div className="flex items-center gap-2">
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M5 7h14l-1.5 11.5a2 2 0 0 1-2 1.75h-7a2 2 0 0 1-2-1.75L5 7Z"
                    className="fill-panel stroke-accent"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <path d="M3.5 7h17M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2" className="stroke-ink" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M10 11.5l4 4M14 11.5l-4 4" className="stroke-danger" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <span className="text-[14px] font-semibold tracking-tight text-ink">Cull</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 overflow-auto px-2.5 pb-4 pt-3">
              <div className="space-y-0.5">
                {primaryNav.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] transition-colors ${
                        active
                          ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                          : 'text-ink-secondary hover:bg-hover hover:text-ink'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className={active ? 'text-accent-ink' : 'text-ink-muted'}>{item.icon}</span>
                        {item.label}
                      </span>
                      {item.count !== undefined && (
                        <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mb-1.5 mt-6 px-2.5 text-[11px] font-medium text-ink-muted">Tools</div>
              <div className="space-y-0.5">
                {toolsNav.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors ${
                        active
                          ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                          : 'text-ink-secondary hover:bg-hover hover:text-ink'
                      }`}
                    >
                      <span className={active ? 'text-accent-ink' : 'text-ink-muted'}>{item.icon}</span>
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </nav>
            <div className="border-t border-line p-2.5">
              <button
                type="button"
                onClick={() => {
                  setSection('settings');
                  setMobileNavOpen(false);
                }}
                className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors ${
                  section === 'settings'
                    ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                    : 'text-ink-secondary hover:bg-hover hover:text-ink'
                }`}
              >
                <Settings className={`h-3.5 w-3.5 ${section === 'settings' ? 'text-accent-ink' : 'text-ink-muted'}`} />
                Settings
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-panel text-ink-secondary hover:bg-hover hover:text-ink md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-ink">
              {sectionTitle[section]}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="relative w-32 sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (section !== 'apps') setSection('apps');
                }}
                placeholder="Search…"
                aria-label="Search applications"
                className="h-8 w-full rounded-md border border-line bg-chrome pl-8 pr-2.5 text-xs text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-line-strong focus:bg-canvas"
              />
            </div>

            <button
              type="button"
              onClick={() => (isDesktop ? loadDesktopData() : handleResetDemo())}
              aria-label="Refresh"
              title={`Refresh (${settings.keybindings.refresh})`}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingApps ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <main id="main-workspace" className="min-h-0 flex-1 overflow-hidden">
          {section === 'apps' && (
            <AppsView
              apps={apps}
              selectedIds={selectedIds}
              queuedIds={queuedIds}
              searchQuery={searchQuery}
              density={settings.density}
              showSystem={showSystem}
              scanDepth={scanDepth}
              onSearchChange={setSearchQuery}
              onDensityChange={(d) => updateSettings({ density: d })}
              onShowSystemChange={setShowSystem}
              onScanDepthChange={setScanDepth}
              onToggleSelect={handleToggleSelect}
              onSetSelectedIds={(next) => {
                const prev = new Set(selectedIds);
                setSelectedIds(next);
                if (prev.size > 0 && next.size === 0) {
                  showToast('Selection cleared', {
                    label: 'Clear selection',
                    restore: () => setSelectedIds(prev),
                  });
                }
              }}
              onAddToQueue={handleAddToQueue}
              onRemoveFromQueue={handleRemoveFromQueue}
              onStartBatch={(targetApps, depth, forceRemove = false) =>
                setWizard({ apps: targetApps, depth, forceRemove })
              }
              onOpenLocation={handleOpenPath}
              onCopyText={handleCopyText}
              loading={loadingApps}
            />
          )}

          {section === 'queue' && (
            <QueueView
              queuedApps={queuedApps}
              allApps={apps}
              presets={presets}
              onReorder={(from, to) => {
                setQueuedOrder((prev) => {
                  const next = [...prev];
                  const [moved] = next.splice(from, 1);
                  next.splice(to, 0, moved);
                  return next;
                });
              }}
              onRemoveFromQueue={handleRemoveFromQueue}
              onClearQueue={() => {
                const prevQueue = [...queuedOrder];
                if (prevQueue.length === 0) return;
                setQueuedOrder([]);
                showToast('Queue cleared', {
                  label: 'Clear queue',
                  restore: () => setQueuedOrder(prevQueue),
                });
              }}
              onLoadPreset={(appIds) => {
                const valid = appIds.filter((id) => apps.some((a) => a.id === id));
                setQueuedOrder(valid);
                showToast(`Loaded ${valid.length} apps`);
              }}
              onSavePreset={(name) => {
                setPresets((prev) => [
                  {
                    id: `preset-${Date.now()}`,
                    name,
                    description: `${queuedOrder.length} apps`,
                    appIds: [...queuedOrder],
                  },
                  ...prev,
                ]);
                showToast(`Saved "${name}"`);
              }}
              onDeletePreset={(id) => setPresets((prev) => prev.filter((p) => p.id !== id))}
              onRunBatch={(targetApps, depth) =>
                setWizard({ apps: targetApps, depth, forceRemove: false })
              }
              onGoToApps={() => setSection('apps')}
            />
          )}

          {section === 'leftovers' && (
            <LeftoversView
              items={leftovers}
              onToggleItem={(id) =>
                setLeftovers((prev) =>
                  prev.map((i) => (i.id === id ? { ...i, selected: !i.selected } : i))
                )
              }
              onSelectMode={(mode) =>
                setLeftovers((prev) =>
                  prev.map((i) => ({
                    ...i,
                    selected: mode === 'all' ? true : mode === 'safe' ? i.risk === 'safe' : false,
                  }))
                )
              }
              onCleanSelected={handleCleanLeftovers}
              onRescan={handleRescanLeftovers}
              onOpenPath={handleOpenPath}
              scanning={scanningLeftovers}
            />
          )}

          {section === 'monitor' && (
            <MonitorView
              snapshots={snapshots}
              diffResult={diffResult}
              busy={monitorBusy}
              onTakeSnapshot={handleTakeSnapshot}
              onCompareSnapshot={handleCompareSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onToggleDiffItem={handleToggleDiffItem}
              onCleanDiffItems={handleCleanDiffItems}
            />
          )}

          {section === 'startup' && (
            <StartupView
              items={startupItems}
              onToggle={handleToggleStartup}
              onRemove={handleRemoveStartup}
            />
          )}

          {section === 'junk' && (
            <JunkView
              groups={junkGroups}
              onToggleGroup={(id) =>
                setJunkGroups((prev) =>
                  prev.map((g) => (g.id === id ? { ...g, selected: !g.selected } : g))
                )
              }
              onClean={handleCleanJunk}
              onRescan={handleRescanJunk}
              scanning={scanningJunk}
            />
          )}

          {section === 'hunter' && (
            <HunterView
              processes={processes}
              apps={apps}
              isDesktop={isDesktop}
              onKillProcess={handleKillProcess}
              onForceRemoveApp={(app) =>
                setWizard({ apps: [app], depth: 'advanced', forceRemove: true })
              }
              onOpenLocation={handleOpenPath}
              onPickFile={handlePickTargetFile}
              onFloatCrosshair={handleFloatCrosshair}
            />
          )}

          {section === 'history' && (
            <HistoryView
              records={history}
              onRestore={handleRestoreHistory}
              onClear={confirmClearHistory}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdate={updateSettings}
              onImport={(imported) => {
                setSettings(imported);
                setScanDepth(imported.defaultScanDepth);
              }}
              onClearCache={confirmClearHistory}
              onResetAll={() => {
                setSettings(DEFAULT_SETTINGS);
                setScanDepth(DEFAULT_SETTINGS.defaultScanDepth);
                showToast('Settings reset');
              }}
              onNotify={(msg) => showToast(msg)}
              openUpdatesSignal={updatesSignal}
            />
          )}
        </main>
      </div>

      {wizard && (
        <BatchWizard
          apps={wizard.apps}
          initialDepth={wizard.depth}
          forceRemove={wizard.forceRemove}
          isDesktop={isDesktop}
          onClose={() => setWizard(null)}
          onComplete={handleWizardComplete}
        />
      )}

      {confirmState && <ConfirmDialog {...confirmState} />}

      {dragActive && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 backdrop-blur-sm"
        >
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-accent bg-panel px-10 py-8 text-center shadow-2xl">
            <Upload className="h-7 w-7 text-accent-ink" />
            <p className="text-sm font-semibold text-ink">
              Drop app, executable, or folder to inspect &amp; uninstall
            </p>
            <p className="text-xs text-ink-muted">
              Matches installed programs or scans the dropped location for removal
            </p>
          </div>
        </div>
      )}

      {floatingCrosshairPreview && !isDesktop && (
        <div className="fixed right-6 top-16 z-40 flex items-center gap-2 rounded-md border border-line-control bg-elevated px-3 py-1.5 shadow-xl">
          <Crosshair className="h-3.5 w-3.5 text-accent-ink" />
          <span className="text-xs font-medium text-ink">Hunter</span>
          <button
            type="button"
            onClick={handlePickTargetFile}
            className="rounded bg-danger px-2.5 py-0.5 text-[11px] font-medium text-on-danger transition hover:bg-danger-hover"
          >
            Pick App
          </button>
          <button
            type="button"
            onClick={() => setFloatingCrosshairPreview(false)}
            aria-label="Close floating crosshair"
            className="flex h-5 w-5 items-center justify-center rounded text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border border-line-control bg-elevated px-3.5 py-2 text-xs font-medium text-ink shadow-lg"
        >
          <span>{toast.message}</span>
          {toast.canUndo && undoEntry && (
            <button
              type="button"
              onClick={performUndo}
              className="rounded bg-accent px-2 py-0.5 text-[11px] font-medium text-on-accent hover:bg-accent-hover"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
