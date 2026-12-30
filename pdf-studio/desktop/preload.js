const { contextBridge, ipcRenderer } = require('electron');

const versionArg = process.argv.find((arg) => arg.startsWith('--folio-version='));
const appVersion = versionArg ? versionArg.slice('--folio-version='.length) : '1.1.0';

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  version: appVersion,
  urlToPdf: (url, options) => ipcRenderer.invoke('url-to-pdf', url, options),
  getPendingFile: () => ipcRenderer.invoke('get-pending-file'),
  onOpenFile: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('open-file', handler);
    return () => ipcRenderer.removeListener('open-file', handler);
  },
});
