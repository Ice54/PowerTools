const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cleanSweepAPI', {
  isDesktop: true,
  platform: process.platform,
  version: '1.0.0',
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
});
