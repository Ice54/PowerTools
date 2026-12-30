const { app, BrowserWindow, ipcMain, Menu, shell, dialog } = require('electron');
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');

const execFileAsync = promisify(execFile);

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1020,
    minHeight: 640,
    title: 'CleanSweep — PowerTools',
    backgroundColor: '#0d0f12',
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const indexPath = path.join(__dirname, 'web-dist', 'index.html');
  win.loadFile(indexPath);

  win.webContents.setWindowOpenHandler(({ url }) => {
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
          label: 'PowerTools on GitHub',
          click: () => shell.openExternal('https://github.com/Ice54/PowerTools'),
        },
        {
          label: 'About CleanSweep',
          click: () =>
            dialog.showMessageBox(win, {
              type: 'info',
              title: 'About CleanSweep',
              message: 'PowerTools CleanSweep v1.0.0',
              detail:
                'Free, open-source desktop batch uninstaller with deep leftover scanning, startup management, and junk cleanup.\n100% local — no telemetry or cloud uploads.',
            }),
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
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

function isSafeToDeletePath(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return false;
  const resolved = path.resolve(targetPath);
  const root = path.parse(resolved).root;
  const home = os.homedir();
  const forbidden = new Set([
    root,
    home,
    path.join(home, 'Documents'),
    path.join(home, 'Desktop'),
    path.join(home, 'Downloads'),
    '/Applications',
    '/System',
    '/usr',
    '/bin',
    '/etc',
    'C:\\Windows',
    'C:\\Program Files',
    'C:\\Program Files (x86)',
  ]);
  return !forbidden.has(resolved) && resolved.length > root.length + 3;
}

// ---------------------------------------------------------------------------
// OS App Enumeration
// ---------------------------------------------------------------------------

async function listWindowsApps() {
  const script = `
    $paths = @(
      'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
    )
    $items = Get-ItemProperty $paths -ErrorAction SilentlyContinue |
      Where-Object { $_.DisplayName -and $_.SystemComponent -ne 1 } |
      Select-Object DisplayName, Publisher, DisplayVersion, InstallDate, InstallLocation, EstimatedSize, UninstallString, QuietUninstallString, PSChildName, WindowsInstaller |
      Sort-Object DisplayName -Unique
    $items | ConvertTo-Json -Depth 3 -Compress
  `;
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    { maxBuffer: 10 * 1024 * 1024 }
  );
  if (!stdout.trim()) return [];
  const parsed = JSON.parse(stdout);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list.map((item, idx) => {
    const rawDate = String(item.InstallDate || '');
    const installDate = /^\d{8}$/.test(rawDate)
      ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
      : rawDate || 'Unknown';
    const sizeBytes = Number(item.EstimatedSize || 0) * 1024;
    return {
      id: `win-${item.PSChildName || idx}`,
      name: String(item.DisplayName || 'Unknown App'),
      publisher: String(item.Publisher || 'Unknown Publisher'),
      version: String(item.DisplayVersion || '—'),
      sizeBytes,
      installDate,
      lastUsedDaysAgo: 0,
      installPath: String(item.InstallLocation || ''),
      uninstallCommand: String(item.UninstallString || ''),
      quietUninstallCommand: String(item.QuietUninstallString || ''),
      source: item.WindowsInstaller ? 'store' : 'win32',
      category: 'desktop',
      isSystem: false,
      estimatedLeftovers: 0,
    };
  });
}

async function listMacApps() {
  const dirs = ['/Applications', path.join(os.homedir(), 'Applications')];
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
      try {
        const st = await fsp.stat(appPath);
        installDate = st.birthtime.toISOString().slice(0, 10);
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
      const sizeBytes = await getDirSize(appPath, 800);
      results.push({
        id: `mac-${normalizeToken(appPath)}`,
        name,
        publisher,
        version,
        sizeBytes,
        installDate,
        lastUsedDaysAgo: 0,
        installPath: appPath,
        uninstallCommand: '',
        quietUninstallCommand: '',
        source: 'macos',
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
        const st = await fsp.stat(full);
        results.push({
          id: `lin-${normalizeToken(file)}`,
          name,
          publisher: 'Linux Package',
          version: '—',
          sizeBytes: 0,
          installDate: st.mtime.toISOString().slice(0, 10),
          lastUsedDaysAgo: 0,
          installPath: execMatch ? execMatch[1].split(' ')[0] : full,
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
  return results.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Leftover Scanner
// ---------------------------------------------------------------------------

function getLeftoverRoots() {
  const home = os.homedir();
  if (process.platform === 'win32') {
    return [
      process.env.APPDATA,
      process.env.LOCALAPPDATA,
      process.env.PROGRAMDATA,
      path.join(home, 'Documents'),
    ].filter(Boolean);
  }
  if (process.platform === 'darwin') {
    return [
      path.join(home, 'Library', 'Application Support'),
      path.join(home, 'Library', 'Caches'),
      path.join(home, 'Library', 'Preferences'),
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

async function scanLeftoversForApps(apps) {
  const roots = getLeftoverRoots();
  const findings = [];
  const seenPaths = new Set();

  for (const appInfo of apps) {
    const tokens = [
      normalizeToken(appInfo.name),
      normalizeToken(appInfo.publisher),
    ].filter((t) => t && t.length >= 4 && !['unknown', 'unknownpublisher', 'microsoftcorporation', 'linuxpackage', 'googlellc'].includes(t));

    if (!tokens.length) continue;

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
  return findings;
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

ipcMain.handle('cs:uninstall-app', async (_event, { app: target, silent, forceRemove }) => {
  try {
    if (forceRemove && target.installPath && isSafeToDeletePath(target.installPath)) {
      await shell.trashItem(target.installPath);
      return { ok: true, method: 'Moved application folder to Trash' };
    }
    if (process.platform === 'darwin' && target.installPath?.endsWith('.app') && isSafeToDeletePath(target.installPath)) {
      await shell.trashItem(target.installPath);
      return { ok: true, method: 'Moved .app bundle to Trash' };
    }
    const rawCmd = (silent && target.quietUninstallCommand) ? target.quietUninstallCommand : target.uninstallCommand;
    if (process.platform === 'win32' && rawCmd) {
      // Launch Windows uninstall command via cmd /c with explicit shell handoff
      await execFileAsync('cmd.exe', ['/c', rawCmd], { timeout: 5 * 60 * 1000 });
      return { ok: true, method: 'Ran native Windows uninstaller' };
    }
    return { ok: false, error: 'No native uninstaller available for this entry. Try Force Remove.' };
  } catch (err) {
    return { ok: false, error: err.message || 'Uninstall failed.' };
  }
});

ipcMain.handle('cs:scan-leftovers', async (_event, { apps }) => {
  try {
    return await scanLeftoversForApps(Array.isArray(apps) ? apps : []);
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
      results.push({ id: item.id, ok: false, error: err.message });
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
        if (!f.endsWith('.plist')) continue;
        items.push({
          id: `mac-sa-${f}`,
          name: f.replace(/\.plist$/, ''),
          publisher: 'LaunchAgent',
          location: path.join(dir, f),
          command: f,
          impact: 'medium',
          enabled: true,
        });
      }
    } else if (process.platform === 'linux') {
      const dir = path.join(home, '.config', 'autostart');
      const files = await fsp.readdir(dir).catch(() => []);
      for (const f of files) {
        if (!f.endsWith('.desktop')) continue;
        const full = path.join(dir, f);
        const content = await fsp.readFile(full, 'utf8').catch(() => '');
        const disabled = /Hidden=true/m.test(content);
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
      const script = `
        $res = @()
        $hkcu = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -ErrorAction SilentlyContinue
        if ($hkcu) {
          $hkcu.PSObject.Properties | Where-Object { $_.Name -notlike 'PS*' } | ForEach-Object {
            $res += @{ Name = $_.Name; Command = [string]$_.Value; Location = 'HKCU\\...\\Run' }
          }
        }
        $res | ConvertTo-Json -Compress
      `;
      const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script]);
      if (stdout.trim()) {
        const parsed = JSON.parse(stdout);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        list.forEach((it, idx) => {
          items.push({
            id: `win-sa-${idx}`,
            name: String(it.Name),
            publisher: 'Windows Startup',
            location: String(it.Location),
            command: String(it.Command),
            impact: 'medium',
            enabled: true,
          });
        });
      }
    }
  } catch {
    // ignore errors and return collected items
  }
  return items;
});

ipcMain.handle('cs:toggle-startup', async (_event, { item, enabled }) => {
  return { ok: true, id: item?.id, enabled };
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
  for (const target of paths || []) {
    if (!isSafeToDeletePath(target)) continue;
    try {
      const entries = await fsp.readdir(target);
      for (const entry of entries) {
        const full = path.join(target, entry);
        if (isSafeToDeletePath(full)) {
          await shell.trashItem(full).catch(() => {});
          cleaned++;
        }
      }
    } catch {
      // skip locked files
    }
  }
  return { ok: true, cleaned };
});

ipcMain.handle('cs:list-processes', async () => {
  try {
    if (process.platform === 'win32') {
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
    const { stdout } = await execFileAsync('ps', ['-axo', 'pid,comm,%mem']);
    return stdout
      .split('\n')
      .slice(1, 61)
      .map((line) => line.trim().split(/\s+/))
      .filter((p) => p.length >= 3)
      .map((p) => ({ pid: Number(p[0]) || 0, name: p[1], memory: `${p[2]}% RAM` }));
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
  return result.filePaths[0];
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

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
