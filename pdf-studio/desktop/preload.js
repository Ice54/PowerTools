const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  version: '1.1.0',
  urlToPdf: (url, options) => ipcRenderer.invoke('url-to-pdf', url, options),
  getPendingFile: () => ipcRenderer.invoke('get-pending-file'),
  onOpenFile: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('open-file', handler);
    return () => ipcRenderer.removeListener('open-file', handler);
  },
});
