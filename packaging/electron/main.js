'use strict';
// AI Story Studio desktop app (Windows, macOS, Linux): a thin, locked-down window around your deployed site.
// The AI keys stay on your server; nothing secret is bundled in the installer.
const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { resolveAppUrl, sameOrigin, isSafeExternal, isPermissionAllowed } = require('./config');

let fileConfig = {};
try { fileConfig = JSON.parse(fs.readFileSync(path.join(__dirname, 'app-config.json'), 'utf8')); } catch { /* not configured at build time */ }
const APP_URL = resolveAppUrl(process.env, fileConfig);

// Lets the website know it is already "installed" (it then hides its install banner).
app.userAgentFallback = `${app.userAgentFallback} AIStoryStudioApp/${app.getVersion()}`;

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
const PAGES_URL = pathToFileURL(path.join(__dirname, 'pages') + path.sep).href;
const isOwnPage = (url) => String(url).startsWith(PAGES_URL);

function showPage(name, query) {
  return win.loadFile(path.join(__dirname, 'pages', name), query ? { query } : undefined);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 600,
    title: 'AI Story Studio', backgroundColor: '#0f0f1a', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  win.once('ready-to-show', () => win.show());

  // Links that leave the app go to the normal browser; the app itself never navigates away from your site.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternal(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (isOwnPage(url)) return; // our own offline / setup pages
    if (APP_URL && sameOrigin(url, APP_URL)) return;
    e.preventDefault();
    if (isSafeExternal(url)) shell.openExternal(url);
  });
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* aborted */ || isOwnPage(url)) return;
    showPage('offline.html', { url: APP_URL || '' });
  });

  if (!APP_URL) return showPage('setup.html');
  return win.loadURL(APP_URL);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  // Refuse every permission request except copying a link and going full screen (no camera, microphone or location).
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(isPermissionAllowed(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => isPermissionAllowed(perm));

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'forceReload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
  ]));
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
