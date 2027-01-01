export type NavSection =
  | 'apps'
  | 'queue'
  | 'leftovers'
  | 'startup'
  | 'junk'
  | 'monitor'
  | 'hunter'
  | 'history'
  | 'settings';

export type AppearanceMode = 'light' | 'dark' | 'system';
export type AccentTheme = 'slate' | 'crimson' | 'plum' | 'mono';
export type FontScale = 90 | 100 | 110 | 120;

export interface KeybindingMap {
  search: string;
  batchDelete: string;
  undo: string;
  refresh: string;
  settings: string;
  selectAll: string;
}

export interface AppSettings {
  appearance: AppearanceMode;
  accent: AccentTheme;
  density: 'comfortable' | 'compact';
  fontScale: FontScale;
  reducedMotion: boolean;
  highContrast: boolean;
  differentiateWithoutColor: boolean;
  launchAtLogin: boolean;
  minimizeToTray: boolean;
  restoreLastSession: boolean;
  defaultScanDepth: ScanDepth;
  backupLocation: string;
  offlineMode: boolean;
  notificationsEnabled: boolean;
  notifyBatchDone: boolean;
  notifyStartupChange: boolean;
  keybindings: KeybindingMap;
}

export type ScanDepth = 'safe' | 'moderate' | 'advanced';

export type RiskLevel = 'safe' | 'moderate' | 'advanced';

export type AppSource = 'win32' | 'store' | 'macos' | 'linux';

export type PackageManager = 'appx' | 'msi' | 'winget' | 'brew' | 'flatpak';

export type AppCategory = 'desktop' | 'browser' | 'media' | 'utility' | 'gaming' | 'dev' | 'bloatware';

export interface InstalledApp {
  id: string;
  name: string;
  publisher: string;
  version: string;
  sizeBytes: number;
  installDate: string;
  lastUsedDaysAgo: number;
  installPath: string;
  uninstallCommand: string;
  quietUninstallCommand: string;
  registryKey?: string;
  source: AppSource;
  packageManager?: PackageManager;
  packageId?: string;
  category: AppCategory;
  isSystem: boolean;
  estimatedLeftovers: number;
  iconColor?: string;
}

export type LeftoverKind = 'file' | 'folder' | 'registry' | 'cache';

export interface LeftoverItem {
  id: string;
  appId: string;
  appName: string;
  path: string;
  kind: LeftoverKind;
  sizeBytes: number;
  risk: RiskLevel;
  selected: boolean;
  note?: string;
}

export interface StartupItem {
  id: string;
  name: string;
  publisher: string;
  location: string;
  command: string;
  impact: 'low' | 'medium' | 'high';
  enabled: boolean;
}

export interface JunkGroup {
  id: string;
  name: string;
  description?: string;
  path: string;
  sizeBytes: number;
  fileCount: number;
  selected: boolean;
}

export interface InstallSnapshot {
  id: string;
  name: string;
  createdAt: number;
  entryCount: number;
  registryCount: number;
}

export interface SnapshotDiffResult {
  snapshotId: string;
  snapshotName: string;
  comparedAt: number;
  added: LeftoverItem[];
}

export interface RunningProcess {
  pid: number;
  name: string;
  memory: string;
  appId?: string;
  path?: string;
}

export interface BatchPreset {
  id: string;
  name: string;
  description: string;
  appIds: string[];
}

export interface HistoryRecord {
  id: string;
  timestamp: number;
  action: 'batch-uninstall' | 'leftover-clean' | 'junk-clean' | 'force-remove';
  title: string;
  appsRemoved: string[];
  leftoversRemoved: number;
  freedBytes: number;
  mode: 'trash' | 'permanent';
  depth: ScanDepth;
  restored?: boolean;
  itemsSnapshot?: { appName: string; path: string; kind: LeftoverKind; sizeBytes: number }[];
}

export interface BatchOptions {
  depth: ScanDepth;
  silentMode: boolean;
  createBackup: boolean;
  autoSelectSafe: boolean;
  permanentDelete: boolean;
}

export interface UpdateCheckResult {
  ok: boolean;
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl: string;
  downloadUrl: string;
  publishedAt: string;
  notes: string;
  error: string;
  message?: string;
}

export interface CleanSweepBridge {
  isDesktop: boolean;
  platform: string;
  version: string;
  suiteTheme?: string;
  checkForUpdates?: () => Promise<UpdateCheckResult>;
  openRelease?: (url?: string) => Promise<{ ok: boolean }>;
  onOpenUpdates?: (callback: () => void) => () => void;
  getPathForFile?: (file: File) => string;
  listInstalledApps: () => Promise<InstalledApp[] | { error: string }>;
  uninstallApp: (payload: {
    app: InstalledApp;
    silent: boolean;
    forceRemove: boolean;
  }) => Promise<{ ok: boolean; method?: string; error?: string }>;
  scanLeftovers: (payload: {
    apps: InstalledApp[];
    depth: ScanDepth;
    orphansOnly?: boolean;
  }) => Promise<LeftoverItem[] | { error: string }>;
  deleteLeftovers: (payload: {
    items: LeftoverItem[];
    permanent: boolean;
  }) => Promise<{ id: string; ok: boolean; error?: string }[]>;
  listStartupItems: () => Promise<StartupItem[]>;
  toggleStartupItem: (payload: {
    item: StartupItem;
    enabled: boolean;
  }) => Promise<{ ok: boolean; id?: string; enabled: boolean; location?: string; error?: string }>;
  scanJunk: () => Promise<JunkGroup[]>;
  cleanJunk: (paths: string[]) => Promise<{
    ok: boolean;
    cleaned: number;
    failed?: number;
    results?: { path: string; ok: boolean; cleaned: number; failed: number; error?: string }[];
  }>;
  listRunningProcesses: () => Promise<RunningProcess[]>;
  killProcess: (pid: number) => Promise<{ ok: boolean; error?: string }>;
  openPath: (targetPath: string) => Promise<{ ok: boolean }>;
  pickTargetFile: () => Promise<string | null>;
  exportReport: (payload: {
    defaultName: string;
    content: string;
  }) => Promise<{ ok: boolean; filePath?: string }>;
  takeSnapshot: (name?: string) => Promise<InstallSnapshot | { error: string }>;
  listSnapshots: () => Promise<InstallSnapshot[]>;
  diffSnapshot: (id: string) => Promise<SnapshotDiffResult | { error: string }>;
  deleteSnapshot: (id: string) => Promise<{ ok: boolean }>;
  launchHunterOverlay: () => Promise<{ ok: boolean }>;
  closeHunterOverlay: () => Promise<{ ok: boolean }>;
  onHunterPicked: (callback: (filePath: string) => void) => () => void;
}

declare global {
  interface Window {
    cleanSweepAPI?: CleanSweepBridge;
  }
}
