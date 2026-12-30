import React, { useRef, useState } from 'react';
import {
  Accessibility,
  Bell,
  Download,
  HardDrive,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AccentTheme, AppSettings, AppearanceMode, FontScale, KeybindingMap, ScanDepth } from '../types';
import { downloadTextFile } from '../data';

export const DEFAULT_KEYBINDINGS: KeybindingMap = {
  search: 'Ctrl+K',
  batchDelete: 'Delete',
  undo: 'Ctrl+Z',
  refresh: 'Ctrl+R',
  settings: 'Ctrl+,',
  selectAll: 'Ctrl+A',
};

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: 'system',
  accent: 'slate',
  density: 'comfortable',
  fontScale: 100,
  reducedMotion: false,
  highContrast: false,
  differentiateWithoutColor: false,
  launchAtLogin: false,
  minimizeToTray: true,
  restoreLastSession: true,
  defaultScanDepth: 'moderate',
  backupLocation: '~/Documents/Cull Backups',
  offlineMode: true,
  notificationsEnabled: true,
  notifyBatchDone: true,
  notifyStartupChange: false,
  keybindings: DEFAULT_KEYBINDINGS,
};

const ACCENT_OPTIONS: { id: AccentTheme; label: string; swatch: string }[] = [
  { id: 'slate', label: 'Slate', swatch: 'oklch(0.64 0.050 238)' },
  { id: 'crimson', label: 'Crimson', swatch: 'oklch(0.60 0.138 16)' },
  { id: 'plum', label: 'Plum', swatch: 'oklch(0.64 0.082 308)' },
  { id: 'mono', label: 'Mono', swatch: 'oklch(0.42 0.005 245)' },
];

type SettingsCategory = 'appearance' | 'behavior' | 'keybindings' | 'storage' | 'accessibility';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onImport: (settings: AppSettings) => void;
  onClearCache: () => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
}

const SwitchRow: React.FC<{
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ id, label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-6 py-3.5">
    <div className="min-w-0">
      <label htmlFor={id} className="block cursor-pointer text-xs font-medium text-ink">
        {label}
      </label>
      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">{description}</p>
    </div>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? 'border-accent bg-accent'
          : 'border-line-control bg-active'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full shadow-xs transition-transform ${
          checked ? 'translate-x-5.5 bg-on-accent' : 'translate-x-1 bg-elevated'
        }`}
      />
    </button>
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdate,
  onImport,
  onClearCache,
  onResetAll,
  onNotify,
}) => {
  const [category, setCategory] = useState<SettingsCategory>('appearance');
  const [recordingKey, setRecordingKey] = useState<keyof KeybindingMap | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const nav: { id: SettingsCategory; label: string; icon: React.ReactNode }[] = [
    { id: 'appearance', label: 'Appearance', icon: <Palette className="h-4 w-4" /> },
    { id: 'behavior', label: 'Startup & Window', icon: <Monitor className="h-4 w-4" /> },
    { id: 'keybindings', label: 'Keybindings', icon: <Keyboard className="h-4 w-4" /> },
    { id: 'storage', label: 'Storage & Privacy', icon: <HardDrive className="h-4 w-4" /> },
    { id: 'accessibility', label: 'Accessibility & Alerts', icon: <Accessibility className="h-4 w-4" /> },
  ];

  const handleExport = async () => {
    const content = JSON.stringify(settings, null, 2);
    const filename = 'cull-settings.json';
    if (window.cleanSweepAPI) {
      await window.cleanSweepAPI.exportReport({ defaultName: filename, content });
    } else {
      downloadTextFile(filename, content, 'application/json');
    }
    onNotify('Exported settings JSON');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<AppSettings>;
      onImport({
        ...DEFAULT_SETTINGS,
        ...parsed,
        keybindings: { ...DEFAULT_KEYBINDINGS, ...(parsed.keybindings || {}) },
      });
      onNotify('Imported settings successfully');
    } catch {
      onNotify('Invalid settings JSON file');
    } finally {
      e.target.value = '';
    }
  };

  const formatShortcutFromEvent = (e: React.KeyboardEvent): string | null => {
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    const keyName =
      e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
    parts.push(keyName);
    return parts.join('+');
  };

  const keyLabels: { key: keyof KeybindingMap; label: string; desc: string }[] = [
    { key: 'search', label: 'Focus Search Bar', desc: 'Jump straight to installed app filter' },
    { key: 'batchDelete', label: 'Uninstall Selected', desc: 'Launch uninstall wizard for checked rows' },
    { key: 'undo', label: 'Undo Last Action', desc: 'Reverse selection clear, queue edit, or cleanup' },
    { key: 'refresh', label: 'Refresh Catalog', desc: 'Rescan installed programs and startup items' },
    { key: 'selectAll', label: 'Select All Visible', desc: 'Check every row in current filter' },
    { key: 'settings', label: 'Open Settings', desc: 'Show or return to Preferences' },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-canvas md:flex-row">
      {/* Sub-navigation column (horizontal bar on narrow screens, left sidebar on md+) */}
      <nav
        aria-label="Settings categories"
        className="flex w-full shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-panel p-2 md:w-52 md:flex-col md:items-stretch md:space-y-0.5 md:border-b-0 md:border-r md:p-3"
      >
        {nav.map((item) => {
          const active = category === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-left text-xs font-medium transition-colors md:w-full md:gap-2.5 ${
                active
                  ? 'nav-active-rail bg-accent-soft text-ink'
                  : 'text-ink-secondary hover:bg-hover hover:text-ink'
              }`}
            >
              <span className={active ? 'text-accent-ink' : 'text-ink-muted'}>{item.icon}</span>
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}

        <div className="ml-auto shrink-0 md:ml-0 md:pt-4">
          <button
            type="button"
            onClick={onResetAll}
            className="flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-line-control px-3 text-xs font-medium text-ink-secondary hover:bg-hover hover:text-ink md:w-full"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset All Defaults</span>
            <span className="sm:hidden">Reset</span>
          </button>
        </div>
      </nav>

      {/* Main settings content */}
      <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
        <div className="mx-auto max-w-2xl space-y-6">
          {category === 'appearance' && (
            <section className="space-y-6">
              <div>
                <h2 className="text-base font-semibold text-ink">Appearance</h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Theme, accent tone, row spacing, and text size.
                </p>
              </div>

              <div className="rounded-xl border border-line bg-panel p-5 space-y-5">
                <div>
                  <div className="mb-2 text-xs font-medium text-ink">Theme</div>
                  <div className="grid grid-cols-3 gap-2" role="group" aria-label="Theme preference">
                    {(
                      [
                        { id: 'light' as AppearanceMode, label: 'Light', icon: <Sun className="h-4 w-4" /> },
                        { id: 'dark' as AppearanceMode, label: 'Dark', icon: <Moon className="h-4 w-4" /> },
                        { id: 'system' as AppearanceMode, label: 'System', icon: <Monitor className="h-4 w-4" /> },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={settings.appearance === opt.id}
                        onClick={() => onUpdate({ appearance: opt.id })}
                        className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-xs font-medium transition-colors ${
                          settings.appearance === opt.id
                            ? 'border-accent bg-accent-soft text-accent-ink'
                            : 'border-line-control bg-canvas text-ink-secondary hover:bg-hover hover:text-ink'
                        }`}
                      >
                        {opt.icon}
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-line pt-4">
                  <div className="mb-2 text-xs font-medium text-ink">Accent</div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {ACCENT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={settings.accent === opt.id}
                        onClick={() => onUpdate({ accent: opt.id })}
                        className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-xs font-medium transition-colors ${
                          settings.accent === opt.id
                            ? 'border-accent bg-accent-soft text-accent-ink'
                            : 'border-line-control bg-canvas text-ink-secondary hover:bg-hover hover:text-ink'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cs-density" className="mb-1.5 block text-xs font-medium text-ink">
                      Default Table Density
                    </label>
                    <select
                      id="cs-density"
                      value={settings.density}
                      onChange={(e) =>
                        onUpdate({ density: e.target.value as 'comfortable' | 'compact' })
                      }
                      className="h-9 w-full rounded-lg border border-line-control bg-canvas px-3 text-xs text-ink"
                    >
                      <option value="comfortable">Comfortable (two-line rows)</option>
                      <option value="compact">Compact (high density)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cs-fontscale" className="mb-1.5 block text-xs font-medium text-ink">
                      Typography Scale
                    </label>
                    <select
                      id="cs-fontscale"
                      value={settings.fontScale}
                      onChange={(e) => onUpdate({ fontScale: Number(e.target.value) as FontScale })}
                      className="h-9 w-full rounded-lg border border-line-control bg-canvas px-3 text-xs text-ink"
                    >
                      <option value={90}>90% — Small</option>
                      <option value={100}>100% — Default</option>
                      <option value={110}>110% — Large</option>
                      <option value={120}>120% — Extra Large</option>
                    </select>
                  </div>
                </div>
              </div>
            </section>
          )}

          {category === 'behavior' && (
            <section className="space-y-6">
              <div>
                <h2 className="text-base font-semibold text-ink">Startup & Window Behavior</h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Configure how Cull behaves when launching or closing the desktop window.
                </p>
              </div>
              <div className="divide-y divide-line rounded-xl border border-line bg-panel px-5 py-1">
                <SwitchRow
                  id="set-login"
                  label="Launch at system login"
                  description="Start Cull quietly in the background when you sign in to your desktop."
                  checked={settings.launchAtLogin}
                  onChange={(v) => onUpdate({ launchAtLogin: v })}
                />
                <SwitchRow
                  id="set-tray"
                  label="Minimize to system tray on close"
                  description="Keep the window accessible from the tray icon instead of quitting immediately."
                  checked={settings.minimizeToTray}
                  onChange={(v) => onUpdate({ minimizeToTray: v })}
                />
                <SwitchRow
                  id="set-restore"
                  label="Restore last active panel & filters"
                  description="Re-open your previous section and scan depth on next launch."
                  checked={settings.restoreLastSession}
                  onChange={(v) => onUpdate({ restoreLastSession: v })}
                />
              </div>
            </section>
          )}

          {category === 'keybindings' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-ink">Keyboard Shortcuts</h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    Click any binding to record a new shortcut. Press Escape to cancel capture.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdate({ keybindings: DEFAULT_KEYBINDINGS });
                    onNotify('Shortcuts reset to defaults');
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-control bg-panel px-3 text-xs font-medium text-ink hover:bg-hover"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset to Defaults
                </button>
              </div>

              <div className="divide-y divide-line rounded-xl border border-line bg-panel">
                {keyLabels.map((item) => {
                  const isRecording = recordingKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div>
                        <div className="text-xs font-medium text-ink">{item.label}</div>
                        <div className="mt-0.5 text-[11px] text-ink-muted">{item.desc}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecordingKey(isRecording ? null : item.key)}
                        onKeyDown={(e) => {
                          if (!isRecording) return;
                          e.preventDefault();
                          if (e.key === 'Escape') {
                            setRecordingKey(null);
                            return;
                          }
                          const combo = formatShortcutFromEvent(e);
                          if (combo) {
                            onUpdate({
                              keybindings: { ...settings.keybindings, [item.key]: combo },
                            });
                            setRecordingKey(null);
                            onNotify(`${item.label} bound to ${combo}`);
                          }
                        }}
                        className={`h-8 min-w-28 rounded-md border px-3 font-mono text-[11px] font-medium transition-colors ${
                          isRecording
                            ? 'border-accent bg-accent-soft text-accent-ink'
                            : 'border-line-control bg-canvas text-ink hover:bg-hover'
                        }`}
                      >
                        {isRecording ? 'Press keys…' : settings.keybindings[item.key]}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {category === 'storage' && (
            <section className="space-y-6">
              <div>
                <h2 className="text-base font-semibold text-ink">Data, Storage & Privacy</h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Manage local backup paths, default scan depth, settings backups, and offline mode.
                </p>
              </div>

              <div className="space-y-4 rounded-xl border border-line bg-panel p-5">
                <div>
                  <label htmlFor="cs-backup-path" className="mb-1.5 block text-xs font-medium text-ink">
                    Backup & Snapshot Location
                  </label>
                  <input
                    id="cs-backup-path"
                    type="text"
                    value={settings.backupLocation}
                    onChange={(e) => onUpdate({ backupLocation: e.target.value })}
                    className="h-9 w-full rounded-lg border border-line-control bg-canvas px-3 font-mono text-xs text-ink"
                  />
                </div>

                <div>
                  <label htmlFor="cs-scan-depth" className="mb-1.5 block text-xs font-medium text-ink">
                    Default Leftover Scan Depth
                  </label>
                  <select
                    id="cs-scan-depth"
                    value={settings.defaultScanDepth}
                    onChange={(e) => onUpdate({ defaultScanDepth: e.target.value as ScanDepth })}
                    className="h-9 w-full rounded-lg border border-line-control bg-canvas px-3 text-xs text-ink"
                  >
                    <option value="safe">Safe (caches & logs only)</option>
                    <option value="moderate">Moderate (AppData & HKCU keys)</option>
                    <option value="advanced">Advanced (ProgramData & HKLM keys)</option>
                  </select>
                </div>

                <div className="border-t border-line pt-1">
                  <SwitchRow
                    id="set-offline"
                    label="Offline-only mode"
                    description="Disable all network requests, update checks, and remote metadata lookups."
                    checked={settings.offlineMode}
                    onChange={(v) => onUpdate({ offlineMode: v })}
                  />
                </div>

                <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-control bg-canvas px-3 text-xs font-medium text-ink hover:bg-hover"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Settings (JSON)
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-control bg-canvas px-3 text-xs font-medium text-ink hover:bg-hover"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import Settings
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={onClearCache}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-danger-line bg-danger-soft px-3 text-xs font-medium text-danger-ink hover:opacity-90"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Cached History
                  </button>
                </div>
              </div>
            </section>
          )}

          {category === 'accessibility' && (
            <section className="space-y-6">
              <div>
                <h2 className="text-base font-semibold text-ink">Accessibility & Notifications</h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Override OS high-contrast and motion preferences, and tune completion alerts.
                </p>
              </div>

              <div className="divide-y divide-line rounded-xl border border-line bg-panel px-5 py-1">
                <SwitchRow
                  id="set-hc"
                  label="High contrast mode"
                  description="Increase border weight, ink contrast, and surface separation across both light and dark themes."
                  checked={settings.highContrast}
                  onChange={(v) => onUpdate({ highContrast: v })}
                />
                <SwitchRow
                  id="set-motion"
                  label="Reduce motion"
                  description="Disable transitions and animated spinners even if your OS allows animation."
                  checked={settings.reducedMotion}
                  onChange={(v) => onUpdate({ reducedMotion: v })}
                />
                <SwitchRow
                  id="set-dwc"
                  label="Differentiate without color"
                  description="Always display explicit shape/symbol prefixes alongside risk and status labels."
                  checked={settings.differentiateWithoutColor}
                  onChange={(v) => onUpdate({ differentiateWithoutColor: v })}
                />
              </div>

              <div className="divide-y divide-line rounded-xl border border-line bg-panel px-5 py-1">
                <div className="flex items-center gap-2 py-3 text-xs font-semibold text-ink">
                  <Bell className="h-3.5 w-3.5 text-ink-muted" />
                  Notifications
                </div>
                <SwitchRow
                  id="set-notif"
                  label="Enable desktop notifications"
                  description="Master toggle for completion alerts (errors always appear inline)."
                  checked={settings.notificationsEnabled}
                  onChange={(v) => onUpdate({ notificationsEnabled: v })}
                />
                <SwitchRow
                  id="set-notif-batch"
                  label="Notify when batch uninstall finishes"
                  description="Alert with reclaimed disk size once queued uninstallers complete."
                  checked={settings.notifyBatchDone}
                  onChange={(v) => onUpdate({ notifyBatchDone: v })}
                />
                <SwitchRow
                  id="set-notif-su"
                  label="Notify on startup item changes"
                  description="Show confirmation alerts when background launch entries change."
                  checked={settings.notifyStartupChange}
                  onChange={(v) => onUpdate({ notifyStartupChange: v })}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
