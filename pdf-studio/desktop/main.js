const { app, BrowserWindow, Menu, shell, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { readSuiteTheme } = require('./suite-theme.cjs');
const { checkForUpdates, openRelease } = require('./updates.cjs');

let mainWin = null;
let pendingFilePath = null;
let suiteTheme = '';

function extractPdfArg(argv) {
  for (const arg of argv.slice(1)) {
    if (!arg || arg.startsWith('--') || arg.startsWith('-')) continue;
    if (arg.toLowerCase().endsWith('.pdf') && fs.existsSync(arg)) {
      return arg;
    }
  }
  return null;
}

function readPdfPayload(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  return {
    name: path.basename(filePath),
    data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
  };
}

// Single-instance lock so right-clicking another PDF opens in the running window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const pdfPath = extractPdfArg(commandLine);
    if (pdfPath && mainWin) {
      const payload = readPdfPayload(pdfPath);
      if (payload) {
        mainWin.webContents.send('open-file', payload);
      }
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.focus();
    }
  });
}

// macOS open-file support
app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (filePath.toLowerCase().endsWith('.pdf')) {
    if (mainWin) {
      const payload = readPdfPayload(filePath);
      if (payload) mainWin.webContents.send('open-file', payload);
    } else {
      pendingFilePath = filePath;
    }
  }
});

// IPC: In-app update check against the PowerTools Folio release stream.
ipcMain.handle('folio:updates:check', () =>
  checkForUpdates({
    currentVersion: app.getVersion(),
    tagPrefix: 'pdf-studio-v',
    productName: 'Folio',
  })
);

ipcMain.handle('folio:updates:open-release', (_event, url) => openRelease(url));

// IPC: Return initial PDF passed via Windows Explorer right-click / file association
ipcMain.handle('get-pending-file', () => {
  if (!pendingFilePath) return null;
  const payload = readPdfPayload(pendingFilePath);
  pendingFilePath = null;
  return payload;
});

// IPC: Native Chromium URL -> PDF capture (zero server, handles JS-rendered sites!)
ipcMain.handle('url-to-pdf', async (_event, url, options = {}) => {
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, error: 'Only http:// and https:// URLs are supported.' };
  }

  let captureWin = null;
  try {
    captureWin = new BrowserWindow({
      show: false,
      width: 1280,
      height: 900,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    captureWin.webContents.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    );

    await Promise.race([
      captureWin.loadURL(url),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Page load timed out (25s).')), 25000)),
    ]);

    // Give JS-rendered apps a short settle window
    await new Promise((res) => setTimeout(res, 1200));

    const pdfBuffer = await captureWin.webContents.printToPDF({
      pageSize: options.pageSize || 'A4',
      landscape: Boolean(options.landscape),
      printBackground: options.printBackground !== false,
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });

    return {
      ok: true,
      data: new Uint8Array(pdfBuffer.buffer, pdfBuffer.byteOffset, pdfBuffer.byteLength),
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to render URL to PDF.' };
  } finally {
    if (captureWin && !captureWin.isDestroyed()) {
      captureWin.destroy();
    }
  }
});

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 640,
    minHeight: 520,
    title: 'Folio',
    backgroundColor: '#131416',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: [
        `--folio-version=${app.getVersion()}`,
        `--folio-suite-theme=${suiteTheme}`,
      ],
    },
  });

  const indexPath = path.join(__dirname, 'web-dist', 'index.html');
  mainWin.loadFile(indexPath);

  mainWin.on('closed', () => {
    mainWin = null;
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
        {
          label: 'Home (All 38 Tools)',
          accelerator: 'CmdOrCtrl+H',
          click: () => mainWin?.webContents.executeJavaScript('window.location.hash = "#/"'),
        },
        {
          label: 'Open PDF...',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const res = await dialog.showOpenDialog(mainWin, {
              filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
              properties: ['openFile'],
            });
            if (!res.canceled && res.filePaths[0]) {
              const payload = readPdfPayload(res.filePaths[0]);
              if (payload) mainWin?.webContents.send('open-file', payload);
            }
          },
        },
        {
          label: 'URL to PDF',
          accelerator: 'CmdOrCtrl+U',
          click: () => mainWin?.webContents.executeJavaScript('window.location.hash = "#/tool/url-to-pdf"'),
        },
        {
          label: 'Workflow Builder',
          accelerator: 'CmdOrCtrl+Shift+W',
          click: () => mainWin?.webContents.executeJavaScript('window.location.hash = "#/workflows"'),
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
          label: 'Check for Updates...',
          click: () => mainWin?.webContents.send('folio:open-updates'),
        },
        {
          label: 'PowerTools on GitHub',
          click: () => shell.openExternal('https://github.com/Ice54/PowerTools'),
        },
        {
          label: 'About Folio',
          click: () =>
            dialog.showMessageBox(mainWin, {
              type: 'info',
              title: 'About Folio',
              message: `Folio v${app.getVersion()}`,
              detail:
                'Free, open-source, 100% offline PDF suite with 38 tools.\nPart of the Husk · Folio · Cull suite.\nIncludes native URL-to-PDF capture, Windows Explorer right-click menu, per-word OCR, optional BYOK AI (or local Ollama), and zero task limits.',
            }),
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

pendingFilePath = pendingFilePath || extractPdfArg(process.argv);
suiteTheme = readSuiteTheme();

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
