const { contextBridge, ipcRenderer } = require('electron');

const versionArg = process.argv.find((arg) => arg.startsWith('--folio-version='));
const appVersion = versionArg ? versionArg.slice('--folio-version='.length) : '1.1.0';
const suiteThemeArg = process.argv.find((arg) => arg.startsWith('--folio-suite-theme='));
const suiteTheme = suiteThemeArg ? suiteThemeArg.slice('--folio-suite-theme='.length) : '';

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  version: appVersion,
  suiteTheme,
  urlToPdf: (url, options) => ipcRenderer.invoke('url-to-pdf', url, options),
  getPendingFile: () => ipcRenderer.invoke('get-pending-file'),
  checkForUpdates: () => ipcRenderer.invoke('folio:updates:check'),
  openRelease: (url) => ipcRenderer.invoke('folio:updates:open-release', url),
  onOpenUpdates: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('folio:open-updates', handler);
    return () => ipcRenderer.removeListener('folio:open-updates', handler);
  },
  onOpenFile: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('open-file', handler);
    return () => ipcRenderer.removeListener('open-file', handler);
  },
});
