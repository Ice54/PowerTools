import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Folder,
  KeyRound,
  Loader2,
  Play,
  ShieldCheck,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { BatchOptions, HistoryRecord, InstalledApp, LeftoverItem, ScanDepth } from '../types';
import { downloadTextFile, formatBytes, generateLeftoversForApps } from '../data';

type WizardStage = 'options' | 'uninstall' | 'leftovers' | 'done';

interface AppStepStatus {
  app: InstalledApp;
  state: 'pending' | 'running' | 'done' | 'failed' | 'skipped';
  note: string;
}

interface BatchWizardProps {
  apps: InstalledApp[];
  initialDepth: ScanDepth;
  forceRemove: boolean;
  isDesktop: boolean;
  onClose: () => void;
  onComplete: (record: HistoryRecord, removedAppIds: string[]) => void;
}

export const BatchWizard: React.FC<BatchWizardProps> = ({
  apps,
  initialDepth,
  forceRemove,
  isDesktop,
  onClose,
  onComplete,
}) => {
  const [stage, setStage] = useState<WizardStage>('options');
  const [options, setOptions] = useState<BatchOptions>({
    depth: initialDepth,
    silentMode: true,
    createBackup: true,
    autoSelectSafe: true,
    permanentDelete: false,
  });
  const [steps, setSteps] = useState<AppStepStatus[]>(() =>
    apps.map((app) => ({
      app,
      state: 'pending',
      note: forceRemove ? 'Queued for force removal' : 'Waiting in queue',
    }))
  );
  const [outcomes, setOutcomes] = useState<AppStepStatus[]>([]);
  const [cleanupErrors, setCleanupErrors] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [leftovers, setLeftovers] = useState<LeftoverItem[]>([]);
  const [groupBy, setGroupBy] = useState<'app' | 'kind'>('app');
  const [cleaning, setCleaning] = useState(false);
  const [summary, setSummary] = useState<HistoryRecord | null>(null);

  const totalAppBytes = useMemo(
    () => apps.reduce((sum, a) => sum + a.sizeBytes, 0),
    [apps]
  );

  const selectedLeftovers = useMemo(
    () => leftovers.filter((l) => l.selected),
    [leftovers]
  );

  const selectedLeftoverBytes = useMemo(
    () => selectedLeftovers.reduce((sum, l) => sum + l.sizeBytes, 0),
    [selectedLeftovers]
  );

  const runUninstallPipeline = async () => {
    setStage('uninstall');
    setCleanupErrors([]);
    const api = window.cleanSweepAPI;
    const results: AppStepStatus[] = apps.map((app) => ({
      app,
      state: 'pending',
      note: forceRemove ? 'Queued for force removal' : 'Waiting in queue',
    }));

    for (let i = 0; i < apps.length; i++) {
      const target = apps[i];
      const running: AppStepStatus = {
        ...results[i],
        state: 'running',
        note: forceRemove
          ? 'Removing program directory...'
          : options.silentMode
          ? 'Running silent uninstaller...'
          : 'Running native uninstaller...',
      };
      results[i] = running;
      setSteps([...results]);

      if (api) {
        let res: { ok: boolean; method?: string; error?: string };
        try {
          res = await api.uninstallApp({
            app: target,
            silent: options.silentMode,
            forceRemove,
          });
        } catch (err) {
          res = { ok: false, error: (err as Error)?.message || 'Uninstall request failed.' };
        }
        results[i] = {
          ...running,
          state: res.ok ? 'done' : 'failed',
          note: res.ok ? res.method || 'Removed' : res.error || 'Failed',
        };
      } else {
        await new Promise((r) => setTimeout(r, 420));
        results[i] = {
          ...running,
          state: 'done',
          note: forceRemove
            ? 'Force removed in preview'
            : options.silentMode
            ? 'Silent uninstall completed (preview)'
            : 'Uninstall completed (preview)',
        };
      }
      setSteps([...results]);
    }

    setOutcomes(results);
    const succeeded = results.filter((s) => s.state === 'done');

    if (succeeded.length === 0) {
      const failedSteps = results.filter((s) => s.state !== 'done');
      const record: HistoryRecord = {
        id: `hist-${Date.now()}`,
        timestamp: Date.now(),
        action: forceRemove ? 'force-remove' : 'batch-uninstall',
        title:
          apps.length === 1
            ? `Could not remove ${apps[0].name}`
            : `Could not remove ${failedSteps.length} applications`,
        appsRemoved: [],
        leftoversRemoved: 0,
        freedBytes: 0,
        mode: options.permanentDelete ? 'permanent' : 'trash',
        depth: options.depth,
        itemsSnapshot: [],
      };
      setSummary(record);
      setStage('done');
      return;
    }

    // Only scan leftovers for applications that actually uninstalled successfully
    setStage('leftovers');
    setScanning(true);
    let found: LeftoverItem[] = [];
    let scanError = '';
    if (api) {
      try {
        const res = await api.scanLeftovers({
          apps: succeeded.map((s) => s.app),
          depth: options.depth,
        });
        if (Array.isArray(res)) {
          found = res;
        } else if (res && typeof res === 'object' && 'error' in res && res.error) {
          scanError = `Leftover scan failed: ${String(res.error)}`;
        }
      } catch (err) {
        scanError = `Leftover scan failed: ${(err as Error)?.message || 'Unknown error.'}`;
      }
    } else {
      await new Promise((r) => setTimeout(r, 550));
      found = generateLeftoversForApps(
        succeeded.map((s) => s.app),
        options.depth
      );
    }

    const withSelection = found.map((item) => ({
      ...item,
      selected: options.autoSelectSafe ? item.risk === 'safe' || (options.depth === 'advanced' && item.risk === 'moderate') : false,
    }));
    setLeftovers(withSelection);
    if (scanError) setCleanupErrors([scanError]);
    setScanning(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage !== 'uninstall' && !cleaning) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, cleaning, onClose]);

  const toggleLeftover = (id: string) => {
    setLeftovers((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const setLeftoverSelectionMode = (mode: 'all' | 'safe' | 'none') => {
    setLeftovers((prev) =>
      prev.map((item) => ({
        ...item,
        selected: mode === 'all' ? true : mode === 'safe' ? item.risk === 'safe' : false,
      }))
    );
  };

  const groupedLeftovers = useMemo(() => {
    const map = new Map<string, LeftoverItem[]>();
    for (const item of leftovers) {
      const key = groupBy === 'app' ? item.appName : item.kind.toUpperCase();
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [leftovers, groupBy]);

  const runLeftoverCleanup = async (cleanSelected = true) => {
    setCleaning(true);
    const chosen = cleanSelected ? leftovers.filter((l) => l.selected) : [];
    const api = window.cleanSweepAPI;
    let succeededChosen = chosen;
    const failures: string[] = [];

    if (api && chosen.length > 0) {
      let results: { id: string; ok: boolean; error?: string }[];
      try {
        results = await api.deleteLeftovers({ items: chosen, permanent: options.permanentDelete });
      } catch (err) {
        results = chosen.map((c) => ({
          id: c.id,
          ok: false,
          error: (err as Error)?.message || 'Delete failed.',
        }));
      }
      if (Array.isArray(results)) {
        const byId = new Map(results.map((r) => [r.id, r]));
        const okIds = new Set(results.filter((r) => r.ok).map((r) => r.id));
        succeededChosen = chosen.filter((c) => okIds.has(c.id));
        for (const item of chosen) {
          if (!okIds.has(item.id)) {
            failures.push(`${item.path}: ${byId.get(item.id)?.error || 'Could not delete this item.'}`);
          }
        }
      } else {
        succeededChosen = [];
        failures.push('Could not delete leftovers: unexpected response from the desktop process.');
      }
    } else if (!api) {
      await new Promise((r) => setTimeout(r, cleanSelected && chosen.length ? 450 : 150));
    }

    const doneSteps = (outcomes.length ? outcomes : steps).filter((s) => s.state === 'done');
    const removedAppIds = doneSteps.map((s) => s.app.id);
    const removedAppNames = doneSteps.map((s) => s.app.name);
    const freedBytes =
      doneSteps.reduce((acc, s) => acc + s.app.sizeBytes, 0) +
      succeededChosen.reduce((acc, c) => acc + c.sizeBytes, 0);

    const title =
      apps.length === 1
        ? doneSteps.length
          ? `Removed ${apps[0].name}`
          : `Could not remove ${apps[0].name}`
        : doneSteps.length === apps.length
        ? `Removed ${apps.length} applications`
        : `Removed ${doneSteps.length} of ${apps.length} applications`;

    const record: HistoryRecord = {
      id: `hist-${Date.now()}`,
      timestamp: Date.now(),
      action: forceRemove ? 'force-remove' : 'batch-uninstall',
      title,
      appsRemoved: removedAppNames,
      leftoversRemoved: succeededChosen.length,
      freedBytes,
      mode: options.permanentDelete ? 'permanent' : 'trash',
      depth: options.depth,
      itemsSnapshot: succeededChosen.map((c) => ({
        appName: c.appName,
        path: c.path,
        kind: c.kind,
        sizeBytes: c.sizeBytes,
      })),
    };

    if (options.createBackup && !isDesktop) {
      // Saved inside history snapshot for instant restore/export in preview mode
    }

    setCleanupErrors(failures);
    setSummary(record);
    setCleaning(false);
    setStage('done');
    onComplete(record, removedAppIds);
  };

  const exportSummaryJson = async () => {
    if (!summary) return;
    const content = JSON.stringify(summary, null, 2);
    const name = `cull-report-${new Date().toISOString().slice(0, 10)}.json`;
    if (window.cleanSweepAPI) {
      await window.cleanSweepAPI.exportReport({ defaultName: name, content });
    } else {
      downloadTextFile(name, content, 'application/json');
    }
  };

  const renderKindIcon = (kind: LeftoverItem['kind']) => {
    if (kind === 'registry') return <KeyRound className="h-3.5 w-3.5 text-accent-ink" />;
    if (kind === 'folder' || kind === 'cache') return <Folder className="h-3.5 w-3.5 text-ink-secondary" />;
    return <FileText className="h-3.5 w-3.5 text-ink-muted" />;
  };

  const stages: { id: WizardStage; label: string }[] = [
    { id: 'options', label: '1. Configure' },
    { id: 'uninstall', label: '2. Uninstall' },
    { id: 'leftovers', label: '3. Leftovers' },
    { id: 'done', label: '4. Summary' },
  ];
  const failedSteps = outcomes.filter((s) => s.state === 'failed' || s.state === 'skipped');
  const allAppsFailed = Boolean(summary && summary.appsRemoved.length === 0);
  const hasAnyFailure = failedSteps.length > 0 || cleanupErrors.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {forceRemove
                ? `Force Remove — ${apps.length === 1 ? apps[0].name : `${apps.length} apps`}`
                : apps.length === 1
                ? `Uninstall ${apps[0].name}`
                : `Batch Uninstall — ${apps.length} Applications`}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              {formatBytes(totalAppBytes)} application footprint
              <span className="mx-1.5" aria-hidden="true">·</span>
              {isDesktop ? 'Native OS mode' : 'Interactive preview mode'}
            </p>
          </div>
          {stage !== 'uninstall' && !cleaning && (
            <button
              onClick={onClose}
              aria-label="Close wizard"
              className="rounded-md p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-4 border-b border-line bg-chrome text-[11px] sm:text-xs">
          {stages.map((st, idx) => {
            const currentIdx = stages.findIndex((x) => x.id === stage);
            const active = st.id === stage;
            const passed = idx < currentIdx;
            return (
              <div
                key={st.id}
                className={`flex items-center justify-center gap-1.5 truncate border-b-2 px-1.5 py-2.5 font-medium transition-colors sm:gap-2 sm:px-3 ${
                  active
                    ? 'border-accent text-accent-ink'
                    : passed
                    ? 'border-accent/60 text-success-ink'
                    : 'border-transparent text-ink-muted'
                }`}
              >
                {passed && <Check className="h-3.5 w-3.5" />}
                <span className="whitespace-nowrap">{st.label}</span>
              </div>
            );
          })}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-auto p-6">
          {stage === 'options' && (
            <div className="space-y-6">
              {forceRemove && (
                <div className="flex items-start gap-2.5 rounded-lg border border-warning-ink/30 bg-warning-soft px-3.5 py-3 text-xs text-warning-ink">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    Force Remove permanently deletes the application folder without running the vendor
                    uninstaller. Use this when the native uninstaller is missing or broken.
                  </p>
                </div>
              )}
              <div>
                <h3 className="text-xs font-semibold text-ink-secondary">
                  Selected Applications ({apps.length})
                </h3>
                <div className="mt-2 max-h-40 divide-y divide-line overflow-auto rounded-lg border border-line">
                  {apps.map((a) => (
                    <div key={a.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium text-ink">{a.name}</span>
                        <span className="ml-2 text-ink-muted">{a.publisher}</span>
                      </div>
                      <span className="font-mono tabular-nums text-ink-secondary">
                        {formatBytes(a.sizeBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-ink-secondary">
                  Leftover Scan Depth
                </h3>
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: 'safe' as ScanDepth,
                        title: 'Safe',
                        desc: 'Temp caches, crash dumps, and dead logs only. Zero risk of removing shared preferences.',
                      },
                      {
                        id: 'moderate' as ScanDepth,
                        title: 'Moderate',
                        desc: 'Recommended. Includes AppData folders and per-user registry configuration keys.',
                      },
                      {
                        id: 'advanced' as ScanDepth,
                        title: 'Advanced',
                        desc: 'Deepest sweep including ProgramData and HKLM registry entries. Review before deleting.',
                      },
                    ]
                  ).map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setOptions((o) => ({ ...o, depth: d.id }))}
                      className={`rounded-lg border p-3.5 text-left transition-colors ${
                        options.depth === d.id
                          ? 'border-accent bg-accent-soft '
                          : 'border-line hover:border-line-control'
                      }`}
                    >
                      <div className="text-xs font-semibold text-ink">
                        {d.title}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                        {d.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    key: 'silentMode' as const,
                    label: 'Silent uninstall when supported',
                    desc: 'Skip repetitive installer confirmation prompts during batch runs.',
                  },
                  {
                    key: 'createBackup' as const,
                    label: 'Save cleanup manifest snapshot',
                    desc: 'Record every removed path and registry key in History for auditing.',
                  },
                  {
                    key: 'autoSelectSafe' as const,
                    label: 'Pre-select safe leftovers',
                    desc: 'Automatically check verified cache and log leftovers after scanning.',
                  },
                  {
                    key: 'permanentDelete' as const,
                    label: 'Delete permanently (bypass Recycle Bin)',
                    desc: 'Shred items immediately instead of moving them to OS Trash.',
                  },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3"
                  >
                    <input
                      type="checkbox"
                      checked={options[opt.key]}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-line-control accent-accent"
                    />
                    <div className="text-xs">
                      <div className="font-medium text-ink">
                        {opt.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-ink-muted">
                        {opt.desc}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {stage === 'uninstall' && (
            <div className="space-y-4">
              <p className="text-xs text-ink-muted">
                Executing uninstall commands sequentially. Once finished, Cull will run a unified leftover scan across all removed applications.
              </p>
              <div className="divide-y divide-line rounded-lg border border-line">
                {steps.map((s) => (
                  <div key={s.app.id} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                    <div className="flex min-w-0 items-center gap-3">
                      {s.state === 'running' && (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent-ink" />
                      )}
                      {s.state === 'done' && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success-ink" />
                      )}
                      {s.state === 'failed' && (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-danger-ink" />
                      )}
                      {s.state === 'pending' && (
                        <div className="h-4 w-4 shrink-0 rounded-full border border-line-control" />
                      )}
                      {s.state === 'skipped' && (
                        <SkipForward className="h-4 w-4 shrink-0 text-ink-muted" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-medium text-ink">
                          {s.app.name}
                        </div>
                        <div className="truncate text-[11px] text-ink-muted">
                          {s.note}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono tabular-nums text-ink-secondary">
                      {formatBytes(s.app.sizeBytes)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stage === 'leftovers' && (
            <div className="space-y-4">
              {scanning ? (
                <div className="flex h-56 flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-accent-ink" />
                  <div className="text-sm font-medium text-ink">
                    Scanning files, caches, and registry entries…
                  </div>
                  <p className="text-xs text-ink-muted">
                    Depth: <span className="capitalize">{options.depth}</span> · Checking AppData, ProgramData, and HKCU/HKLM hives
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-ink-secondary tabular-nums">
                      Found <strong>{leftovers.length}</strong> leftover items
                      <span className="mx-1.5 text-ink-muted" aria-hidden="true">·</span>
                      <strong>{selectedLeftovers.length}</strong> selected ({formatBytes(selectedLeftoverBytes)})
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 rounded-md bg-hover p-0.5 text-[11px]">
                        <button
                          onClick={() => setGroupBy('app')}
                          className={`rounded px-2 py-1 font-medium ${
                            groupBy === 'app'
                              ? 'bg-panel text-ink shadow-xs '
                              : 'text-ink-muted '
                          }`}
                        >
                          By App
                        </button>
                        <button
                          onClick={() => setGroupBy('kind')}
                          className={`rounded px-2 py-1 font-medium ${
                            groupBy === 'kind'
                              ? 'bg-panel text-ink shadow-xs '
                              : 'text-ink-muted '
                          }`}
                        >
                          By Type
                        </button>
                      </div>
                      <button
                        onClick={() => setLeftoverSelectionMode('safe')}
                        className="rounded-md border border-line px-2.5 py-1 text-[11px] font-medium hover:bg-hover"
                      >
                        Select Safe
                      </button>
                      <button
                        onClick={() => setLeftoverSelectionMode('all')}
                        className="rounded-md border border-line px-2.5 py-1 text-[11px] font-medium hover:bg-hover"
                      >
                        Select All
                      </button>
                      <button
                        onClick={() => setLeftoverSelectionMode('none')}
                        className="rounded-md border border-line px-2.5 py-1 text-[11px] font-medium hover:bg-hover"
                      >
                        None
                      </button>
                    </div>
                  </div>

                  {leftovers.length === 0 ? (
                    <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-line text-center">
                      <ShieldCheck className="mb-2 h-6 w-6 text-emerald-500" />
                      <p className="text-sm font-medium text-ink">
                        No residual leftovers detected
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        You can finish right away.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {groupedLeftovers.map(([groupName, items]) => (
                        <div
                          key={groupName}
                          className="overflow-hidden rounded-lg border border-line"
                        >
                          <div className="flex items-center justify-between border-b border-line bg-chrome px-3.5 py-2 text-xs font-semibold text-ink-secondary">
                            <span>{groupName}</span>
                            <span className="font-mono text-[11px] font-normal tabular-nums text-ink-muted">
                              {items.length} items · {formatBytes(items.reduce((s, x) => s + x.sizeBytes, 0))}
                            </span>
                          </div>
                          <div className="divide-y divide-line">
                            {items.map((item) => (
                              <label
                                key={item.id}
                                className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 text-xs hover:bg-chrome"
                              >
                                <input
                                  type="checkbox"
                                  checked={item.selected}
                                  onChange={() => toggleLeftover(item.id)}
                                  className="h-3.5 w-3.5 shrink-0 rounded border-line-control accent-accent"
                                />
                                {renderKindIcon(item.kind)}
                                <div className="min-w-0 flex-1">
                                  <div className="truncate font-mono text-[11px] text-ink">
                                    {item.path}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                                    <span className="capitalize">{item.kind}</span>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={
                                        item.risk === 'safe'
                                          ? 'text-success-ink '
                                          : item.risk === 'moderate'
                                          ? 'text-warning-ink '
                                          : 'text-danger-ink '
                                      }
                                    >
                                      {item.risk === 'safe'
                                        ? 'Safe'
                                        : item.risk === 'moderate'
                                        ? 'Moderate'
                                        : 'Advanced'}
                                    </span>
                                    {item.note && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="truncate">{item.note}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                                <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-secondary">
                                  {formatBytes(item.sizeBytes)}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {stage === 'done' && summary && (
            <div className="space-y-6 py-4 text-center">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                  allAppsFailed
                    ? 'bg-danger-soft text-danger-ink'
                    : hasAnyFailure
                    ? 'bg-warning-soft text-warning-ink'
                    : 'bg-success-soft text-success-ink'
                }`}
              >
                {hasAnyFailure ? <AlertTriangle className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-ink">
                  {summary.title}
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  {allAppsFailed
                    ? 'No applications were removed. Review the errors below, then retry with the native uninstaller or Force Remove.'
                    : hasAnyFailure
                    ? 'Some items could not be removed completely. Review the details below and retry the failed items.'
                    : summary.mode === 'trash'
                    ? 'Leftovers were moved to Trash / Recycle Bin and recorded in History.'
                    : 'Selected leftovers were permanently deleted and logged in History.'}
                </p>
              </div>
              <div className="mx-auto grid max-w-lg grid-cols-3 divide-x divide-line rounded-lg border border-line py-4">
                <div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-ink">
                    {summary.appsRemoved.length}
                  </div>
                  <div className="mt-0.5 text-[11px] text-ink-muted">
                    Apps Removed
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-ink">
                    {summary.leftoversRemoved}
                  </div>
                  <div className="mt-0.5 text-[11px] text-ink-muted">
                    Leftovers Cleaned
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-success-ink">
                    {formatBytes(summary.freedBytes)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-ink-muted">
                    Reclaimed
                  </div>
                </div>
              </div>
              {failedSteps.length > 0 && (
                <div className="mx-auto max-w-2xl rounded-lg border border-line bg-chrome px-4 py-3 text-left">
                  <div className="mb-2 text-xs font-semibold text-danger-ink">
                    Uninstall errors
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-ink-secondary">
                    {failedSteps.map((s) => (
                      <li key={s.app.id} className="break-words">
                        <span className="font-medium text-ink">{s.app.name}:</span> {s.note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {cleanupErrors.length > 0 && (
                <div className="mx-auto max-w-2xl rounded-lg border border-line bg-chrome px-4 py-3 text-left">
                  <div className="mb-2 text-xs font-semibold text-warning-ink">
                    Leftover cleanup errors
                  </div>
                  <ul className="space-y-1.5 text-[11px] break-words text-ink-secondary">
                    {cleanupErrors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line bg-chrome px-6 py-3.5">
          {stage === 'options' && (
            <>
              <button
                onClick={onClose}
                className="rounded-lg border border-line px-3.5 py-2 text-xs font-medium text-ink-secondary hover:bg-hover"
              >
                Cancel
              </button>
              <button
                onClick={runUninstallPipeline}
                className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-4 py-2 text-xs font-semibold text-on-danger transition-colors hover:bg-danger-hover"
              >
                <Play className="h-3.5 w-3.5" />
                {forceRemove
                  ? apps.length > 1
                    ? `Start Force Remove (${apps.length})`
                    : 'Start Force Remove'
                  : apps.length > 1
                  ? `Start Batch Uninstall (${apps.length})`
                  : 'Start Uninstall'}
              </button>
            </>
          )}

          {stage === 'uninstall' && (
            <div className="flex w-full items-center justify-between text-xs text-ink-muted">
              <span>Running sequential uninstall queue…</span>
              <span className="font-mono tabular-nums">
                {steps.filter((s) => s.state === 'done' || s.state === 'failed' || s.state === 'skipped').length} / {steps.length}
              </span>
            </div>
          )}

          {stage === 'leftovers' && (
            <>
              <button
                disabled={scanning || cleaning}
                onClick={() => runLeftoverCleanup(false)}
                className="rounded-lg border border-line px-3.5 py-2 text-xs font-medium text-ink-secondary hover:bg-hover disabled:opacity-50"
              >
                Skip Leftovers
              </button>
              <button
                disabled={scanning || cleaning}
                onClick={() => runLeftoverCleanup(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-4 py-2 text-xs font-semibold text-on-danger transition-colors hover:bg-danger-hover disabled:opacity-50"
              >
                {cleaning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                {cleaning
                  ? 'Cleaning…'
                  : options.permanentDelete
                  ? `Permanently Delete (${selectedLeftovers.length})`
                  : `Move to Trash (${selectedLeftovers.length})`}
              </button>
            </>
          )}

          {stage === 'done' && (
            <>
              <button
                onClick={exportSummaryJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-medium text-ink-secondary hover:bg-hover"
              >
                <Download className="h-3.5 w-3.5" />
                Export Report (JSON)
              </button>
              <button
                onClick={onClose}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
