import {
  InstalledApp,
  InstallSnapshot,
  JunkGroup,
  LeftoverItem,
  RunningProcess,
  StartupItem,
  BatchPreset,
  ScanDepth,
} from './types';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDate(iso: string): string {
  if (!iso || iso === 'Unknown') return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatLastUsed(days: number): string {
  if (days < 0) return '—';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y+ ago`;
}

export function getAppInitials(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

export const INITIAL_APPS: InstalledApp[] = [
  {
    id: 'adobe-cc',
    name: 'Adobe Creative Cloud',
    publisher: 'Adobe Inc.',
    version: '6.4.0.361',
    sizeBytes: 1.84 * GB,
    installDate: '2024-03-18',
    lastUsedDaysAgo: 142,
    installPath: 'C:\\Program Files\\Adobe\\Adobe Creative Cloud',
    uninstallCommand: '"C:\\Program Files (x86)\\Adobe\\Adobe Creative Cloud\\Utils\\Creative Cloud Uninstaller.exe"',
    quietUninstallCommand: '"C:\\Program Files (x86)\\Adobe\\Adobe Creative Cloud\\Utils\\Creative Cloud Uninstaller.exe" --mode=silent',
    source: 'win32',
    category: 'media',
    isSystem: false,
    estimatedLeftovers: 18,
    iconColor: '#dc2626',
  },
  {
    id: 'steam-client',
    name: 'Steam Client',
    publisher: 'Valve Corporation',
    version: '2.10.91.91',
    sizeBytes: 1.12 * GB,
    installDate: '2023-11-04',
    lastUsedDaysAgo: 3,
    installPath: 'C:\\Program Files (x86)\\Steam',
    uninstallCommand: '"C:\\Program Files (x86)\\Steam\\uninstall.exe"',
    quietUninstallCommand: '"C:\\Program Files (x86)\\Steam\\uninstall.exe" /S',
    source: 'win32',
    category: 'gaming',
    isSystem: false,
    estimatedLeftovers: 9,
    iconColor: '#2563eb',
  },
  {
    id: 'epic-games',
    name: 'Epic Games Launcher',
    publisher: 'Epic Games, Inc.',
    version: '17.3.1',
    sizeBytes: 980 * MB,
    installDate: '2024-01-22',
    lastUsedDaysAgo: 196,
    installPath: 'C:\\Program Files (x86)\\Epic Games',
    uninstallCommand: 'MsiExec.exe /X{A81B2C4D-98EF-4A12-9012-EPICLAUNCHER}',
    quietUninstallCommand: 'MsiExec.exe /X{A81B2C4D-98EF-4A12-9012-EPICLAUNCHER} /qn',
    source: 'win32',
    category: 'gaming',
    isSystem: false,
    estimatedLeftovers: 14,
    iconColor: '#475569',
  },
  {
    id: 'teams-classic',
    name: 'Microsoft Teams (Classic)',
    publisher: 'Microsoft Corporation',
    version: '1.7.00.19353',
    sizeBytes: 642 * MB,
    installDate: '2023-08-09',
    lastUsedDaysAgo: 215,
    installPath: 'C:\\Users\\User\\AppData\\Local\\Microsoft\\Teams',
    uninstallCommand: '"C:\\Users\\User\\AppData\\Local\\Microsoft\\Teams\\Update.exe" --uninstall',
    quietUninstallCommand: '"C:\\Users\\User\\AppData\\Local\\Microsoft\\Teams\\Update.exe" --uninstall -s',
    source: 'win32',
    category: 'bloatware',
    isSystem: false,
    estimatedLeftovers: 12,
    iconColor: '#4f46e5',
  },
  {
    id: 'mcafee-webadvisor',
    name: 'McAfee WebAdvisor',
    publisher: 'McAfee, LLC',
    version: '4.1.1.482',
    sizeBytes: 184 * MB,
    installDate: '2023-05-12',
    lastUsedDaysAgo: 310,
    installPath: 'C:\\Program Files\\McAfee\\WebAdvisor',
    uninstallCommand: '"C:\\Program Files\\McAfee\\WebAdvisor\\Uninstaller.exe"',
    quietUninstallCommand: '"C:\\Program Files\\McAfee\\WebAdvisor\\Uninstaller.exe" /s',
    source: 'win32',
    category: 'bloatware',
    isSystem: false,
    estimatedLeftovers: 16,
    iconColor: '#b91c1c',
  },
  {
    id: 'unity-hub',
    name: 'Unity Hub',
    publisher: 'Unity Technologies',
    version: '3.9.1',
    sizeBytes: 428 * MB,
    installDate: '2024-06-14',
    lastUsedDaysAgo: 108,
    installPath: 'C:\\Program Files\\Unity Hub',
    uninstallCommand: '"C:\\Program Files\\Unity Hub\\Uninstall Unity Hub.exe"',
    quietUninstallCommand: '"C:\\Program Files\\Unity Hub\\Uninstall Unity Hub.exe" /S',
    source: 'win32',
    category: 'dev',
    isSystem: false,
    estimatedLeftovers: 8,
    iconColor: '#334155',
  },
  {
    id: 'docker-desktop',
    name: 'Docker Desktop',
    publisher: 'Docker Inc.',
    version: '4.35.1',
    sizeBytes: 2.41 * GB,
    installDate: '2024-09-02',
    lastUsedDaysAgo: 1,
    installPath: 'C:\\Program Files\\Docker\\Docker',
    uninstallCommand: '"C:\\Program Files\\Docker\\Docker\\Docker Desktop Installer.exe" uninstall',
    quietUninstallCommand: '"C:\\Program Files\\Docker\\Docker\\Docker Desktop Installer.exe" uninstall --quiet',
    source: 'win32',
    category: 'dev',
    isSystem: false,
    estimatedLeftovers: 11,
    iconColor: '#0284c7',
  },
  {
    id: 'slack-desktop',
    name: 'Slack',
    publisher: 'Slack Technologies',
    version: '4.41.97',
    sizeBytes: 386 * MB,
    installDate: '2024-02-11',
    lastUsedDaysAgo: 0,
    installPath: 'C:\\Users\\User\\AppData\\Local\\slack',
    uninstallCommand: '"C:\\Users\\User\\AppData\\Local\\slack\\Update.exe" --uninstall',
    quietUninstallCommand: '"C:\\Users\\User\\AppData\\Local\\slack\\Update.exe" --uninstall -s',
    source: 'win32',
    category: 'utility',
    isSystem: false,
    estimatedLeftovers: 6,
    iconColor: '#7c3aed',
  },
  {
    id: 'spotify-client',
    name: 'Spotify',
    publisher: 'Spotify AB',
    version: '1.2.49.439',
    sizeBytes: 412 * MB,
    installDate: '2024-04-28',
    lastUsedDaysAgo: 0,
    installPath: 'C:\\Users\\User\\AppData\\Roaming\\Spotify',
    uninstallCommand: '"C:\\Users\\User\\AppData\\Roaming\\Spotify\\Spotify.exe" /uninstall',
    quietUninstallCommand: '"C:\\Users\\User\\AppData\\Roaming\\Spotify\\Spotify.exe" /uninstall /silent',
    source: 'store',
    category: 'media',
    isSystem: false,
    estimatedLeftovers: 7,
    iconColor: '#16a34a',
  },
  {
    id: 'skype-legacy',
    name: 'Skype',
    publisher: 'Microsoft Corporation',
    version: '8.126.0.207',
    sizeBytes: 318 * MB,
    installDate: '2023-05-12',
    lastUsedDaysAgo: 402,
    installPath: 'C:\\Program Files (x86)\\Microsoft\\Skype for Desktop',
    uninstallCommand: '"C:\\Program Files (x86)\\Microsoft\\Skype for Desktop\\unins000.exe"',
    quietUninstallCommand: '"C:\\Program Files (x86)\\Microsoft\\Skype for Desktop\\unins000.exe" /VERYSILENT',
    source: 'store',
    category: 'bloatware',
    isSystem: false,
    estimatedLeftovers: 10,
    iconColor: '#0ea5e9',
  },
  {
    id: 'obs-studio',
    name: 'OBS Studio',
    publisher: 'OBS Project',
    version: '30.2.3',
    sizeBytes: 514 * MB,
    installDate: '2024-07-04',
    lastUsedDaysAgo: 19,
    installPath: 'C:\\Program Files\\obs-studio',
    uninstallCommand: '"C:\\Program Files\\obs-studio\\uninstall.exe"',
    quietUninstallCommand: '"C:\\Program Files\\obs-studio\\uninstall.exe" /S',
    source: 'win32',
    category: 'media',
    isSystem: false,
    estimatedLeftovers: 5,
    iconColor: '#1e293b',
  },
  {
    id: 'oracle-java-8',
    name: 'Java 8 Update 421 (64-bit)',
    publisher: 'Oracle Corporation',
    version: '8.0.4210.9',
    sizeBytes: 245 * MB,
    installDate: '2023-10-15',
    lastUsedDaysAgo: 264,
    installPath: 'C:\\Program Files\\Java\\jre1.8.0_421',
    uninstallCommand: 'MsiExec.exe /X{26A24AE4-039D-4CA4-87B4-2F64180421F0}',
    quietUninstallCommand: 'MsiExec.exe /X{26A24AE4-039D-4CA4-87B4-2F64180421F0} /qn',
    source: 'win32',
    category: 'dev',
    isSystem: false,
    estimatedLeftovers: 8,
    iconColor: '#d97706',
  },
  {
    id: 'winrar',
    name: 'WinRAR 7.01 (64-bit)',
    publisher: 'win.rar GmbH',
    version: '7.01',
    sizeBytes: 14 * MB,
    installDate: '2023-07-21',
    lastUsedDaysAgo: 132,
    installPath: 'C:\\Program Files\\WinRAR',
    uninstallCommand: '"C:\\Program Files\\WinRAR\\uninstall.exe"',
    quietUninstallCommand: '"C:\\Program Files\\WinRAR\\uninstall.exe" /S',
    source: 'win32',
    category: 'utility',
    isSystem: false,
    estimatedLeftovers: 4,
    iconColor: '#9333ea',
  },
  {
    id: 'dropbox-sync',
    name: 'Dropbox',
    publisher: 'Dropbox, Inc.',
    version: '208.4.5824',
    sizeBytes: 576 * MB,
    installDate: '2024-01-05',
    lastUsedDaysAgo: 175,
    installPath: 'C:\\Program Files (x86)\\Dropbox\\Client',
    uninstallCommand: '"C:\\Program Files (x86)\\Dropbox\\Client\\DropboxUninstaller.exe"',
    quietUninstallCommand: '"C:\\Program Files (x86)\\Dropbox\\Client\\DropboxUninstaller.exe" /UninstallType:Silent',
    source: 'win32',
    category: 'utility',
    isSystem: false,
    estimatedLeftovers: 13,
    iconColor: '#2563eb',
  },
  {
    id: 'brave-browser',
    name: 'Brave Browser',
    publisher: 'Brave Software, Inc.',
    version: '130.1.71.114',
    sizeBytes: 628 * MB,
    installDate: '2024-05-19',
    lastUsedDaysAgo: 12,
    installPath: 'C:\\Program Files\\BraveSoftware\\Brave-Browser',
    uninstallCommand: '"C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\130.1.71.114\\Installer\\setup.exe" --uninstall',
    quietUninstallCommand: '"C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\130.1.71.114\\Installer\\setup.exe" --uninstall --force-uninstall',
    source: 'win32',
    category: 'browser',
    isSystem: false,
    estimatedLeftovers: 7,
    iconColor: '#ea580c',
  },
  {
    id: 'cortana-pkg',
    name: 'Windows Copilot Runtime',
    publisher: 'Microsoft Corporation',
    version: '24H2.104',
    sizeBytes: 210 * MB,
    installDate: '2024-10-01',
    lastUsedDaysAgo: 95,
    installPath: 'C:\\Windows\\SystemApps\\Microsoft.Windows.Copilot',
    uninstallCommand: 'powershell Remove-AppxPackage Microsoft.Windows.Copilot',
    quietUninstallCommand: 'powershell Remove-AppxPackage -Package Microsoft.Windows.Copilot',
    source: 'store',
    category: 'bloatware',
    isSystem: true,
    estimatedLeftovers: 5,
    iconColor: '#0891b2',
  },
];

export const INITIAL_ORPHAN_LEFTOVERS: LeftoverItem[] = [
  {
    id: 'orph-1',
    appId: 'orphan-origin',
    appName: 'EA Origin (Uninstalled)',
    path: 'C:\\ProgramData\\Origin\\Logs',
    kind: 'folder',
    sizeBytes: 186 * MB,
    risk: 'safe',
    selected: true,
    note: 'Cached launcher logs from previously removed app',
  },
  {
    id: 'orph-2',
    appId: 'orphan-origin',
    appName: 'EA Origin (Uninstalled)',
    path: 'HKCU\\Software\\Electronic Arts\\Origin',
    kind: 'registry',
    sizeBytes: 4 * 1024,
    risk: 'safe',
    selected: true,
    note: 'Dead user configuration key',
  },
  {
    id: 'orph-3',
    appId: 'orphan-bluestacks',
    appName: 'BlueStacks 5 (Uninstalled)',
    path: 'C:\\ProgramData\\BlueStacks_nxt\\Engine',
    kind: 'folder',
    sizeBytes: 1.42 * GB,
    risk: 'moderate',
    selected: true,
    note: 'Residual virtual disk cache left after uninstall',
  },
  {
    id: 'orph-4',
    appId: 'orphan-bluestacks',
    appName: 'BlueStacks 5 (Uninstalled)',
    path: 'HKLM\\Software\\BlueStacks_nxt',
    kind: 'registry',
    sizeBytes: 8 * 1024,
    risk: 'moderate',
    selected: false,
    note: 'Orphaned machine registration entry',
  },
  {
    id: 'orph-5',
    appId: 'orphan-zoom',
    appName: 'Zoom Workplace (Old Build)',
    path: 'C:\\Users\\User\\AppData\\Roaming\\Zoom\\bin_old',
    kind: 'folder',
    sizeBytes: 342 * MB,
    risk: 'safe',
    selected: true,
    note: 'Superseded installer binaries',
  },
  {
    id: 'orph-6',
    appId: 'orphan-nvidia',
    appName: 'NVIDIA GeForce Experience',
    path: 'C:\\ProgramData\\NVIDIA Corporation\\Downloader',
    kind: 'cache',
    sizeBytes: 2.15 * GB,
    risk: 'safe',
    selected: true,
    note: 'Downloaded driver setup packages no longer needed',
  },
  {
    id: 'orph-7',
    appId: 'orphan-ccleaner',
    appName: 'CCleaner (Uninstalled)',
    path: 'HKLM\\Software\\Piriform\\CCleaner',
    kind: 'registry',
    sizeBytes: 2 * 1024,
    risk: 'advanced',
    selected: false,
    note: 'Legacy licensing & scan state key',
  },
  {
    id: 'orph-8',
    appId: 'orphan-gimp',
    appName: 'GIMP 2.10 (Uninstalled)',
    path: 'C:\\Users\\User\\AppData\\Local\\gegl-0.4\\swap',
    kind: 'cache',
    sizeBytes: 428 * MB,
    risk: 'safe',
    selected: true,
    note: 'Temporary image tile swap cache',
  },
];

export const INITIAL_STARTUP_ITEMS: StartupItem[] = [
  {
    id: 'su-adobe',
    name: 'Adobe Creative Cloud Helper',
    publisher: 'Adobe Inc.',
    location: 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    command: '"C:\\Program Files\\Adobe\\Adobe Creative Cloud\\ACC\\Creative Cloud.exe" --showwindow=false',
    impact: 'high',
    enabled: true,
  },
  {
    id: 'su-teams',
    name: 'Microsoft Teams',
    publisher: 'Microsoft Corporation',
    location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    command: '"C:\\Users\\User\\AppData\\Local\\Microsoft\\Teams\\Update.exe" --processStart "Teams.exe"',
    impact: 'high',
    enabled: true,
  },
  {
    id: 'su-epic',
    name: 'EpicGamesLauncher',
    publisher: 'Epic Games, Inc.',
    location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    command: '"C:\\Program Files (x86)\\Epic Games\\Launcher\\Portal\\Binaries\\Win64\\EpicGamesLauncher.exe" -silent',
    impact: 'high',
    enabled: true,
  },
  {
    id: 'su-steam',
    name: 'Steam',
    publisher: 'Valve Corporation',
    location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    command: '"C:\\Program Files (x86)\\Steam\\steam.exe" -silent',
    impact: 'medium',
    enabled: true,
  },
  {
    id: 'su-dropbox',
    name: 'Dropbox Update Agent',
    publisher: 'Dropbox, Inc.',
    location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    command: '"C:\\Program Files (x86)\\Dropbox\\Update\\DropboxUpdate.exe" /c',
    impact: 'medium',
    enabled: true,
  },
  {
    id: 'su-spotify',
    name: 'Spotify Web Helper',
    publisher: 'Spotify AB',
    location: 'Startup Folder',
    command: '"C:\\Users\\User\\AppData\\Roaming\\Spotify\\Spotify.exe" --autostart',
    impact: 'low',
    enabled: false,
  },
  {
    id: 'su-docker',
    name: 'Docker Desktop',
    publisher: 'Docker Inc.',
    location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    command: '"C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe"',
    impact: 'high',
    enabled: false,
  },
  {
    id: 'su-slack',
    name: 'Slack',
    publisher: 'Slack Technologies',
    location: 'Startup Folder',
    command: '"C:\\Users\\User\\AppData\\Local\\slack\\slack.exe" --startup',
    impact: 'medium',
    enabled: true,
  },
];

export const INITIAL_JUNK_GROUPS: JunkGroup[] = [
  {
    id: 'junk-user-temp',
    name: 'User Temporary Files',
    description: 'Residual installer unpack files and session scratch data',
    path: 'C:\\Users\\User\\AppData\\Local\\Temp',
    sizeBytes: 1.64 * GB,
    fileCount: 4120,
    selected: true,
  },
  {
    id: 'junk-shader',
    name: 'DirectX & GPU Shader Cache',
    description: 'Pre-compiled shader artifacts that rebuild automatically',
    path: 'C:\\Users\\User\\AppData\\Local\\D3DSCache',
    sizeBytes: 842 * MB,
    fileCount: 684,
    selected: true,
  },
  {
    id: 'junk-browser',
    name: 'Browser Disk Caches',
    description: 'Cached media and scripts across installed browsers',
    path: 'C:\\Users\\User\\AppData\\Local\\Google\\Chrome\\User Data\\Cache',
    sizeBytes: 1.28 * GB,
    fileCount: 9512,
    selected: true,
  },
  {
    id: 'junk-crash',
    name: 'Crash Dumps & Error Reports',
    description: 'Old WER minidumps and diagnostic logs',
    path: 'C:\\Users\\User\\AppData\\Local\\CrashDumps',
    sizeBytes: 318 * MB,
    fileCount: 47,
    selected: true,
  },
  {
    id: 'junk-win-update',
    name: 'Windows Update Download Cache',
    description: 'Previously installed update payloads ready to prune',
    path: 'C:\\Windows\\SoftwareDistribution\\Download',
    sizeBytes: 2.09 * GB,
    fileCount: 312,
    selected: false,
  },
  {
    id: 'junk-recycle',
    name: 'Recycle Bin Overflow',
    description: 'Files awaiting final purge across local drives',
    path: 'C:\\$Recycle.Bin',
    sizeBytes: 915 * MB,
    fileCount: 128,
    selected: false,
  },
];

export const INITIAL_PROCESSES: RunningProcess[] = [
  { pid: 4120, name: 'Creative Cloud.exe', memory: '412 MB', appId: 'adobe-cc', path: 'C:\\Program Files\\Adobe\\Adobe Creative Cloud' },
  { pid: 8834, name: 'EpicGamesLauncher.exe', memory: '286 MB', appId: 'epic-games', path: 'C:\\Program Files (x86)\\Epic Games' },
  { pid: 2291, name: 'Teams.exe', memory: '524 MB', appId: 'teams-classic', path: 'C:\\Users\\User\\AppData\\Local\\Microsoft\\Teams' },
  { pid: 6148, name: 'McAfeeWebAdvisor.exe', memory: '98 MB', appId: 'mcafee-webadvisor', path: 'C:\\Program Files\\McAfee\\WebAdvisor' },
  { pid: 5510, name: 'Spotify.exe', memory: '245 MB', appId: 'spotify-client', path: 'C:\\Users\\User\\AppData\\Roaming\\Spotify' },
  { pid: 10432, name: 'Dropbox.exe', memory: '176 MB', appId: 'dropbox-sync', path: 'C:\\Program Files (x86)\\Dropbox\\Client' },
  { pid: 7312, name: 'UnityHub.exe', memory: '198 MB', appId: 'unity-hub', path: 'C:\\Program Files\\Unity Hub' },
];

export const DEFAULT_PRESETS: BatchPreset[] = [
  {
    id: 'preset-bloatware',
    name: 'Bloatware Sweep',
    description: 'Pre-installed utilities and legacy messaging tools',
    appIds: ['mcafee-webadvisor', 'teams-classic', 'skype-legacy'],
  },
  {
    id: 'preset-unused',
    name: 'Unused > 120 Days',
    description: 'Large desktop apps you have not launched recently',
    appIds: ['adobe-cc', 'epic-games', 'oracle-java-8', 'dropbox-sync'],
  },
];

export function generateLeftoversForApps(apps: InstalledApp[], depth: ScanDepth): LeftoverItem[] {
  const out: LeftoverItem[] = [];
  for (const app of apps) {
    const slug = app.name.replace(/[^a-zA-Z0-9]/g, '');
    // Safe tier items (caches, logs, dead shortcuts)
    out.push({
      id: `${app.id}-cache`,
      appId: app.id,
      appName: app.name,
      path: `C:\\Users\\User\\AppData\\Local\\${slug}\\Cache`,
      kind: 'cache',
      sizeBytes: Math.max(8 * MB, Math.round(app.sizeBytes * 0.14)),
      risk: 'safe',
      selected: true,
      note: 'Temporary app cache & shader files',
    });
    out.push({
      id: `${app.id}-logs`,
      appId: app.id,
      appName: app.name,
      path: `C:\\Users\\User\\AppData\\Local\\${slug}\\Logs`,
      kind: 'folder',
      sizeBytes: Math.max(2 * MB, Math.round(app.sizeBytes * 0.03)),
      risk: 'safe',
      selected: true,
      note: 'Diagnostic logs and crash reports',
    });

    if (depth === 'moderate' || depth === 'advanced') {
      out.push({
        id: `${app.id}-roaming`,
        appId: app.id,
        appName: app.name,
        path: `C:\\Users\\User\\AppData\\Roaming\\${slug}`,
        kind: 'folder',
        sizeBytes: Math.max(4 * MB, Math.round(app.sizeBytes * 0.06)),
        risk: 'moderate',
        selected: depth === 'advanced',
        note: 'User preferences and workspace state',
      });
      out.push({
        id: `${app.id}-reg-hkcu`,
        appId: app.id,
        appName: app.name,
        path: `HKCU\\Software\\${app.publisher.split(/[,\s]/)[0]}\\${slug}`,
        kind: 'registry',
        sizeBytes: 6 * 1024,
        risk: 'moderate',
        selected: depth === 'advanced',
        note: 'Per-user registry configuration hive',
      });
    }

    if (depth === 'advanced') {
      out.push({
        id: `${app.id}-programdata`,
        appId: app.id,
        appName: app.name,
        path: `C:\\ProgramData\\${slug}`,
        kind: 'folder',
        sizeBytes: Math.max(10 * MB, Math.round(app.sizeBytes * 0.08)),
        risk: 'advanced',
        selected: false,
        note: 'Shared machine data & service manifests',
      });
      out.push({
        id: `${app.id}-reg-hklm`,
        appId: app.id,
        appName: app.name,
        path: `HKLM\\Software\\WOW6432Node\\${slug}`,
        kind: 'registry',
        sizeBytes: 12 * 1024,
        risk: 'advanced',
        selected: false,
        note: 'Machine-wide uninstall & class registration key',
      });
    }
  }
  return out;
}

export const INITIAL_SNAPSHOTS: InstallSnapshot[] = [
  {
    id: 'snap-baseline',
    name: 'Before Creative Suite',
    createdAt: Date.now() - 1000 * 60 * 60 * 48,
    entryCount: 412,
    registryCount: 128,
  },
];

