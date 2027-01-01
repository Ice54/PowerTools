const { app, BrowserWindow, ipcMain, Menu, shell, dialog, screen } = require('electron');
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { readSuiteTheme } = require('./suite-theme.cjs');
const { checkForUpdates, openRelease } = require('./updates.cjs');
const {
  buildWindowsUninstallCommand,
  runWindowsUninstallCommand,
  deriveForceRemovePaths,
  isUninstallRegistryKey,
  deleteWindowsRegistryKey,
  removePathWithPrivileges,
  extractMsiProductCode,
} = require('./win-uninstall.cjs');

const execFileAsync = promisify(execFile);
const suiteTheme = readSuiteTheme();

const WIN_RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const WIN_DISABLED_RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CleanSweepDisabledRun';

let mainWin = null;
let hunterWin = null;

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 640,
    minHeight: 520,
    title: 'Cull',
    backgroundColor: '#131416',
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: [
        `--cs-version=${app.getVersion()}`,
        `--cs-suite-theme=${suiteTheme}`,
      ],
    },
  });

  const indexPath = path.join(__dirname, 'web-dist', 'index.html');
  mainWin.loadFile(indexPath);

  mainWin.on('closed', () => {
    mainWin = null;
    if (hunterWin && !hunterWin.isDestroyed()) {
      hunterWin.close();
      hunterWin = null;
    }
  });

  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  const menu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        { role: 'reload' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Check for Updates...',
          click: () => mainWin?.webContents.send('cs:open-updates'),
        },
        {
          label: 'PowerTools on GitHub',
          click: () => shell.openExternal('https://github.com/Ice54/PowerTools'),
        },
        {
          label: 'About Cull',
          click: () =>
            dialog.showMessageBox(mainWin, {
              type: 'info',
              title: 'About Cull',
              message: `Cull v${app.getVersion()}`,
              detail:
                'Free, open-source desktop batch uninstaller with leftover scanning, install snapshots, startup management, and Hunter Mode.\n100% local — no telemetry or cloud uploads.',
            }),
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

function createHunterOverlay() {
  if (hunterWin && !hunterWin.isDestroyed()) {
    hunterWin.focus();
    return;
  }
  const { width } = screen.getPrimaryDisplay().workAreaSize;
  hunterWin = new BrowserWindow({
    width: 248,
    height: 60,
    x: Math.max(24, width - 276),
    y: 44,
    frame: false,
    transparent: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#191b1e',
    title: 'Cull Hunter',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    height: 60px;
    background: #191b1e;
    color: #e8eaed;
    font-family: "Segoe UI Variable Text", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
    border: 1px solid #2a2d33;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px 0 12px;
    user-select: none;
    -webkit-app-region: drag;
  }
  .left { display: flex; align-items: center; gap: 9px; font-size: 12px; font-weight: 600; }
  .dot {
    width: 24px; height: 24px; border-radius: 6px;
    background: #1f2226; border: 1px solid #3a3e46;
    display: grid; place-items: center; color: #a6b7c8;
  }
  .actions { display: flex; align-items: center; gap: 6px; -webkit-app-region: no-drag; }
  button {
    border: 0; border-radius: 6px; font: 600 11px "Segoe UI Variable Text", "Plus Jakarta Sans", system-ui, sans-serif;
    cursor: pointer; height: 28px;
  }
  .pick { background: #b5545c; color: #f8eaeb; padding: 0 10px; }
  .pick:hover { background: #c7636b; }
  .close { background: transparent; color: #848b96; width: 26px; font-size: 15px; }
  .close:hover { background: #23262b; color: #e8eaed; }
</style>
</head>
<body>
  <div class="left">
    <span class="dot">⌖</span>
    <span>Hunter</span>
  </div>
  <div class="actions">
    <button class="pick" id="pick">Pick App</button>
    <button class="close" id="close" title="Close">×</button>
  </div>
  <script>
    document.getElementById('pick').onclick = async () => {
      if (window.cleanSweepAPI) {
        const picked = await window.cleanSweepAPI.pickTargetFile();
        if (picked) {
          window.close();
        }
      }
    };
    document.getElementById('close').onclick = () => window.close();
  </script>
</body>
</html>`;

  hunterWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  hunterWin.on('closed', () => {
    hunterWin = null;
  });
}

// ---------------------------------------------------------------------------
// Safe filesystem helpers
// ---------------------------------------------------------------------------

async function getDirSize(dirPath, maxEntries = 2500) {
  let total = 0;
  let count = 0;
  const stack = [dirPath];
  while (stack.length && count < maxEntries) {
    const current = stack.pop();
    let entries;
    try {
      entries = await fsp.readdir(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (count >= maxEntries) break;
      const full = path.join(current, entry.name);
      try {
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.isFile()) {
          const st = await fsp.stat(full);
          total += st.size;
          count++;
        }
      } catch {
        // skip unreadable files
      }
    }
  }
  return total;
}

function normalizeToken(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function daysSinceMs(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return -1;
  const diff = Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : 0;
}

async function getLastUsedDays(targetPath) {
  if (!targetPath) return -1;
  try {
    const st = await fsp.stat(targetPath);
    const latest = Math.max(st.atimeMs || 0, st.mtimeMs || 0);
    return daysSinceMs(latest);
  } catch {
    return -1;
  }
}

function isSafeToDeletePath(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return false;
  const resolved = path.resolve(targetPath);
  const root = path.parse(resolved).root;
  const home = os.homedir();
  const isWin = process.platform === 'win32';
  const windowsRoot = process.env.SystemRoot || 'C:\\Windows';
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const programData = process.env.ProgramData || 'C:\\ProgramData';
  const forbiddenList = [
    root,
    home,
    path.join(home, 'Documents'),
    path.join(home, 'Desktop'),
    path.join(home, 'Downloads'),
    path.join(home, 'AppData'),
    ...(process.env.APPDATA ? [process.env.APPDATA] : []),
    ...(process.env.LOCALAPPDATA ? [process.env.LOCALAPPDATA] : []),
    ...(process.env.PROGRAMDATA ? [process.env.PROGRAMDATA] : []),
    path.join(home, 'Library'),
    path.join(home, 'Library', 'Application Support'),
    path.join(home, 'Library', 'Caches'),
    path.join(home, 'Library', 'Preferences'),
    path.join(home, 'Library', 'Logs'),
    path.join(home, '.config'),
    path.join(home, '.local'),
    path.join(home, '.local', 'share'),
    path.join(home, '.cache'),
    '/Applications',
    '/System',
    '/usr',
    '/bin',
    '/etc',
    '/tmp',
    windowsRoot,
    path.join(windowsRoot, 'Temp'),
    process.env.SystemDrive ? `${process.env.SystemDrive}\\Users` : 'C:\\Users',
    programFiles,
    programFilesX86,
    path.join(programFiles, 'Common Files'),
    path.join(programFilesX86, 'Common Files'),
    programData,
  ];
  const normalized = isWin ? resolved.toLowerCase() : resolved;
  const forbidden = new Set(
    forbiddenList.filter(Boolean).map((p) => (isWin ? path.resolve(p).toLowerCase() : p))
  );
  const windowsPrefix = `${path.resolve(windowsRoot).toLowerCase()}${path.sep}`;
  if (isWin && (normalized === path.resolve(windowsRoot).toLowerCase() || normalized.startsWith(windowsPrefix))) {
    return false;
  }
  return !forbidden.has(normalized) && resolved.length > root.length + 3;
}

function isValidPackageId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9._\-+@~]+$/.test(id) && id.length <= 200;
}

function summarizeProcessError(err) {
  if (!err) return '';
  const stderr = String(err.stderr || '').trim();
  const stdout = String(err.stdout || '').trim();
  const lines = `${stderr}\n${stdout}`
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.pop() || String(err.message || '').split(/\r?\n/)[0] || '';
}

// ---------------------------------------------------------------------------
// OS App Enumeration (Native + Store/AppX + Homebrew Casks + Flatpak)
// ---------------------------------------------------------------------------

async function listWindowsApps() {
  const results = [];

  const regScript = `
    $paths = @(
      'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
    )
    $items = Get-ItemProperty $paths -ErrorAction SilentlyContinue |
      Where-Object { $_.DisplayName -and $_.SystemComponent -ne 1 } |
      Select-Object DisplayName, Publisher, DisplayVersion, InstallDate, InstallLocation, EstimatedSize, UninstallString, QuietUninstallString, PSChildName, WindowsInstaller, @{Name='RegistryKey';Expression={ $_.PSPath -replace '^Microsoft\\.PowerShell\\.Core\\\\Registry::','' }} |
      Sort-Object DisplayName -Unique
    $items | ConvertTo-Json -Depth 3 -Compress
  `;
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', regScript],
      { maxBuffer: 10 * 1024 * 1024 }
    );
    if (stdout.trim()) {
      const parsed = JSON.parse(stdout);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const mapped = await Promise.all(
        list.map(async (item, idx) => {
          const rawDate = String(item.InstallDate || '');
          const installDate = /^\d{8}$/.test(rawDate)
            ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
            : rawDate || 'Unknown';
          const installPath = String(item.InstallLocation || '').trim();
          const lastUsedDaysAgo = installPath ? await getLastUsedDays(installPath) : -1;
          const sizeBytes = Number(item.EstimatedSize || 0) * 1024;
          const uninstallCommand = String(item.UninstallString || '');
          const quietUninstallCommand = String(item.QuietUninstallString || '');
          const msiCode = extractMsiProductCode({
            packageId: String(item.PSChildName || ''),
            uninstallCommand,
            quietUninstallCommand,
          });
          const isMsi =
            Boolean(Number(item.WindowsInstaller)) ||
            Boolean(msiCode && /msiexec/i.test(`${uninstallCommand} ${quietUninstallCommand}`));
          const rawRegistryKey = String(item.RegistryKey || '')
            .replace(/^Microsoft\.PowerShell\.Core\\Registry::/i, '')
            .replace(/^HKEY_CURRENT_USER\\/i, 'HKCU\\')
            .replace(/^HKEY_LOCAL_MACHINE\\/i, 'HKLM\\');
          const registryKey = isUninstallRegistryKey(rawRegistryKey) ? rawRegistryKey : '';
          return {
            id: `win-${item.PSChildName || idx}`,
            name: String(item.DisplayName || 'Unknown App'),
            publisher: String(item.Publisher || 'Unknown Publisher'),
            version: String(item.DisplayVersion || '—'),
            sizeBytes,
            installDate,
            lastUsedDaysAgo,
            installPath,
            uninstallCommand,
            quietUninstallCommand,
            source: 'win32',
            packageManager: isMsi ? 'msi' : undefined,
            packageId: isMsi ? msiCode || undefined : undefined,
            registryKey,
            category: 'desktop',
            isSystem: false,
            estimatedLeftovers: 0,
          };
        })
      );
      results.push(...mapped);
    }
  } catch {
    // ignore registry read failure
  }

  // Microsoft Store (AppX / MSIX) packages
  const appxScript = `
    Get-AppxPackage |
      Where-Object { -not $_.IsFramework -and -not $_.NonRemovable -and $_.Name -notlike 'Microsoft.Windows.*' } |
      Select-Object Name, Publisher, Version, PackageFullName, InstallLocation |
      ConvertTo-Json -Depth 2 -Compress
  `;
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', appxScript],
      { maxBuffer: 8 * 1024 * 1024 }
    );
    if (stdout.trim()) {
      const parsed = JSON.parse(stdout);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const pkg of list) {
        const pkgFull = String(pkg.PackageFullName || '');
        if (!pkgFull) continue;
        const cleanPub = String(pkg.Publisher || 'Microsoft Store').replace(/^CN=/i, '').split(',')[0].trim();
        results.push({
          id: `appx-${normalizeToken(pkg.Name)}`,
          name: String(pkg.Name || pkgFull).split('.').pop(),
          publisher: cleanPub || 'Microsoft Store',
          version: String(pkg.Version || '—'),
          sizeBytes: 0,
          installDate: 'Unknown',
          lastUsedDaysAgo: -1,
          installPath: String(pkg.InstallLocation || ''),
          uninstallCommand: `Remove-AppxPackage -Package "${pkgFull}"`,
          quietUninstallCommand: `Remove-AppxPackage -Package "${pkgFull}"`,
          source: 'store',
          packageManager: 'appx',
          packageId: pkgFull,
          category: 'desktop',
          isSystem: false,
          estimatedLeftovers: 0,
        });
      }
    }
  } catch {
    // AppX enumeration optional
  }

  return results.sort((a, b) => a.name.localeCompare(b.name));
}

async function listMacApps() {
  const dirs = ['/Applications', path.join(os.homedir(), 'Applications')];
  const brewCasks = new Map();
  try {
    const { stdout } = await execFileAsync('brew', ['list', '--cask', '--versions']);
    for (const line of stdout.split('\n')) {
      const parts = line.trim().split(/\s+/);
      if (parts[0]) brewCasks.set(normalizeToken(parts[0]), parts[0]);
    }
  } catch {
    // Homebrew not installed
  }

  const results = [];
  for (const dir of dirs) {
    let entries = [];
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.name.endsWith('.app')) continue;
      const appPath = path.join(dir, entry.name);
      const name = entry.name.replace(/\.app$/, '');
      let version = '—';
      let publisher = 'Unknown Publisher';
      let installDate = 'Unknown';
      let lastUsedDaysAgo = -1;
      try {
        const st = await fsp.stat(appPath);
        installDate = st.birthtime.toISOString().slice(0, 10);
        lastUsedDaysAgo = daysSinceMs(Math.max(st.atimeMs || 0, st.mtimeMs || 0));
      } catch {
        // ignore
      }
      try {
        const plist = path.join(appPath, 'Contents', 'Info.plist');
        const { stdout } = await execFileAsync('defaults', ['read', plist, 'CFBundleShortVersionString']);
        if (stdout.trim()) version = stdout.trim();
        const { stdout: bundleId } = await execFileAsync('defaults', ['read', plist, 'CFBundleIdentifier']);
        if (bundleId.trim()) {
          const parts = bundleId.trim().split('.');
          publisher = parts.length >= 2 ? parts[1] : bundleId.trim();
        }
      } catch {
        // ignore plist read errors
      }
      const normName = normalizeToken(name);
      const matchedCask = brewCasks.get(normName);
      const sizeBytes = await getDirSize(appPath, 800);
      results.push({
        id: `mac-${normalizeToken(appPath)}`,
        name,
        publisher,
        version,
        sizeBytes,
        installDate,
        lastUsedDaysAgo,
        installPath: appPath,
        uninstallCommand: matchedCask ? `brew uninstall --cask ${matchedCask}` : '',
        quietUninstallCommand: matchedCask ? `brew uninstall --cask ${matchedCask}` : '',
        source: matchedCask ? 'store' : 'macos',
        packageManager: matchedCask ? 'brew' : undefined,
        packageId: matchedCask || undefined,
        category: 'desktop',
        isSystem: dir === '/Applications' && /^Safari|Mail|Notes|Messages|Music|TV|Photos$/.test(name),
        estimatedLeftovers: 0,
      });
    }
  }
  return results.sort((a, b) => a.name.localeCompare(b.name));
}

async function listLinuxApps() {
  const dirs = ['/usr/share/applications', path.join(os.homedir(), '.local/share/applications')];
  const seen = new Set();
  const results = [];
  for (const dir of dirs) {
    let entries = [];
    try {
      entries = await fsp.readdir(dir);
    } catch {
      continue;
    }
    for (const file of entries) {
      if (!file.endsWith('.desktop')) continue;
      const full = path.join(dir, file);
      try {
        const content = await fsp.readFile(full, 'utf8');
        if (/^NoDisplay=true/m.test(content)) continue;
        const nameMatch = content.match(/^Name=(.+)$/m);
        if (!nameMatch) continue;
        const name = nameMatch[1].trim();
        if (seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const execMatch = content.match(/^Exec=(.+)$/m);
        const execPath = execMatch ? execMatch[1].split(' ')[0] : full;
        const st = await fsp.stat(full);
        const lastUsedDaysAgo = await getLastUsedDays(execPath);
        results.push({
          id: `lin-${normalizeToken(file)}`,
          name,
          publisher: 'Linux Package',
          version: '—',
          sizeBytes: 0,
          installDate: st.mtime.toISOString().slice(0, 10),
          lastUsedDaysAgo,
          installPath: execPath,
          uninstallCommand: '',
          quietUninstallCommand: '',
          source: 'linux',
          category: 'desktop',
          isSystem: false,
          estimatedLeftovers: 0,
        });
      } catch {
        // skip
      }
    }
  }

  // Flatpak apps
  try {
    const { stdout } = await execFileAsync('flatpak', ['list', '--app', '--columns=application,name,version']);
    for (const line of stdout.split('\n')) {
      const cols = line.split('\t').map((c) => c.trim());
      if (!cols[0] || !cols[1]) continue;
      if (seen.has(cols[1].toLowerCase())) continue;
      seen.add(cols[1].toLowerCase());
      results.push({
        id: `fp-${normalizeToken(cols[0])}`,
        name: cols[1],
        publisher: 'Flatpak',
        version: cols[2] || '—',
        sizeBytes: 0,
        installDate: 'Unknown',
        lastUsedDaysAgo: -1,
        installPath: '',
        uninstallCommand: `flatpak uninstall -y ${cols[0]}`,
        quietUninstallCommand: `flatpak uninstall -y ${cols[0]}`,
        source: 'store',
        packageManager: 'flatpak',
        packageId: cols[0],
        category: 'desktop',
        isSystem: false,
        estimatedLeftovers: 0,
      });
    }
  } catch {
    // Flatpak not installed
  }

  return results.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Leftover Scanner (targeted app leftovers OR orphaned remnants)
// ---------------------------------------------------------------------------

function getLeftoverRoots() {
  const home = os.homedir();
  if (process.platform === 'win32') {
    return [
      process.env.APPDATA,
      process.env.LOCALAPPDATA,
      process.env.PROGRAMDATA,
    ].filter(Boolean);
  }
  if (process.platform === 'darwin') {
    return [
      path.join(home, 'Library', 'Application Support'),
      path.join(home, 'Library', 'Caches'),
      path.join(home, 'Library', 'Logs'),
      path.join(home, 'Library', 'Saved Application State'),
    ];
  }
  return [
    path.join(home, '.config'),
    path.join(home, '.local', 'share'),
    path.join(home, '.cache'),
  ];
}

const PROTECTED_VENDOR_TOKENS = new Set([
  'unknown', 'unknownpublisher', 'microsoft', 'microsoftcorporation', 'windows',
  'apple', 'google', 'googlellc', 'mozilla', 'chromium', 'nvidia', 'amd', 'intel',
  'linuxpackage', 'system', 'packages', 'programs', 'common', 'commonfiles',
  'temp', 'tmp', 'cache', 'caches', 'logs', 'local', 'roaming', 'locallow',
  'fontconfig', 'mesa', 'dbus', 'systemd', 'gnupg', 'ssh', 'git', 'node', 'npm',
  'pnpm', 'bun', 'yarn', 'python', 'pip', 'cargo', 'rustup', 'go', 'docker',
  'electron', 'crashreports', 'crashpad', 'd3dscache', 'packagecache',
  'iconcache', 'thumbnails', 'applications', 'user', 'users', 'default',
  'public', 'desktop', 'documents', 'downloads', 'pictures', 'videos', 'music',
]);

async function listRegistrySubkeys(hive) {
  if (process.platform !== 'win32') return [];
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', hive], { maxBuffer: 5 * 1024 * 1024 });
    return stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith('HKEY_'))
      .map((k) =>
        k
          .replace(/^HKEY_CURRENT_USER\\/i, 'HKCU\\')
          .replace(/^HKEY_LOCAL_MACHINE\\/i, 'HKLM\\')
      );
  } catch {
    return [];
  }
}

async function scanWindowsRegistryKeys(tokens, depth) {
  if (process.platform !== 'win32' || depth === 'safe' || !tokens.length) return [];
  const findings = [];
  const hives = depth === 'advanced'
    ? ['HKCU\\Software', 'HKLM\\Software']
    : ['HKCU\\Software'];

  for (const hive of hives) {
    const keys = await listRegistrySubkeys(hive);
    for (const shortKey of keys) {
      const subName = shortKey.split('\\').pop() || '';
      const norm = normalizeToken(subName);
      if (!norm || PROTECTED_VENDOR_TOKENS.has(norm)) continue;
      if (!tokens.some((tok) => norm.includes(tok))) continue;
      findings.push({
        id: `reg-${normalizeToken(shortKey).slice(0, 40)}-${findings.length}`,
        appId: 'targeted',
        appName: subName,
        path: shortKey,
        kind: 'registry',
        sizeBytes: 0,
        risk: hive.startsWith('HKLM') ? 'advanced' : 'moderate',
        selected: false,
      });
    }
  }
  return findings;
}

async function scanLeftoversForApps(apps, depth = 'moderate', orphansOnly = false) {
  const roots = getLeftoverRoots();
  const findings = [];
  const seenPaths = new Set();

  if (orphansOnly) {
    const installedTokens = new Set();
    for (const appInfo of apps) {
      const nameTok = normalizeToken(appInfo.name);
      const pubTok = normalizeToken(appInfo.publisher);
      if (nameTok.length >= 3) installedTokens.add(nameTok);
      if (pubTok.length >= 4 && !PROTECTED_VENDOR_TOKENS.has(pubTok)) installedTokens.add(pubTok);
    }

    const minStaleDays = depth === 'advanced' ? 7 : 14;
    for (const root of roots) {
      let entries = [];
      try {
        entries = await fsp.readdir(root, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith('.') || entry.name.startsWith('com.apple.')) continue;
        const norm = normalizeToken(entry.name);
        if (norm.length < 4 || PROTECTED_VENDOR_TOKENS.has(norm)) continue;

        let belongsToInstalled = false;
        for (const tok of installedTokens) {
          if (norm.includes(tok) || (norm.length >= 5 && tok.includes(norm))) {
            belongsToInstalled = true;
            break;
          }
        }
        if (belongsToInstalled) continue;

        const fullPath = path.join(root, entry.name);
        if (seenPaths.has(fullPath) || !isSafeToDeletePath(fullPath)) continue;
        const staleDays = await getLastUsedDays(fullPath);
        if (staleDays !== -1 && staleDays < minStaleDays) continue;

        const sizeBytes = await getDirSize(fullPath, 600);
        if (sizeBytes < 1024 * 64) continue;

        seenPaths.add(fullPath);
        const isCache = root.toLowerCase().includes('cache') || root.toLowerCase().includes('logs');
        findings.push({
          id: `orphan-${normalizeToken(fullPath).slice(0, 40)}-${findings.length}`,
          appId: 'orphan',
          appName: entry.name,
          path: fullPath,
          kind: isCache ? 'cache' : 'folder',
          sizeBytes,
          risk: isCache ? 'moderate' : 'advanced',
          selected: false,
          note: staleDays > 0 ? `Unmatched folder · untouched ~${staleDays}d` : 'Unmatched folder · review before deleting',
        });
      }
    }
    return findings.sort((a, b) => b.sizeBytes - a.sizeBytes);
  }

  const allTokens = [];
  for (const appInfo of apps) {
    const tokens = [
      normalizeToken(appInfo.name),
      normalizeToken(appInfo.publisher),
    ].filter((t) => t && t.length >= 4 && !PROTECTED_VENDOR_TOKENS.has(t));

    if (!tokens.length) continue;
    allTokens.push(...tokens);

    for (const root of roots) {
      let entries = [];
      try {
        entries = await fsp.readdir(root, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        const normalizedEntry = normalizeToken(entry.name);
        const matched = tokens.some((tok) => normalizedEntry.includes(tok));
        if (!matched) continue;
        const fullPath = path.join(root, entry.name);
        if (seenPaths.has(fullPath) || !isSafeToDeletePath(fullPath)) continue;
        seenPaths.add(fullPath);
        const isDir = entry.isDirectory();
        let sizeBytes = 0;
        if (isDir) {
          sizeBytes = await getDirSize(fullPath, 600);
        } else {
          try {
            sizeBytes = (await fsp.stat(fullPath)).size;
          } catch {
            sizeBytes = 0;
          }
        }
        const risk = root.toLowerCase().includes('cache') || root.toLowerCase().includes('logs')
          ? 'safe'
          : 'moderate';
        findings.push({
          id: `lo-${normalizeToken(fullPath).slice(0, 40)}-${findings.length}`,
          appId: appInfo.id,
          appName: appInfo.name,
          path: fullPath,
          kind: isDir ? 'folder' : 'file',
          sizeBytes,
          risk,
          selected: risk === 'safe',
        });
      }
    }
  }

  if (process.platform === 'win32' && depth !== 'safe' && allTokens.length) {
    const uniqueTokens = Array.from(new Set(allTokens));
    const regFindings = await scanWindowsRegistryKeys(uniqueTokens, depth);
    findings.push(...regFindings);
  }

  return findings;
}

// ---------------------------------------------------------------------------
// Pre/Post Install Monitor (Snapshots)
// ---------------------------------------------------------------------------

function getSnapshotsDir() {
  return path.join(app.getPath('userData'), 'snapshots');
}

async function captureSystemState() {
  const roots = getLeftoverRoots();
  if (process.platform === 'darwin') roots.push('/Applications');
  if (process.platform === 'win32') {
    roots.push('C:\\Program Files', 'C:\\Program Files (x86)');
  }
  const entries = [];
  for (const root of roots) {
    try {
      const list = await fsp.readdir(root);
      for (const name of list) {
        entries.push(path.join(root, name));
      }
    } catch {
      // skip inaccessible
    }
  }
  let registryKeys = [];
  if (process.platform === 'win32') {
    const [hkcu, hklm] = await Promise.all([
      listRegistrySubkeys('HKCU\\Software'),
      listRegistrySubkeys('HKLM\\Software'),
    ]);
    registryKeys = [...hkcu, ...hklm];
  }
  return { entries, registryKeys };
}

// ---------------------------------------------------------------------------
// Startup item helpers (real OS read + toggle)
// ---------------------------------------------------------------------------

async function queryWindowsRunKey(regKey, enabled) {
  const script = `
    $p = Get-ItemProperty '${regKey.replace('HKCU\\', 'HKCU:\\')}' -ErrorAction SilentlyContinue
    if ($p) {
      $res = @()
      $p.PSObject.Properties | Where-Object { $_.Name -notlike 'PS*' } | ForEach-Object {
        $res += @{ Name = $_.Name; Command = [string]$_.Value }
      }
      $res | ConvertTo-Json -Compress
    }
  `;
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script]);
  if (!stdout.trim()) return [];
  const parsed = JSON.parse(stdout);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list.map((it) => ({
    id: `win-sa-${normalizeToken(it.Name)}`,
    name: String(it.Name),
    publisher: 'Windows Startup',
    location: regKey,
    command: String(it.Command),
    impact: 'medium',
    enabled,
  }));
}

// ---------------------------------------------------------------------------
// IPC Registration
// ---------------------------------------------------------------------------

ipcMain.handle('cs:list-apps', async () => {
  try {
    if (process.platform === 'win32') return await listWindowsApps();
    if (process.platform === 'darwin') return await listMacApps();
    return await listLinuxApps();
  } catch (err) {
    return { error: err.message || 'Failed to enumerate installed apps.' };
  }
});

ipcMain.handle('cs:uninstall-app', async (_event, payload = {}) => {
  const target = payload && payload.app;
  const silent = payload && payload.silent !== false;
  const forceRemove = Boolean(payload && payload.forceRemove);
  if (!target || typeof target !== 'object' || !target.name) {
    return { ok: false, error: 'Invalid application entry.' };
  }
  try {
    // Native package managers (AppX / Brew Cask / Flatpak)
    if (target.packageManager === 'appx' && process.platform === 'win32') {
      if (!isValidPackageId(target.packageId)) {
        return { ok: false, error: 'Invalid Microsoft Store package id. Try Force Remove instead.' };
      }
      await execFileAsync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `$ErrorActionPreference = 'Stop'; Remove-AppxPackage -Package '${target.packageId}'`,
        ],
        { timeout: 5 * 60 * 1000, maxBuffer: 4 * 1024 * 1024 }
      );
      return { ok: true, method: 'Removed Microsoft Store (AppX) package' };
    }
    if (target.packageManager === 'brew' && isValidPackageId(target.packageId) && process.platform === 'darwin') {
      await execFileAsync('brew', ['uninstall', '--cask', target.packageId]);
      return { ok: true, method: 'Uninstalled via Homebrew Cask' };
    }
    if (target.packageManager === 'flatpak' && isValidPackageId(target.packageId) && process.platform === 'linux') {
      await execFileAsync('flatpak', ['uninstall', '-y', target.packageId]);
      return { ok: true, method: 'Uninstalled via Flatpak' };
    }

    if (process.platform === 'win32') {
      if (forceRemove) {
        const candidates = deriveForceRemovePaths(target).filter((candidate) => isSafeToDeletePath(candidate));
        if (!candidates.length) {
          return {
            ok: false,
            error:
              'No safe application folder was found to force remove. Use Uninstall to run the native uninstaller.',
          };
        }
        const removed = [];
        const failures = [];
        let usedElevation = false;
        for (const candidate of candidates) {
          const res = await removePathWithPrivileges(candidate, {
            allowElevation: true,
            killProcesses: true,
            excludePids: [process.pid, process.ppid],
          });
          if (res.ok) {
            removed.push(candidate);
            if (res.elevated) usedElevation = true;
          } else {
            failures.push(`${candidate}: ${res.error || 'Could not remove this folder.'}`);
          }
        }
        if (!removed.length) {
          return { ok: false, error: failures.join(' ') || 'Could not remove the application folder.' };
        }
        if (failures.length) {
          return {
            ok: false,
            error: `Partially removed ${removed.length} folder(s), but failed: ${failures.join(' ')}`,
          };
        }
        let registryWarning = '';
        let registryRemoved = false;
        if (target.registryKey && isUninstallRegistryKey(target.registryKey)) {
          const regRes = await deleteWindowsRegistryKey(target.registryKey, { allowElevation: true });
          if (regRes.ok) {
            registryRemoved = true;
            if (regRes.elevated) usedElevation = true;
          } else {
            registryWarning = ` (uninstall entry not removed: ${regRes.error || 'access denied'})`;
          }
        }
        const method = `Permanently removed application folder${usedElevation ? ' with administrator rights' : ''}${
          registryRemoved ? ' and uninstall entry' : ''
        }${registryWarning}`;
        return { ok: true, method };
      }

      const plan = buildWindowsUninstallCommand(target, { silent });
      if (!plan.command) {
        return { ok: false, error: plan.error || 'No native uninstaller available for this entry. Try Force Remove.' };
      }
      const result = await runWindowsUninstallCommand(plan.command, { isMsi: plan.isMsi });
      if (!result.ok) {
        return { ok: false, error: result.error || 'Uninstall failed.' };
      }
      return {
        ok: true,
        method: result.elevated ? `${plan.method} with administrator rights` : plan.method,
      };
    }

    if (forceRemove && target.installPath && isSafeToDeletePath(target.installPath)) {
      await shell.trashItem(target.installPath);
      return { ok: true, method: 'Moved application folder to Trash' };
    }
    if (process.platform === 'darwin' && target.installPath?.endsWith('.app') && isSafeToDeletePath(target.installPath)) {
      await shell.trashItem(target.installPath);
      return { ok: true, method: 'Moved .app bundle to Trash' };
    }
    return { ok: false, error: 'No native uninstaller available for this entry. Try Force Remove.' };
  } catch (err) {
    return { ok: false, error: summarizeProcessError(err) || 'Uninstall failed.' };
  }
});

ipcMain.handle('cs:scan-leftovers', async (_event, { apps, depth, orphansOnly }) => {
  try {
    return await scanLeftoversForApps(Array.isArray(apps) ? apps : [], depth || 'moderate', Boolean(orphansOnly));
  } catch (err) {
    return { error: err.message || 'Leftover scan failed.' };
  }
});

ipcMain.handle('cs:delete-leftovers', async (_event, { items, permanent }) => {
  const results = [];
  for (const item of items || []) {
    try {
      if (item.kind === 'registry') {
        if (process.platform === 'win32' && /^(HKCU|HKLM)\\Software\\/i.test(item.path)) {
          await execFileAsync('reg.exe', ['delete', item.path, '/f']);
          results.push({ id: item.id, ok: true });
        } else {
          results.push({ id: item.id, ok: false, error: 'Protected or unsupported registry key.' });
        }
        continue;
      }
      if (!isSafeToDeletePath(item.path)) {
        results.push({ id: item.id, ok: false, error: 'Path blocked by safety guard.' });
        continue;
      }
      if (permanent) {
        await fsp.rm(item.path, { recursive: true, force: true });
      } else {
        await shell.trashItem(item.path);
      }
      results.push({ id: item.id, ok: true });
    } catch (err) {
      const detail = summarizeProcessError(err) || err.message || 'Delete failed.';
      const message = /access is denied|access denied/i.test(detail)
        ? 'Administrator permission is required to delete this item.'
        : detail;
      results.push({ id: item.id, ok: false, error: message });
    }
  }
  return results;
});

ipcMain.handle('cs:list-startup', async () => {
  const items = [];
  const home = os.homedir();
  try {
    if (process.platform === 'darwin') {
      const dir = path.join(home, 'Library', 'LaunchAgents');
      const files = await fsp.readdir(dir).catch(() => []);
      for (const f of files) {
        const isEnabled = f.endsWith('.plist');
        const isDisabled = f.endsWith('.plist.disabled');
        if (!isEnabled && !isDisabled) continue;
        const cleanName = f.replace(/\.plist(\.disabled)?$/, '');
        items.push({
          id: `mac-sa-${cleanName}`,
          name: cleanName,
          publisher: 'LaunchAgent',
          location: path.join(dir, f),
          command: f,
          impact: 'medium',
          enabled: isEnabled,
        });
      }
    } else if (process.platform === 'linux') {
      const dir = path.join(home, '.config', 'autostart');
      const files = await fsp.readdir(dir).catch(() => []);
      for (const f of files) {
        if (!f.endsWith('.desktop')) continue;
        const full = path.join(dir, f);
        const content = await fsp.readFile(full, 'utf8').catch(() => '');
        const disabled = /^Hidden=true\s*$/m.test(content);
        items.push({
          id: `lin-sa-${f}`,
          name: f.replace(/\.desktop$/, ''),
          publisher: 'XDG Autostart',
          location: full,
          command: (content.match(/^Exec=(.+)$/m) || ['', ''])[1],
          impact: 'low',
          enabled: !disabled,
        });
      }
    } else if (process.platform === 'win32') {
      const [active, disabled] = await Promise.all([
        queryWindowsRunKey(WIN_RUN_KEY, true).catch(() => []),
        queryWindowsRunKey(WIN_DISABLED_RUN_KEY, false).catch(() => []),
      ]);
      items.push(...active, ...disabled);
    }
  } catch {
    // ignore
  }
  return items;
});

ipcMain.handle('cs:toggle-startup', async (_event, { item, enabled }) => {
  if (!item || !item.name || !item.location) {
    return { ok: false, id: item?.id, enabled: !enabled, error: 'Invalid startup item.' };
  }
  const home = os.homedir();
  try {
    if (process.platform === 'win32') {
      const srcKey = enabled ? WIN_DISABLED_RUN_KEY : WIN_RUN_KEY;
      const dstKey = enabled ? WIN_RUN_KEY : WIN_DISABLED_RUN_KEY;
      await execFileAsync('reg.exe', ['add', dstKey, '/v', item.name, '/t', 'REG_SZ', '/d', item.command, '/f']);
      await execFileAsync('reg.exe', ['delete', srcKey, '/v', item.name, '/f']);
      return { ok: true, id: item.id, enabled, location: dstKey };
    }
    if (process.platform === 'darwin') {
      const agentsDir = path.resolve(path.join(home, 'Library', 'LaunchAgents'));
      const currentPath = path.resolve(item.location);
      if (!currentPath.startsWith(agentsDir + path.sep)) {
        return { ok: false, id: item.id, enabled: !enabled, error: 'Startup file is outside LaunchAgents.' };
      }
      const targetPath = enabled
        ? currentPath.replace(/\.plist\.disabled$/, '.plist')
        : currentPath.endsWith('.disabled')
          ? currentPath
          : `${currentPath}.disabled`;
      if (targetPath !== currentPath) {
        await fsp.rename(currentPath, targetPath);
      }
      return { ok: true, id: item.id, enabled, location: targetPath };
    }
    if (process.platform === 'linux') {
      const autostartDir = path.resolve(path.join(home, '.config', 'autostart'));
      const desktopPath = path.resolve(item.location);
      if (!desktopPath.startsWith(autostartDir + path.sep) || !desktopPath.endsWith('.desktop')) {
        return { ok: false, id: item.id, enabled: !enabled, error: 'Startup file is outside autostart.' };
      }
      let content = await fsp.readFile(desktopPath, 'utf8');
      if (/^Hidden=.*$/m.test(content)) {
        content = content.replace(/^Hidden=.*$/m, `Hidden=${enabled ? 'false' : 'true'}`);
      } else {
        content = `${content.trimEnd()}\nHidden=${enabled ? 'false' : 'true'}\n`;
      }
      await fsp.writeFile(desktopPath, content, 'utf8');
      return { ok: true, id: item.id, enabled, location: desktopPath };
    }
    return { ok: false, id: item.id, enabled: !enabled, error: 'Unsupported platform.' };
  } catch (err) {
    return { ok: false, id: item.id, enabled: !enabled, error: err.message || 'Could not update startup item.' };
  }
});

ipcMain.handle('cs:scan-junk', async () => {
  const home = os.homedir();
  const candidates = process.platform === 'win32'
    ? [
        { id: 'temp-user', name: 'User Temporary Files', path: os.tmpdir() },
        { id: 'win-temp', name: 'Windows Temp', path: 'C:\\Windows\\Temp' },
      ]
    : process.platform === 'darwin'
    ? [
        { id: 'mac-caches', name: 'User Application Caches', path: path.join(home, 'Library', 'Caches') },
        { id: 'mac-logs', name: 'Application Logs', path: path.join(home, 'Library', 'Logs') },
      ]
    : [
        { id: 'lin-cache', name: 'User Cache Directory', path: path.join(home, '.cache') },
        { id: 'lin-tmp', name: 'System Temp', path: '/tmp' },
      ];

  const groups = [];
  for (const c of candidates) {
    try {
      const sizeBytes = await getDirSize(c.path, 1500);
      groups.push({ ...c, sizeBytes, fileCount: 0, selected: true });
    } catch {
      // skip inaccessible
    }
  }
  return groups;
});

ipcMain.handle('cs:clean-junk', async (_event, paths) => {
  let cleaned = 0;
  let failed = 0;
  const results = [];

  for (const target of paths || []) {
    if (!isSafeToDeletePath(target)) {
      failed++;
      results.push({
        path: target,
        ok: false,
        cleaned: 0,
        failed: 1,
        error: 'Path blocked by safety guard.',
      });
      continue;
    }
    let entries = [];
    try {
      entries = await fsp.readdir(target);
    } catch (err) {
      failed++;
      results.push({
        path: target,
        ok: false,
        cleaned: 0,
        failed: 1,
        error: summarizeProcessError(err) || err.message || 'Could not read this folder.',
      });
      continue;
    }
    let groupCleaned = 0;
    const errors = [];
    for (const entry of entries) {
      const full = path.join(target, entry);
      if (!isSafeToDeletePath(full)) {
        errors.push(`${entry}: blocked by safety guard.`);
        continue;
      }
      try {
        await shell.trashItem(full);
        groupCleaned++;
        cleaned++;
      } catch (err) {
        const detail = summarizeProcessError(err) || err.message || 'Delete failed.';
        const message = /access is denied|access denied/i.test(detail)
          ? 'Administrator permission is required.'
          : detail;
        errors.push(`${entry}: ${message}`);
      }
    }
    const groupFailed = errors.length;
    failed += groupFailed;
    results.push({
      path: target,
      ok: groupFailed === 0,
      cleaned: groupCleaned,
      failed: groupFailed,
      error: groupFailed ? errors.slice(0, 3).join(' ') : undefined,
    });
  }

  return { ok: failed === 0, cleaned, failed, results };
});

ipcMain.handle('cs:list-processes', async () => {
  try {
    if (process.platform === 'win32') {
      const script = `
        Get-Process |
          Where-Object { $_.WorkingSet64 -gt 10MB } |
          Sort-Object WorkingSet64 -Descending |
          Select-Object -First 60 Id, ProcessName, Path, @{Name='MemMB';Expression={[math]::Round($_.WorkingSet64 / 1MB)}} |
          ConvertTo-Json -Compress
      `;
      try {
        const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { maxBuffer: 5 * 1024 * 1024 });
        if (stdout.trim()) {
          const parsed = JSON.parse(stdout);
          const list = Array.isArray(parsed) ? parsed : [parsed];
          return list.map((p) => ({
            pid: Number(p.Id) || 0,
            name: String(p.ProcessName || ''),
            memory: `${p.MemMB || 0} MB`,
            path: p.Path ? String(p.Path) : undefined,
          }));
        }
      } catch {
        // Fallback to tasklist
      }
      const { stdout } = await execFileAsync('tasklist', ['/FO', 'CSV', '/NH']);
      return stdout
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 60)
        .map((line) => {
          const cols = line.split('","').map((c) => c.replace(/^"|"$/g, ''));
          return { name: cols[0] || '', pid: Number(cols[1]) || 0, memory: cols[4] || '' };
        });
    }

    const { stdout } = await execFileAsync('ps', ['-axo', 'pid,rss,comm']);
    const lines = stdout.split('\n').slice(1).filter((l) => l.trim()).slice(0, 60);
    return await Promise.all(
      lines.map(async (line) => {
        const match = line.trim().match(/^(\d+)\s+(\d+)\s+(.+)$/);
        if (!match) return null;
        const pid = Number(match[1]) || 0;
        const rssKb = Number(match[2]) || 0;
        const comm = match[3].trim();
        let procPath;
        if (process.platform === 'linux') {
          try {
            procPath = await fsp.readlink(`/proc/${pid}/exe`);
          } catch {
            procPath = undefined;
          }
        } else if (process.platform === 'darwin' && comm.startsWith('/')) {
          procPath = comm;
        }
        return {
          pid,
          name: path.basename(comm),
          memory: rssKb >= 1024 ? `${Math.round(rssKb / 1024)} MB` : `${rssKb} KB`,
          path: procPath,
        };
      })
    ).then((arr) => arr.filter(Boolean));
  } catch {
    return [];
  }
});

ipcMain.handle('cs:kill-process', async (_event, pid) => {
  try {
    if (!Number.isInteger(pid) || pid <= 0) return { ok: false, error: 'Invalid PID' };
    process.kill(pid);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('cs:open-path', async (_event, targetPath) => {
  if (!targetPath) return { ok: false };
  shell.showItemInFolder(targetPath);
  return { ok: true };
});

ipcMain.handle('cs:pick-file', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile', 'openDirectory'],
  });
  if (result.canceled || !result.filePaths.length) return null;
  const picked = result.filePaths[0];
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('cs:hunter-picked', picked);
    mainWin.focus();
  }
  return picked;
});

ipcMain.handle('cs:export-report', async (_event, { defaultName, content }) => {
  const res = await dialog.showSaveDialog({
    defaultPath: defaultName || 'cleansweep-report.json',
    filters: [{ name: 'JSON', extensions: ['json'] }, { name: 'CSV', extensions: ['csv'] }],
  });
  if (res.canceled || !res.filePath) return { ok: false };
  await fsp.writeFile(res.filePath, content, 'utf8');
  return { ok: true, filePath: res.filePath };
});

// Install Monitor (Snapshots)
ipcMain.handle('cs:take-snapshot', async (_event, { name }) => {
  try {
    const dir = getSnapshotsDir();
    await fsp.mkdir(dir, { recursive: true });
    const state = await captureSystemState();
    const id = `snap-${Date.now()}`;
    const meta = {
      id,
      name: String(name || `Snapshot ${new Date().toLocaleString()}`).slice(0, 80),
      createdAt: Date.now(),
      entryCount: state.entries.length,
      registryCount: state.registryKeys.length,
    };
    await fsp.writeFile(path.join(dir, `${id}.json`), JSON.stringify({ ...meta, ...state }), 'utf8');
    return meta;
  } catch (err) {
    return { error: err.message || 'Could not capture snapshot.' };
  }
});

ipcMain.handle('cs:list-snapshots', async () => {
  try {
    const dir = getSnapshotsDir();
    const files = await fsp.readdir(dir).catch(() => []);
    const snaps = [];
    for (const f of files) {
      if (!f.endsWith('.json')) continue;
      try {
        const raw = JSON.parse(await fsp.readFile(path.join(dir, f), 'utf8'));
        snaps.push({
          id: raw.id,
          name: raw.name,
          createdAt: raw.createdAt,
          entryCount: raw.entryCount || 0,
          registryCount: raw.registryCount || 0,
        });
      } catch {
        // skip corrupted snapshot
      }
    }
    return snaps.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
});

ipcMain.handle('cs:diff-snapshot', async (_event, { id }) => {
  try {
    const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const snapPath = path.join(getSnapshotsDir(), `${safeId}.json`);
    const baseline = JSON.parse(await fsp.readFile(snapPath, 'utf8'));
    const current = await captureSystemState();
    const baseEntries = new Set(baseline.entries || []);
    const baseRegs = new Set(baseline.registryKeys || []);
    const added = [];

    for (const entryPath of current.entries) {
      if (baseEntries.has(entryPath) || !isSafeToDeletePath(entryPath)) continue;
      let isDir = false;
      let sizeBytes = 0;
      try {
        const st = await fsp.stat(entryPath);
        isDir = st.isDirectory();
        sizeBytes = isDir ? await getDirSize(entryPath, 400) : st.size;
      } catch {
        continue;
      }
      added.push({
        id: `diff-${normalizeToken(entryPath).slice(0, 36)}-${added.length}`,
        appId: 'snapshot',
        appName: path.basename(entryPath),
        path: entryPath,
        kind: isDir ? 'folder' : 'file',
        sizeBytes,
        risk: 'moderate',
        selected: true,
        note: `Added since ${baseline.name}`,
      });
    }

    for (const regKey of current.registryKeys) {
      if (baseRegs.has(regKey)) continue;
      added.push({
        id: `diffreg-${normalizeToken(regKey).slice(0, 36)}-${added.length}`,
        appId: 'snapshot',
        appName: regKey.split('\\').pop() || regKey,
        path: regKey,
        kind: 'registry',
        sizeBytes: 0,
        risk: regKey.startsWith('HKLM\\') ? 'advanced' : 'moderate',
        selected: false,
        note: `Registry key added since ${baseline.name}`,
      });
    }

    return {
      snapshotId: baseline.id,
      snapshotName: baseline.name,
      comparedAt: Date.now(),
      added,
    };
  } catch (err) {
    return { error: err.message || 'Could not compare snapshot.' };
  }
});

ipcMain.handle('cs:delete-snapshot', async (_event, { id }) => {
  try {
    const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    await fsp.rm(path.join(getSnapshotsDir(), `${safeId}.json`), { force: true });
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

// Floating Hunter Crosshair Overlay
ipcMain.handle('cs:launch-hunter-overlay', async () => {
  createHunterOverlay();
  return { ok: true };
});

ipcMain.handle('cs:close-hunter-overlay', async () => {
  if (hunterWin && !hunterWin.isDestroyed()) {
    hunterWin.close();
    hunterWin = null;
  }
  return { ok: true };
});

// In-app update check against the PowerTools Cull release stream.
ipcMain.handle('cs:updates:check', () =>
  checkForUpdates({
    currentVersion: app.getVersion(),
    tagPrefix: 'clean-sweep-v',
    productName: 'Cull',
  })
);

ipcMain.handle('cs:updates:open-release', async (_event, url) => openRelease(url));

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
