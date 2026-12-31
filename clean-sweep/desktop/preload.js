const { contextBridge, ipcRenderer, webUtils } = require('electron');

const appVersion =
  (process.argv.find((a) => a.startsWith('--cs-version=')) || '').slice('--cs-version='.length) ||
  '1.0.0';
const suiteTheme =
  (process.argv.find((a) => a.startsWith('--cs-suite-theme=')) || '').slice('--cs-suite-theme='.length) ||
  '';

contextBridge.exposeInMainWorld('cleanSweepAPI', {
  isDesktop: true,
  platform: process.platform,
  version: appVersion,
  suiteTheme,
  checkForUpdates: () => ipcRenderer.invoke('cs:updates:check'),
  openRelease: (url) => ipcRenderer.invoke('cs:updates:open-release', url),
  onOpenUpdates: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('cs:open-updates', handler);
    return () => ipcRenderer.removeListener('cs:open-updates', handler);
  },
  getPathForFile: (file) => {
    try {
      return webUtils && webUtils.getPathForFile ? webUtils.getPathForFile(file) : file.path || '';
    } catch {
      return file.path || '';
    }
  },
  listInstalledApps: () => ipcRenderer.invoke('cs:list-apps'),
  uninstallApp: (payload) => ipcRenderer.invoke('cs:uninstall-app', payload),
  scanLeftovers: (payload) => ipcRenderer.invoke('cs:scan-leftovers', payload),
  deleteLeftovers: (payload) => ipcRenderer.invoke('cs:delete-leftovers', payload),
  listStartupItems: () => ipcRenderer.invoke('cs:list-startup'),
  toggleStartupItem: (payload) => ipcRenderer.invoke('cs:toggle-startup', payload),
  scanJunk: () => ipcRenderer.invoke('cs:scan-junk'),
  cleanJunk: (paths) => ipcRenderer.invoke('cs:clean-junk', paths),
  listRunningProcesses: () => ipcRenderer.invoke('cs:list-processes'),
  killProcess: (pid) => ipcRenderer.invoke('cs:kill-process', pid),
  openPath: (targetPath) => ipcRenderer.invoke('cs:open-path', targetPath),
  pickTargetFile: () => ipcRenderer.invoke('cs:pick-file'),
  exportReport: (payload) => ipcRenderer.invoke('cs:export-report', payload),
  // Install Monitor (Snapshots)
  takeSnapshot: (name) => ipcRenderer.invoke('cs:take-snapshot', { name }),
  listSnapshots: () => ipcRenderer.invoke('cs:list-snapshots'),
  diffSnapshot: (id) => ipcRenderer.invoke('cs:diff-snapshot', { id }),
  deleteSnapshot: (id) => ipcRenderer.invoke('cs:delete-snapshot', { id }),
  // Floating Hunter Crosshair Overlay
  launchHunterOverlay: () => ipcRenderer.invoke('cs:launch-hunter-overlay'),
  closeHunterOverlay: () => ipcRenderer.invoke('cs:close-hunter-overlay'),
  onHunterPicked: (callback) => {
    const handler = (_event, filePath) => callback(filePath);
    ipcRenderer.on('cs:hunter-picked', handler);
    return () => ipcRenderer.removeListener('cs:hunter-picked', handler);
  },
});
