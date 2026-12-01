'use strict';

const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');

const store = require('./services/storeService');
const collector = require('./services/collectorService');
const github = require('./services/githubService');
const scheduler = require('./services/scheduleService');

const ROOT = path.join(__dirname, '..', '..');
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

const shotArg = process.argv.find((arg) => arg.startsWith('--shot='));
const routeArg = process.argv.find((arg) => arg.startsWith('--route='));
const SHOT_PATH = shotArg ? shotArg.slice('--shot='.length) : '';
const SHOT_ROUTE = routeArg ? routeArg.slice('--route='.length) : '';

let mainWindow = null;

function normalizeRepoInput(raw) {
  let text = String(raw || '').trim();
  if (!text) return null;
  text = text.replace(/^https?:\/\//i, '');
  text = text.replace(/^www\./i, '');
  text = text.replace(/^github\.com\//i, '');
  text = text.replace(/\/+$/, '');
  text = text.replace(/\.git$/i, '');
  text = text.split('?')[0].split('#')[0];
  const match = /^([A-Za-z0-9-_.]+)\/([A-Za-z0-9-_.]+)$/.exec(text);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1040,
    minHeight: 680,
    show: !SHOT_PATH,
    backgroundColor: '#f3f3f3',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#f3f3f3',
      symbolColor: '#1b1b1f',
      height: 40,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      offscreen: Boolean(SHOT_PATH),
    },
  });

  mainWindow.loadFile(path.join(FRONTEND_DIR, 'index.html'));

  mainWindow.webContents.once('did-finish-load', async () => {
    if (!SHOT_PATH) return;
    await new Promise((resolve) => setTimeout(resolve, 900));
    if (SHOT_ROUTE) {
      await mainWindow.webContents.executeJavaScript(
        'GP.go(' + JSON.stringify(SHOT_ROUTE) + '); true;'
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 2200));
    const image = await mainWindow.webContents.capturePage();
    fs.mkdirSync(path.dirname(SHOT_PATH), { recursive: true });
    fs.writeFileSync(SHOT_PATH, image.toPNG());
    console.log('shot saved', SHOT_PATH);
    setTimeout(() => app.quit(), 100);
  });
}

function statePayload() {
  return {
    repos: store.repos(),
    metas: store.data.metas,
    snapshots: store.snapshotsAll(),
    contributions: store.data.contributions,
    settings: store.settings(),
    dataPath: store.file,
  };
}

function pushProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('gp:progress', payload);
  }
}

function applyProxy() {
  const proxy = String(store.settings().proxy || '').trim();
  const config = proxy ? { proxyRules: proxy } : { mode: 'system' };
  session.defaultSession.setProxy(config).catch(() => {});
}

app.whenReady().then(() => {
  store.init(path.join(app.getPath('userData'), 'gitpulse-store.json'));
  applyProxy();

  ipcMain.handle('gp:state', () => statePayload());

  ipcMain.handle('gp:addRepo', async (_event, raw) => {
    const parsed = normalizeRepoInput(raw);
    if (!parsed) return { ok: false, error: '格式应为 作者/仓库，例如 microsoft/fluentui' };
    try {
      const meta = await collector.addRepo(parsed.owner, parsed.repo, store.settings().token);
      return { ok: true, meta, state: statePayload() };
    } catch (err) {
      store.removeRepo(parsed.owner + '/' + parsed.repo);
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('gp:removeRepo', (_event, id) => {
    store.removeRepo(id);
    return statePayload();
  });

  ipcMain.handle('gp:refresh', async () => {
    try {
      const report = await collector.refreshAll({ onProgress: pushProgress });
      return { ok: true, report, state: statePayload() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('gp:contrib', async (_event, payload) => {
    const login = payload && payload.login ? payload.login : '';
    const force = Boolean(payload && payload.force);
    if (!login) return { ok: false, error: '缺少用户名' };
    const cached = store.contributions(login);
    if (cached && !force) {
      const age = Date.now() - new Date(cached.fetchedAt).getTime();
      if (age < 2 * 3600 * 1000 && cached.days && Object.keys(cached.days).length) {
        return { ok: true, data: cached, cached: true };
      }
    }
    try {
      const data = await github.fetchContributions(login, { htmlBase: store.settings().htmlBase });
      store.setContributions(login, data);
      store.updateSettings({ activeLogin: login });
      return { ok: true, data, cached: false };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('gp:settings', (_event, patch) => {
    store.updateSettings(patch || {});
    applyProxy();
    return statePayload();
  });

  ipcMain.handle('gp:open', (_event, url) => {
    if (/^https?:\/\//i.test(String(url || ''))) shell.openExternal(url);
    return true;
  });

  createWindow();
  scheduler.start(function (payload) {
    pushProgress(payload);
    if (payload && payload.phase === 'done' && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('gp:stateChanged', statePayload());
    }
  });

  app.on('window-all-closed', () => {
    scheduler.stop();
    if (process.platform !== 'darwin') app.quit();
  });
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});


