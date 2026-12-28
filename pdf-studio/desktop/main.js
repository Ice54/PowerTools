const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 920,
    minHeight: 620,
    title: 'PDF Studio — PowerTools (Offline)',
    backgroundColor: '#0f172a',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Load bundled offline web app
  const indexPath = path.join(__dirname, 'web-dist', 'index.html');
  win.loadFile(indexPath);

  // Open external links in the user's default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Native application menu
  const menu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        {
          label: 'Home (All 33 Tools)',
          accelerator: 'CmdOrCtrl+H',
          click: () => win.webContents.executeJavaScript('window.location.hash = "#/"'),
        },
        {
          label: 'Workflow Builder',
          accelerator: 'CmdOrCtrl+Shift+W',
          click: () => win.webContents.executeJavaScript('window.location.hash = "#/workflows"'),
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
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
          label: 'About PDF Studio',
          click: () =>
            dialog.showMessageBox(win, {
              type: 'info',
              title: 'About PDF Studio',
              message: 'PowerTools PDF Studio v1.0.0',
              detail:
                'Free, open-source, 100% offline PDF suite with 33 tools.\nNo account, no daily limits, no cloud uploads — every file stays on your machine.',
            }),
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
