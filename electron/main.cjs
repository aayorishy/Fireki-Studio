const { app, BrowserWindow, ipcMain, clipboard, nativeImage, dialog, shell, Tray, Menu, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');

// Tekil örnek kilidi (Single Instance Lock) - İki uygulamanın aynı anda açık kalmasını ve kilit çakışmasını engelle
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.exit(0);
}

// 注册自定义协议：登录回调页可用 lsrp://auth/success 唤起 / 聚焦本应用
try {
  app.setAsDefaultProtocolClient('lsrp');
} catch (e) {}

function copyFolderSync(from, to) {
  if (!fs.existsSync(from)) return;
  if (!fs.existsSync(to)) fs.mkdirSync(to, { recursive: true });
  for (const item of fs.readdirSync(from)) {
    const src = path.join(from, item);
    const dest = path.join(to, item);
    try {
      const stat = fs.statSync(src);
      if (stat.isDirectory()) {
        copyFolderSync(src, dest);
      } else {
        if (!fs.existsSync(dest)) {
          fs.copyFileSync(src, dest);
        }
      }
    } catch (e) {}
  }
}

// Tüm sürümler (Portable, Setup, Güncellemeler) için kalıcı userData dizinini sabitle ve önceki verileri otomatik taşı
try { app.setName('Fireki Studio'); } catch (e) {}
const canonicalUserData = path.join(app.getPath('appData'), 'Fireki Studio');
try {
  app.setPath('userData', canonicalUserData);

  const legacyDirs = [
    path.join(app.getPath('appData'), 'LS-RP Log Studio'),
    path.join(app.getPath('appData'), 'LS-RP-Log-Studio'),
    path.join(app.getPath('appData'), 'GTAW Log Studio'),
    path.join(app.getPath('appData'), 'gtaw-log-studio'),
    path.join(app.getPath('appData'), 'GTAW-Log-Studio'),
    path.join(app.getPath('appData'), 'fivem-chatlogparser'),
    path.join(app.getPath('appData'), 'Electron'),
  ];

  for (const legacy of legacyDirs) {
    if (fs.existsSync(legacy) && legacy.toLowerCase() !== canonicalUserData.toLowerCase()) {
      copyFolderSync(path.join(legacy, 'IndexedDB'), path.join(canonicalUserData, 'IndexedDB'));
      copyFolderSync(path.join(legacy, 'Local Storage'), path.join(canonicalUserData, 'Local Storage'));
      try {
        const legacyToken = path.join(legacy, 'secure-auth-token.bin');
        const newToken = path.join(canonicalUserData, 'secure-auth-token.bin');
        if (fs.existsSync(legacyToken) && !fs.existsSync(newToken)) fs.copyFileSync(legacyToken, newToken);
      } catch (e) {}
    }
  }
} catch (e) {
  console.error('Set userData error:', e);
}

const crashLogFile = path.join(app.getPath('userData'), 'logs', 'crash.log');
function writeCrashLog(kind, error) {
  try {
    fs.mkdirSync(path.dirname(crashLogFile), { recursive: true });
    if (fs.existsSync(crashLogFile) && fs.statSync(crashLogFile).size > 512 * 1024) {
      fs.writeFileSync(crashLogFile, '', 'utf8');
    }
    const message = '[' + new Date().toISOString() + '] [' + kind + '] ' + (error && error.stack ? error.stack : String(error)) + '\n';
    fs.appendFileSync(crashLogFile, message, 'utf8');
  } catch (e) {}
}
process.on('uncaughtException', (error) => {
  writeCrashLog('uncaughtException', error);
  console.error('Uncaught exception:', error);
});
process.on('unhandledRejection', (reason) => {
  writeCrashLog('unhandledRejection', reason);
  console.error('Unhandled rejection:', reason);
});

const { FiveMChatCapture, DEFAULT_SESSIONS_DIR } = require('./fivemCapture.cjs');

const LOCAL_APP_DATA =
  process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local');

const PERSISTED_SETTINGS_FILE = path.join(LOCAL_APP_DATA, 'Fireki-Log-Studio', 'app_settings.json');
const LEGACY_SETTINGS_FILE = path.join(LOCAL_APP_DATA, 'GTAW-Log-Parser-FiveM', 'app_settings.json');
const LS_RP_SETTINGS_FILE = path.join(LOCAL_APP_DATA, 'LS-RP-Log-Studio', 'app_settings.json');

// 品牌迁移：把旧 LS-RP 会话目录下的日志复制到 Fireki，避免用户丢失历史记录
try {
  copyFolderSync(
    path.join(LOCAL_APP_DATA, 'LS-RP-Log-Studio', 'sessions'),
    path.join(LOCAL_APP_DATA, 'Fireki-Log-Studio', 'sessions')
  );
} catch (e) {}

function readPersistedSettingsSync() {
  try {
    const settingsFile = fs.existsSync(PERSISTED_SETTINGS_FILE)
      ? PERSISTED_SETTINGS_FILE
      : (fs.existsSync(LS_RP_SETTINGS_FILE) ? LS_RP_SETTINGS_FILE : LEGACY_SETTINGS_FILE);
    if (fs.existsSync(settingsFile)) {
      const data = fs.readFileSync(settingsFile, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Read persisted settings error:', err);
  }
  return null;
}

ipcMain.handle('clear-local-logs', () => {
  try {
    const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Roaming');
    const dirs = [
      path.join(localAppData, 'Fireki-Log-Studio', 'sessions'),
      path.join(localAppData, 'LS-RP-Log-Studio', 'sessions'),
      path.join(localAppData, 'GTAW-Log-Parser-FiveM', 'sessions'),
      path.join(localAppData, 'GTAW-Log-Studio', 'sessions'),
      path.join(localAppData, 'gtaw-log-studio', 'sessions'),
      path.join(appData, 'Fireki Studio', 'sessions'),
      path.join(appData, 'LS-RP Log Studio', 'sessions'),
      path.join(appData, 'GTAW Log Studio', 'sessions'),
    ];
    for (const dir of dirs) {
      try {
        if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
      } catch (e) {}
    }
    try {
      fs.mkdirSync(path.join(localAppData, 'Fireki-Log-Studio', 'sessions'), { recursive: true });
    } catch (e) {}
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

ipcMain.handle('get-persisted-settings', () => {  return readPersistedSettingsSync();
});

ipcMain.handle('save-persisted-settings', (event, data) => {
  try {
    const dir = path.dirname(PERSISTED_SETTINGS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(PERSISTED_SETTINGS_FILE, JSON.stringify(data, null, 2), 'utf8');
    return { success: true };
  } catch (err) {
    console.error('Save persisted settings error:', err);
    return { success: false, error: err.message };
  }
});

let mainWindow = null;
let captureEngine = null;
let tray = null;
let isQuitting = false;
let closeToTrayEnabled = true;

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.on('open-url', (event) => {
  event.preventDefault();
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

function createWindow() {
  const iconPath = path.join(__dirname, 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1560,
    height: 960,
    minWidth: 1080,
    minHeight: 680,
    resizable: true,
    frame: false,
    icon: iconPath,
    backgroundColor: '#09090b',
    show: false,
    title: 'Fireki Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
    },
  });

  const devUrl = 'http://127.0.0.1:5173';
  const distPath = path.join(__dirname, '../dist/index.html');

  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    mainWindow.loadURL(devUrl).catch(() => {
      if (fs.existsSync(distPath)) {
        mainWindow.loadFile(distPath);
      }
    });
  } else {
    mainWindow.loadFile(distPath);
  }

  mainWindow.webContents.on('did-fail-load', () => {
    if (fs.existsSync(distPath)) {
      mainWindow.loadFile(distPath);
    }
  });

  const initialData = readPersistedSettingsSync();
  const initialSettings = initialData?.settings || {};
  if (typeof initialSettings.closeToTray === 'boolean') {
    closeToTrayEnabled = initialSettings.closeToTray;
  }
  if (initialData?.language) {
    currentAppLanguage = initialData.language;
  }

  const isLaunchedMinimized =
    process.argv.includes('--minimized') || Boolean(initialSettings.startMinimizedToTray);

  mainWindow.once('ready-to-show', () => {
    if (!isLaunchedMinimized) {
      mainWindow.show();
    }
  });

  // FiveM Canlı Yakalama Motorunu Başlat
  captureEngine = new FiveMChatCapture((type, payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(`fivem-${type}`, payload);
    }
  });
  if (initialSettings) {
    captureEngine.updateSettings(initialSettings);
  }

  mainWindow.webContents.on('did-finish-load', () => {
    if (!captureEngine.pollInterval) {
      captureEngine.start();
    }
    if (captureEngine.activeSessionId) {
      const formatted = captureEngine.formatDateByPreference(captureEngine.sessionStartTime);
      mainWindow.webContents.send('fivem-status', {
        state: 'capturing',
        message: 'Fireki 实时录制中',
      });
      mainWindow.webContents.send('fivem-session-start', {
        session: {
          id: captureEngine.activeSessionId,
          name: formatted.display,
          createdAt: captureEngine.sessionStartTime,
          startedAt: captureEngine.sessionStartTime,
          totalLines: captureEngine.sessionLogLines.length,
          characterNames: [],
          isLive: true,
        },
      });
      if (captureEngine.sessionLogLines.length > 0) {
        mainWindow.webContents.send('fivem-new-lines', {
          sessionId: captureEngine.activeSessionId,
          lines: captureEngine.sessionLogLines,
        });
      }
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && closeToTrayEnabled) {
      event.preventDefault();
      mainWindow.hide();
      return false;
    }
    if (captureEngine) {
      captureEngine.stop();
      captureEngine = null;
    }
    mainWindow = null;
  });
}

const TRAY_TRANSLATIONS = {
  zh: { show: '显示 Fireki Studio', quit: '退出', tooltip: 'Fireki Studio（运行中）' },
};

let currentAppLanguage = 'zh';

function updateTrayMenu(lang) {
  if (lang && TRAY_TRANSLATIONS[lang]) {
    currentAppLanguage = lang;
  }
  if (!tray) return;

  const t = TRAY_TRANSLATIONS[currentAppLanguage] || TRAY_TRANSLATIONS.zh;
  const contextMenu = Menu.buildFromTemplate([
    {
      label: t.show,
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: t.quit,
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setToolTip(t.tooltip);
  tray.setContextMenu(contextMenu);
}

function createTray() {
  if (tray) return;
  try {
    const iconPath = path.join(__dirname, 'icon.png');
    const icon = fs.existsSync(iconPath)
      ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
      : nativeImage.createFromBuffer(
          Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAA7SURBVDhPY/wPBAwUACYoTVMDCgxgGtUAfBrBgQEN4NMIDmCGUf8PRjQ1oHg4N4BPIzgwaGEAxAAAqJgLCnO1WycAAAAASUVORK5CYII=',
            'base64'
          )
        );

    tray = new Tray(icon);
    updateTrayMenu(currentAppLanguage);
    tray.on('double-click', () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (err) {
    console.error('Tray creation error:', err);
  }
}

// IPC İşleyicileri
const secureTokenPath = () => path.join(app.getPath('userData'), 'secure-auth-token.bin');

ipcMain.handle('secure-token-set', (event, token) => {
  try {
    if (!safeStorage.isEncryptionAvailable()) return false;
    const encrypted = safeStorage.encryptString(String(token || ''));
    fs.writeFileSync(secureTokenPath(), encrypted, { mode: 0o600 });
    return true;
  } catch (e) {
    return false;
  }
});

ipcMain.handle('secure-token-get', () => {
  try {
    const file = secureTokenPath();
    if (!fs.existsSync(file)) return '';
    if (!safeStorage.isEncryptionAvailable()) return '';
    return safeStorage.decryptString(fs.readFileSync(file));
  } catch (e) {
    return '';
  }
});

ipcMain.handle('secure-token-clear', () => {
  try {
    const file = secureTokenPath();
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return true;
  } catch (e) {
    return false;
  }
});

ipcMain.handle('get-saved-session-files', (event, customDir) => {
  try {
    const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Roaming');

    const searchDirs = [
      customDir,
      DEFAULT_SESSIONS_DIR,
      path.join(localAppData, 'Fireki-Log-Studio', 'sessions'),
      path.join(localAppData, 'LS-RP-Log-Studio', 'sessions'),
      path.join(localAppData, 'GTAW-Log-Parser-FiveM', 'sessions'),
      path.join(localAppData, 'GTAW-Log-Studio', 'sessions'),
      path.join(localAppData, 'gtaw-log-studio', 'sessions'),
      path.join(appData, 'Fireki Studio', 'sessions'),
      path.join(appData, 'LS-RP Log Studio', 'sessions'),
      path.join(appData, 'GTAW Log Studio', 'sessions'),
      path.join(appData, 'gtaw-log-studio', 'sessions'),
    ].filter(Boolean);

    const seenFiles = new Set();
    const result = [];

    const collectTxtFilesFromDir = (dirPath) => {
      if (!fs.existsSync(dirPath)) return;
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          // Aylık alt klasörleri de tara (1 seviye derinlik)
          try {
            const subFiles = fs.readdirSync(fullPath).filter((f) => f.endsWith('.txt'));
            for (const sf of subFiles) {
              if (seenFiles.has(sf)) continue;
              seenFiles.add(sf);
              const sfPath = path.join(fullPath, sf);
              const stat = fs.statSync(sfPath);
              const content = fs.readFileSync(sfPath, 'utf8');
              result.push({
                fileName: sf,
                filePath: sfPath,
                content,
                modifiedAt: stat.mtimeMs,
                size: stat.size,
              });
            }
          } catch (e) {}
        } else if (entry.isFile() && entry.name.endsWith('.txt')) {
          if (seenFiles.has(entry.name)) continue;
          seenFiles.add(entry.name);
          const stat = fs.statSync(fullPath);
          const content = fs.readFileSync(fullPath, 'utf8');
          result.push({
            fileName: entry.name,
            filePath: fullPath,
            content,
            modifiedAt: stat.mtimeMs,
            size: stat.size,
          });
        }
      }
    };

    for (const dir of searchDirs) {
      collectTxtFilesFromDir(dir);
    }

    return result.sort((a, b) => b.modifiedAt - a.modifiedAt);
  } catch (err) {
    console.error('Saved sessions read error:', err);
    return [];
  }
});

ipcMain.handle('select-folder-dialog', async () => {
  if (!mainWindow) return null;
  const dialogTitle = '选择备份文件夹';
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: dialogTitle,
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('get-default-backup-path', () => {
  return DEFAULT_SESSIONS_DIR;
});

ipcMain.handle('update-capture-settings', (event, newSettings) => {
  if (captureEngine) {
    captureEngine.updateSettings(newSettings);
  }
  if (typeof newSettings?.closeToTray === 'boolean') {
    closeToTrayEnabled = newSettings.closeToTray;
  }
  return { success: true };
});

let lastForegroundCheck = { timestamp: 0, state: 'ALTTAB_HIDDEN' };

ipcMain.handle('is-fivem-foreground', (event, ignoreSecondMonitor = true) => {
  return new Promise((resolve) => {
    const now = Date.now();
    const evaluateState = (stateStr) => {
      if (stateStr === 'FOREGROUND_FIVEM' || stateStr === 'FOREGROUND_STUDIO') {
        return true; // Oyunda veya doğrudan Log Studio içindeyken ses çalma
      }
      if (stateStr === 'VISIBLE_SECOND_MONITOR' && ignoreSecondMonitor) {
        return true; // Çift monitörde Windowed Borderless oyun yan ekranda açıkken ses çalma
      }
      return false; // Alt+Tab'da (simge durumunda veya aynı ekranda başka pencere altında) -> ses çal
    };

    if (now - lastForegroundCheck.timestamp < 1500) {
      return resolve(evaluateState(lastForegroundCheck.state));
    }

    const scriptPath = path.join(__dirname, 'getActiveProcess.ps1');
    require('child_process').exec(
      `powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { windowsHide: true, timeout: 2500 },
      (err, stdout) => {
        if (err) {
          // Hata veya zaman aşımı durumunda oyundaymış gibi varsay (yanlış alarm çalmasını önle)
          return resolve(true);
        }
        const stateStr = (stdout || '').trim().toUpperCase();
        lastForegroundCheck = { timestamp: Date.now(), state: stateStr };
        resolve(evaluateState(stateStr));
      }
    );
  });
});

ipcMain.handle('set-start-with-windows', (event, enable) => {
  try {
    const targetExe = process.env.PORTABLE_EXECUTABLE_FILE || app.getPath('exe');
    app.setLoginItemSettings({
      openAtLogin: Boolean(enable),
      path: targetExe,
      args: ['--minimized'],
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('update-app-language', (event, lang) => {
  updateTrayMenu(lang);
  return { success: true };
});

ipcMain.handle('open-external-url', (event, url) => {
  if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
    shell.openExternal(url);
    return { success: true };
  }
  return { success: false, error: 'Invalid URL protocol' };
});

let latestReleaseData = null;
let downloadedInstallerPath = null;

function downloadFileWithRedirects(url, destPath, onProgress) {
  return new Promise((resolve, reject) => {
    function get(currentUrl, redirectCount = 0) {
      if (redirectCount > 6) return reject(new Error('Too many redirects'));

      try {
        const parsedUrl = new URL(currentUrl);
        const req = https.get(parsedUrl, { headers: { 'User-Agent': 'Fireki-Log-Studio' } }, (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            return get(res.headers.location, redirectCount + 1);
          }
          if (res.statusCode !== 200) {
            return reject(new Error(`Download failed with HTTP ${res.statusCode}`));
          }

          const totalBytes = parseInt(res.headers['content-length'] || '0', 10);
          let downloadedBytes = 0;
          const fileStream = fs.createWriteStream(destPath);

          res.on('data', (chunk) => {
            downloadedBytes += chunk.length;
            if (onProgress) {
              onProgress({
                downloaded: downloadedBytes,
                total: totalBytes,
                percent: totalBytes > 0 ? Math.round((downloadedBytes / totalBytes) * 100) : 0,
              });
            }
          });

          res.pipe(fileStream);

          fileStream.on('finish', () => {
            fileStream.close(() => resolve(destPath));
          });

          fileStream.on('error', (err) => {
            fs.unlink(destPath, () => {});
            reject(err);
          });
        });

        req.on('error', (err) => {
          fs.unlink(destPath, () => {});
          reject(err);
        });
      } catch (err) {
        reject(err);
      }
    }

    get(url);
  });
}

function isPortableApp() {
  if (process.env.PORTABLE_EXECUTABLE_FILE || process.env.PORTABLE_EXECUTABLE_DIR || process.env.PORTABLE_EXECUTABLE_APP_FILENAME) {
    return true;
  }
  const exePath = app.getPath('exe') || '';
  if (exePath.toLowerCase().includes('\\temp\\') || exePath.toLowerCase().includes('/temp/')) {
    return true;
  }
  const appData = process.env.LOCALAPPDATA || '';
  const progFiles = process.env['ProgramFiles'] || '';
  const progFiles86 = process.env['ProgramFiles(x86)'] || '';
  const isInstalled = (appData && exePath.toLowerCase().startsWith(appData.toLowerCase())) ||
                      (progFiles && exePath.toLowerCase().startsWith(progFiles.toLowerCase())) ||
                      (progFiles86 && exePath.toLowerCase().startsWith(progFiles86.toLowerCase()));
  return !isInstalled;
}

function isNewerVersion(latest, current) {
  if (!latest || !current) return false;
  const parse = (v) =>
    String(v)
      .replace(/^v+/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const l = parse(latest);
  const c = parse(current);
  const len = Math.max(l.length, c.length);
  for (let i = 0; i < len; i++) {
    const lv = l[i] || 0;
    const cv = c[i] || 0;
    if (lv > cv) return true;
    if (lv < cv) return false;
  }
  return false;
}

// 自动更新源：GitHub 仓库（owner/repo）
const RELEASE_REPO = 'aayorishy/LS-RP-Log-Studio';

ipcMain.handle('check-for-updates', async () => {
  const currentVer = (app.getVersion() || '1.0.0').replace(/^v+/, '');

  if (!RELEASE_REPO) {
    return {
      currentVersion: currentVer,
      latestVersion: currentVer,
      hasUpdate: false,
      isPortable: isPortableApp(),
      releaseNotes: '',
      url: 'https://github.com/aayorishy/LS-RP-Log-Studio/releases',
    };
  }

  return new Promise((resolve) => {
    const options = {
      hostname: 'api.github.com',
      path: `/repos/${RELEASE_REPO}/releases/latest`,
      headers: { 'User-Agent': 'Fireki-Log-Studio' },
    };

    const req = https.get(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          latestReleaseData = json;
          const rawTag = (json.tag_name || currentVer).replace(/^v+/, '');
          const hasUpdate = Boolean(json.tag_name && isNewerVersion(rawTag, currentVer));

          const isPortable = isPortableApp();
          let targetAsset = null;

          if (isPortable) {
            // Portable kullanıcılar için setup olmayan tekil .exe dosyasını hedefle
            targetAsset = json.assets?.find((a) => a.name.endsWith('.exe') && !a.name.toLowerCase().includes('setup'));
            if (!targetAsset) {
              targetAsset = json.assets?.find((a) => a.name.endsWith('.exe'));
            }
          } else {
            // Kurulumlu sürüm kullananlar için Setup .exe dosyasını hedefle
            targetAsset = json.assets?.find((a) => a.name.toLowerCase().includes('setup') && a.name.endsWith('.exe'));
            if (!targetAsset) {
              targetAsset = json.assets?.find((a) => a.name.endsWith('.exe'));
            }
          }

          resolve({
            currentVersion: currentVer,
            latestVersion: rawTag,
            hasUpdate: hasUpdate,
            isPortable: isPortable,
            releaseNotes: json.body || '',
            url: json.html_url || 'https://github.com/aayorishy/LS-RP-Log-Studio/releases',
            assetName: targetAsset?.name,
            assetSize: targetAsset?.size,
            downloadUrl: targetAsset?.browser_download_url,
          });
        } catch (e) {
          resolve({
            currentVersion: currentVer,
            latestVersion: currentVer,
            hasUpdate: false,
            releaseNotes: '',
          });
        }
      });
    });

    req.on('error', () => {
      resolve({
        currentVersion: currentVer,
        latestVersion: currentVer,
        hasUpdate: false,
        releaseNotes: '',
      });
    });

    req.setTimeout(6000, () => {
      req.destroy();
      resolve({
        currentVersion: currentVer,
        latestVersion: currentVer,
        hasUpdate: false,
        releaseNotes: '',
      });
    });
  });
});

ipcMain.handle('download-update', async (event, customDownloadUrl) => {
  const isPortable = isPortableApp();
  let targetAsset = null;

  if (isPortable) {
    targetAsset = latestReleaseData?.assets?.find((a) => a.name.endsWith('.exe') && !a.name.toLowerCase().includes('setup'));
    if (!targetAsset) {
      targetAsset = latestReleaseData?.assets?.find((a) => a.name.endsWith('.exe'));
    }
  } else {
    targetAsset = latestReleaseData?.assets?.find((a) => a.name.toLowerCase().includes('setup') && a.name.endsWith('.exe'));
    if (!targetAsset) {
      targetAsset = latestReleaseData?.assets?.find((a) => a.name.endsWith('.exe'));
    }
  }

  const downloadUrl = customDownloadUrl || targetAsset?.browser_download_url;
  const fileName = targetAsset?.name || (isPortable ? `Fireki_Log_Studio_${Date.now()}.exe` : `Fireki_Log_Studio_Setup_${Date.now()}.exe`);
  const destPath = path.join(app.getPath('temp'), fileName);

  if (!downloadUrl) {
    return { success: false, error: 'No download asset found in release' };
  }

  try {
    await downloadFileWithRedirects(downloadUrl, destPath, (progress) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-download-progress', progress);
      }
    });

    downloadedInstallerPath = destPath;
    return { success: true, filePath: destPath };
  } catch (err) {
    console.error('Download update error:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('install-update', async (event, customInstallerPath) => {
  const downloadedPath = customInstallerPath || downloadedInstallerPath;
  if (!downloadedPath || !fs.existsSync(downloadedPath)) {
    return { success: false, error: 'Update file not found' };
  }

  const isPortable = isPortableApp();
  const portableOrigFile = process.env.PORTABLE_EXECUTABLE_FILE;
  const portableOrigDir = process.env.PORTABLE_EXECUTABLE_DIR || (portableOrigFile ? path.dirname(portableOrigFile) : null);

  try {
    const { spawn } = require('child_process');

    isQuitting = true;
    closeToTrayEnabled = false;
    if (tray) {
      try { tray.destroy(); } catch (e) {}
      tray = null;
    }
    if (captureEngine) {
      try { captureEngine.stop(); } catch (e) {}
      captureEngine = null;
    }

    if (isPortable && (portableOrigFile || portableOrigDir)) {
      // Hedef dosya yolu: kullanıcının klasöründeki güncel isimli dosya
      const targetExePath = portableOrigDir ? path.join(portableOrigDir, path.basename(downloadedPath)) : portableOrigFile;
      const vbsPath = path.join(app.getPath('temp'), `lsrp_update_${Date.now()}.vbs`);

      // 100% sessiz, siyah CMD penceresi çıkarmayan Windows Script Host (wscript) köprüsü
      // Eski sürüm dosyasını yeni sürümle değiştirir veya temizler ve yeni sürümü başlatır
      const oldExe = (portableOrigFile && portableOrigFile.toLowerCase() !== targetExePath.toLowerCase()) ? portableOrigFile.replace(/\\/g, '\\\\') : '';
      const vbsContent = `
Set WshShell = CreateObject("WScript.Shell")
WScript.Sleep 1500
Set fso = CreateObject("Scripting.FileSystemObject")
On Error Resume Next
fso.CopyFile "${downloadedPath.replace(/\\/g, '\\\\')}", "${targetExePath.replace(/\\/g, '\\\\')}", True
${oldExe ? `fso.DeleteFile "${oldExe}", True` : ''}
WshShell.Run Chr(34) & "${targetExePath.replace(/\\/g, '\\\\')}" & Chr(34), 1, False
fso.DeleteFile WScript.ScriptFullName
`;

      fs.writeFileSync(vbsPath, vbsContent, 'utf8');

      const child = spawn('wscript.exe', [vbsPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      child.unref();

      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          try { mainWindow.destroy(); } catch (e) {}
        }
        app.exit(0);
      }, 300);

      return { success: true };
    } else {
      const child = spawn(downloadedPath, [], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      child.unref();

      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          try { mainWindow.destroy(); } catch (e) {}
        }
        app.exit(0);
      }, 400);

      return { success: true };
    }
  } catch (err) {
    console.error('Install update failed:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('copy-image-to-clipboard', (event, base64Data) => {
  try {
    const { clipboard, nativeImage } = require('electron');
    const image = nativeImage.createFromDataURL(base64Data);
    clipboard.writeImage(image);
    return { success: true };
  } catch (err) {
    console.error('Clipboard copy error:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('open-file-dialog', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: '日志与文本文件 (*.txt, *.log)', extensions: ['txt', 'log'] },
      { name: '所有文件 (*.*)', extensions: ['*'] },
    ],
  });

  if (result.canceled || result.filePaths.length === 0) return null;
  const filePath = result.filePaths[0];
  const content = fs.readFileSync(filePath, 'utf8');
  return { filePath, content, fileName: path.basename(filePath) };
});

ipcMain.handle('save-file-dialog', async (event, { defaultName, content, filters }) => {
  if (!mainWindow) return null;
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultName,
    filters: filters || [{ name: '文本文件 (*.txt)', extensions: ['txt'] }],
  });

  if (result.canceled || !result.filePath) return null;
  fs.writeFileSync(result.filePath, content, 'utf8');
  return { success: true, filePath: result.filePath };
});

// Pencere Kontrolleri
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (closeToTrayEnabled && mainWindow) {
    mainWindow.hide();
  } else if (mainWindow) {
    mainWindow.close();
  }
});

const MODS_CONFIG_FILE = path.join(app.getPath('userData'), 'mods-config.json');
const MODS_MANIFEST_FILE = path.join(app.getPath('userData'), 'mods-manifest.json');

function readJsonFile(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeJsonFile(file, data) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (e) {
    return false;
  }
}

function modsConfig() {
  const cfg = readJsonFile(MODS_CONFIG_FILE, {});
  if (!cfg.stagingRoot) cfg.stagingRoot = path.join(app.getPath('userData'), 'ModWorkspace');
  if (!cfg.fivemPath) cfg.fivemPath = '';
  return cfg;
}

function isFiveMAppDir(dir) {
  try {
    return fs.existsSync(dir)
      && fs.statSync(dir).isDirectory()
      && (fs.existsSync(path.join(dir, 'FiveM.exe')) || fs.existsSync(path.join(dir, 'FiveM.app')));
  } catch (e) {
    return false;
  }
}

function normalizeFiveMModsPath(input) {
  let selected = path.resolve(String(input || ''));
  if (!fs.existsSync(selected)) return '';
  const base = path.basename(selected).toLowerCase();

  if (base === 'mods') return selected;
  if (base === 'fivem application data') return path.join(selected, 'mods');
  if (base === 'fivem.app') return path.join(selected, 'mods');

  const dataDir = path.join(selected, 'FiveM Application Data');
  if (fs.existsSync(dataDir) && fs.statSync(dataDir).isDirectory()) return path.join(dataDir, 'mods');

  const appDir = path.join(selected, 'FiveM.app');
  if (fs.existsSync(appDir) && fs.statSync(appDir).isDirectory()) return path.join(appDir, 'mods');

  return path.join(selected, 'mods');
}

function ensureFiveMModsDir(fivemPath) {
  const modsDir = normalizeFiveMModsPath(fivemPath);
  if (!modsDir) return '';
  fs.mkdirSync(modsDir, { recursive: true });
  return modsDir;
}

function modSlug(title, id) {
  const base = String(title || 'mod').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'mod';
  return base + '-' + String(id || Date.now());
}

function modFolderName(title) {
  const base = String(title || 'mod').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'mod';
  return base;
}

function modsBackupRoot(cfg) {
  return path.join(cfg.stagingRoot || path.join(app.getPath('userData'), 'ModWorkspace'), 'backups');
}

function safeModId(id) {
  return String(id || 'unknown').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 80) || 'unknown';
}

function createModBackup(id) {
  const cfg = modsConfig();
  const manifest = readJsonFile(MODS_MANIFEST_FILE, []);
  const list = Array.isArray(manifest) ? manifest : [];
  const record = list.find((item) => String(item.id) === String(id));
  if (!record) return { success: false, error: '模组记录不存在' };
  const files = (Array.isArray(record.installedFiles) ? record.installedFiles : []).filter((file) => file && fs.existsSync(file));
  if (files.length === 0) return { success: false, error: '没有可备份的已安装文件' };

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(modsBackupRoot(cfg), safeModId(id), stamp);
  const filesDir = path.join(dir, 'files');
  fs.mkdirSync(filesDir, { recursive: true });
  const items = [];
  files.forEach((file, index) => {
    try {
      const name = String(index).padStart(2, '0') + '-' + path.basename(file);
      const dest = path.join(filesDir, name);
      fs.copyFileSync(file, dest);
      items.push({ original: file, backup: dest, disabled: file.toLowerCase().endsWith('.disabled') });
    } catch (e) {}
  });
  if (items.length === 0) return { success: false, error: '备份文件复制失败' };
  const meta = { id: String(record.id), title: record.title || '', version: record.version || '', createdAt: Date.now(), files: items };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  return { success: true, backupPath: dir, count: items.length, createdAt: meta.createdAt };
}

function listModBackups(id) {
  const cfg = modsConfig();
  const root = path.join(modsBackupRoot(cfg), safeModId(id));
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const dir = path.join(root, entry.name);
      let meta = {};
      try { meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8')); } catch (e) {}
      return { path: dir, name: entry.name, createdAt: meta.createdAt || 0, count: Array.isArray(meta.files) ? meta.files.length : 0 };
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

function restoreModBackup(id) {
  const backups = listModBackups(id);
  if (backups.length === 0) return { success: false, error: '没有可用备份' };
  const dir = backups[0].path;
  let meta;
  try { meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8')); } catch (e) {
    return { success: false, error: '备份信息损坏' };
  }
  const restored = [];
  for (const item of (Array.isArray(meta.files) ? meta.files : [])) {
    try {
      if (!fs.existsSync(item.backup)) continue;
      fs.mkdirSync(path.dirname(item.original), { recursive: true });
      fs.copyFileSync(item.backup, item.original);
      restored.push(item.original);
    } catch (e) {}
  }
  if (restored.length === 0) return { success: false, error: '备份文件已丢失' };

  const manifest = readJsonFile(MODS_MANIFEST_FILE, []);
  const list = Array.isArray(manifest) ? manifest : [];
  let record = list.find((entry) => String(entry.id) === String(id));
  if (!record) {
    record = { id: String(id), title: meta.title || '模组', version: meta.version || '', installed: true, downloadedAt: Date.now() };
    list.unshift(record);
  }
  record.installedFiles = restored;
  record.installed = true;
  record.enabled = true;
  record.restoredAt = Date.now();
  record.backupPath = dir;
  writeJsonFile(MODS_MANIFEST_FILE, list);
  return { success: true, restored, backupPath: dir };
}

function resolve7zaPath() {
  const candidates = [];
  const unpacked = path.join(process.resourcesPath || '', 'app.asar.unpacked', 'node_modules', '7zip-bin', 'win', process.arch === 'ia32' ? 'ia32' : 'x64', '7za.exe');
  candidates.push(unpacked);
  candidates.push(path.join(__dirname, '..', 'node_modules', '7zip-bin', 'win', process.arch === 'ia32' ? 'ia32' : 'x64', '7za.exe'));
  for (const candidate of candidates) {
    try { if (fs.existsSync(candidate)) return candidate; } catch (e) {}
  }
  return '';
}

let activeDownloadRequest = null;

function downloadToFile(url, dest, token, onProgress) {
  try {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return Promise.resolve(dest);
  } catch (e) {}

  return new Promise((resolve, reject) => {
    let parsed;
    try { parsed = new URL(url); } catch (e) { return reject(new Error('下载地址无效')); }
    const client = parsed.protocol === 'http:' ? require('http') : https;
    const part = dest + '.part';
    let offset = 0;
    try { if (fs.existsSync(part)) offset = fs.statSync(part).size; } catch (e) {}
    const headers = {
      'User-Agent': 'Fireki-Log-Studio',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    };
    if (offset > 0) headers.Range = 'bytes=' + offset + '-';

    const req = client.get(parsed, { headers }, (res) => {
      activeDownloadRequest = null;
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return downloadToFile(new URL(res.headers.location, url).toString(), dest, token, onProgress).then(resolve, reject);
      }
      if (res.statusCode === 416) {
        res.resume();
        try { if (fs.existsSync(part) && fs.statSync(part).size > 0) fs.renameSync(part, dest); } catch (e) {}
        return fs.existsSync(dest) ? resolve(dest) : reject(new Error('下载失败 HTTP 416'));
      }
      if (res.statusCode !== 200 && res.statusCode !== 206) {
        res.resume();
        return reject(new Error('下载失败 HTTP ' + res.statusCode));
      }
      const append = res.statusCode === 206 && offset > 0;
      if (!append) offset = 0;
      const total = offset + Number(res.headers['content-length'] || 0);
      let received = offset;
      const out = fs.createWriteStream(part, { flags: append ? 'a' : 'w' });
      res.on('data', (chunk) => {
        received += chunk.length;
        if (onProgress && total > 0) onProgress(Math.min(99, Math.round((received / total) * 100)), received, total);
      });
      res.pipe(out);
      out.on('finish', () => out.close(() => {
        try { fs.renameSync(part, dest); } catch (e) { return reject(e); }
        if (onProgress) onProgress(100, received, total);
        resolve(dest);
      }));
      out.on('error', reject);
      res.on('error', reject);
    });
    activeDownloadRequest = req;
    req.on('close', () => { if (activeDownloadRequest === req) activeDownloadRequest = null; });
    req.on('error', reject);
    req.setTimeout(120000, () => req.destroy(new Error('下载超时')));
  });
}

ipcMain.handle('mods:get-config', () => {
  const cfg = modsConfig();
  const exists = cfg.fivemPath ? fs.existsSync(cfg.fivemPath) : false;
  return { ...cfg, fivemExists: exists };
});

ipcMain.handle('mods:select-staging', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'], title: '选择模组工作目录' });
  if (result.canceled || !result.filePaths[0]) return { success: false };
  const cfg = modsConfig();
  cfg.stagingRoot = result.filePaths[0];
  fs.mkdirSync(cfg.stagingRoot, { recursive: true });
  writeJsonFile(MODS_CONFIG_FILE, cfg);
  return { success: true, stagingRoot: cfg.stagingRoot };
});

ipcMain.handle('mods:select-fivem', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'], title: '选择 FiveM.app 或 FiveM 安装目录' });
  if (result.canceled || !result.filePaths[0]) return { success: false };
  const modsDir = ensureFiveMModsDir(result.filePaths[0]);
  if (!modsDir) return { success: false, error: '目录不存在' };
  const cfg = modsConfig();
  cfg.fivemPath = modsDir;
  writeJsonFile(MODS_CONFIG_FILE, cfg);
  return { success: true, fivemPath: modsDir, modsDir };
});

ipcMain.handle('mods:detect-fivem', () => {
  const local = process.env.LOCALAPPDATA || '';
  const candidates = [];
  const add = (value) => {
    if (!value) return;
    const resolved = path.resolve(value);
    if (!candidates.includes(resolved)) candidates.push(resolved);
  };

  for (const drive of ['C:\\', 'D:\\', 'E:\\', 'F:\\']) {
    try {
      if (!fs.existsSync(drive)) continue;
      add(path.join(drive, 'FiveM', 'FiveM Application Data'));
      add(path.join(drive, 'FiveM', 'FiveM.app'));
      add(path.join(drive, 'FiveM', 'FiveM Application Data', 'mods'));
      add(path.join(drive, 'FiveM', 'FiveM.app', 'mods'));
      add(path.join(drive, 'FiveM'));
      add(path.join(drive, 'FiveM.app'));
      add(path.join(drive, 'Games', 'FiveM', 'FiveM.app'));
      add(path.join(drive, 'SteamLibrary', 'steamapps', 'common', 'FiveM', 'FiveM.app'));
      add(path.join(drive, 'Program Files', 'FiveM', 'FiveM.app'));
      add(path.join(drive, 'Program Files (x86)', 'FiveM', 'FiveM.app'));

      // 兜底：扫描盘符根目录下名称包含 FiveM 的文件夹
      try {
        for (const entry of fs.readdirSync(drive, { withFileTypes: true })) {
          if (!entry.isDirectory() || !/fivem/i.test(entry.name)) continue;
          const folder = path.join(drive, entry.name);
          add(folder);
          add(path.join(folder, 'FiveM Application Data'));
          add(path.join(folder, 'FiveM.app'));
          add(path.join(folder, 'mods'));
        }
      } catch (e) {}
    } catch (e) {}
  }

  // AppData 只作为最后的回退，避免优先选中空缓存目录
  add(path.join(local, 'FiveM', 'FiveM.app'));
  add(path.join(local, 'FiveM', 'FiveM Application Data'));
  add(path.join(local, 'FiveM'));

  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate) || !fs.statSync(candidate).isDirectory()) continue;
      const modsDir = ensureFiveMModsDir(candidate);
      if (!modsDir || !fs.existsSync(modsDir)) continue;
      const cfg = modsConfig();
      cfg.fivemPath = modsDir;
      writeJsonFile(MODS_CONFIG_FILE, cfg);
      return { success: true, fivemPath: modsDir, modsDir };
    } catch (e) {}
  }
  return { success: false, error: '未找到 FiveM mods 目录，请手动选择 FiveM Application Data 或 FiveM.app' };
});

ipcMain.handle('mods:list-installed', () => {
  const manifest = readJsonFile(MODS_MANIFEST_FILE, []);
  const list = Array.isArray(manifest) ? manifest.map((item) => ({
    ...item,
    installed: Boolean(item.installed && (
      Array.isArray(item.installedFiles) && item.installedFiles.length > 0
        ? item.installedFiles.every((file) => fs.existsSync(file))
        : item.installPath && fs.existsSync(item.installPath)
    )),
    enabled: item.enabled !== false,
    size: (Array.isArray(item.installedFiles) ? item.installedFiles : []).reduce((total, file) => {
      try { return total + (fs.existsSync(file) ? fs.statSync(file).size : 0); } catch (e) { return total; }
    }, 0),
  })) : [];
  writeJsonFile(MODS_MANIFEST_FILE, list);
  return list;
});

ipcMain.handle('mods:download', async (event, payload) => {
  try {
    const mod = payload || {};
    if (!mod.url) return { success: false, error: '缺少下载地址' };
    const cfg = modsConfig();
    const workspace = path.join(cfg.stagingRoot, modSlug(mod.title, mod.id));
    const downloads = path.join(cfg.stagingRoot, '.downloads');
    fs.mkdirSync(downloads, { recursive: true });
    fs.mkdirSync(workspace, { recursive: true });

    const ext = String(mod.fileName || '').toLowerCase().match(/\.(rpf|zip|7z)$/)?.[1] || 'zip';
    const versionPart = String(mod.version || '1.0.0').replace(/[^a-zA-Z0-9._-]+/g, '_');
    const archive = path.join(downloads, `${mod.id || Date.now()}-${versionPart}.${ext}`);
    await downloadToFile(String(mod.url), archive, String(payload.token || ''), (percent, received, total) => {
      if (!event.sender.isDestroyed()) event.sender.send('mods:download-progress', { id: mod.id, percent, received, total });
    });

    let sourcePath = archive;
    if (ext === 'zip' || ext === '7z') {
      const _7z = require('7zip-min');
      const sevenZip = resolve7zaPath();
      if (!sevenZip) throw new Error('未找到 7za.exe，无法解压压缩包');
      _7z.config({ binaryPath: sevenZip });
      const extractDir = path.join(workspace, 'files');
      fs.mkdirSync(extractDir, { recursive: true });
      await _7z.unpack(archive, extractDir);
      sourcePath = extractDir;
    } else {
      sourcePath = path.join(workspace, String(mod.fileName || 'mod.rpf'));
      fs.copyFileSync(archive, sourcePath);
    }

    const manifest = readJsonFile(MODS_MANIFEST_FILE, []);
    const list = Array.isArray(manifest) ? manifest.filter((item) => String(item.id) !== String(mod.id)) : [];
    const record = {
      id: String(mod.id || ''),
      title: String(mod.title || '未命名模组'),
      version: String(mod.version || ''),
      fileName: String(mod.fileName || ''),
      stagingPath: workspace,
      sourcePath,
      archivePath: archive,
      installPath: '',
      installed: false,
      downloadedAt: Date.now(),
    };
    list.unshift(record);
    writeJsonFile(MODS_MANIFEST_FILE, list);
    return { success: true, record };
  } catch (e) {
    return { success: false, error: e.message || '下载或解压失败' };
  }
});

ipcMain.handle('mods:install', (event, id, options = {}) => {
  try {
    const cfg = modsConfig();
    const modsDir = ensureFiveMModsDir(cfg.fivemPath);
    if (!modsDir) return { success: false, error: '请先选择 FiveM.app 目录' };
    const manifest = readJsonFile(MODS_MANIFEST_FILE, []);
    const list = Array.isArray(manifest) ? manifest : [];
    const record = list.find((item) => String(item.id) === String(id));
    if (!record || !fs.existsSync(record.sourcePath)) return { success: false, error: '模组文件不存在，请重新下载' };

    if (record.installed && Array.isArray(record.installedFiles) && record.installedFiles.length > 0
        && record.installedFiles.every((file) => fs.existsSync(file))) {
      if (!options.force) return { success: false, error: '该模组已经安装' };
      const backup = createModBackup(id);
      if (!backup.success) return backup;
      for (const file of record.installedFiles) {
        try { if (file && fs.existsSync(file)) fs.rmSync(file, { recursive: true, force: true }); } catch (e) {}
      }
      record.installed = false;
      record.installedFiles = [];
    }

    // 直接把 .rpf 放到 mods 根目录，和参考图一致。
    const source = record.sourcePath;
    const stat = fs.statSync(source);
    const installedFiles = [];
    const rpfFiles = [];
    const conflicts = [];

    const collectRpf = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collectRpf(full);
        else if (entry.name.toLowerCase().endsWith('.rpf')) rpfFiles.push(full);
      }
    };

    if (stat.isDirectory()) collectRpf(source);
    else if (path.basename(source).toLowerCase().endsWith('.rpf')) rpfFiles.push(source);

    if (rpfFiles.length > 0) {
      for (const rpf of rpfFiles) {
        let target = path.join(modsDir, path.basename(rpf));
        if (fs.existsSync(target)) {
          conflicts.push(path.basename(target));
          const stem = path.basename(rpf, path.extname(rpf));
          target = path.join(modsDir, stem + '-' + (record.id || Date.now()) + '.rpf');
        }
        fs.copyFileSync(rpf, target);
        installedFiles.push(target);
      }
    } else if (stat.isDirectory()) {
      return { success: false, error: '压缩包内没有找到 .rpf 文件' };
    } else {
      const target = path.join(modsDir, path.basename(source));
      fs.copyFileSync(source, target);
      installedFiles.push(target);
    }

    record.installPath = modsDir;
    record.installedFiles = installedFiles;
    record.installed = true;
    record.enabled = true;
    writeJsonFile(MODS_MANIFEST_FILE, list);
    return { success: true, installPath: modsDir, installedFiles, conflicts };
  } catch (e) {
    return { success: false, error: e.message || '安装失败' };
  }
});

ipcMain.handle('mods:set-enabled', (event, id, enabled) => {
  try {
    const manifest = readJsonFile(MODS_MANIFEST_FILE, []);
    const list = Array.isArray(manifest) ? manifest : [];
    const record = list.find((item) => String(item.id) === String(id));
    const files = Array.isArray(record?.installedFiles) && record.installedFiles.length > 0
      ? record.installedFiles
      : (record?.installPath && fs.existsSync(record.installPath) ? [record.installPath] : []);
    if (!record || files.length === 0) {
      return { success: false, error: '模组尚未安装' };
    }

    const wantEnabled = Boolean(enabled);
    if (Boolean(record.enabled !== false) === wantEnabled) {
      return { success: true, enabled: wantEnabled };
    }

    const nextFiles = [];
    for (const file of files) {
      if (!file || !fs.existsSync(file)) continue;
      const isDisabled = file.toLowerCase().endsWith('.disabled');
      let target = file;
      if (wantEnabled && isDisabled) {
        target = file.slice(0, -'.disabled'.length);
      } else if (!wantEnabled && !isDisabled) {
        target = file + '.disabled';
      }
      if (target !== file) {
        if (fs.existsSync(target)) return { success: false, error: '目标文件已存在，无法切换状态' };
        fs.renameSync(file, target);
      }
      nextFiles.push(target);
    }

    record.installedFiles = nextFiles;
    record.enabled = wantEnabled;
    record.installed = true;
    writeJsonFile(MODS_MANIFEST_FILE, list);
    return { success: true, enabled: wantEnabled };
  } catch (e) {
    return { success: false, error: e.message || '切换模组状态失败' };
  }
});

ipcMain.handle('mods:uninstall', (event, id) => {
  try {
    const manifest = readJsonFile(MODS_MANIFEST_FILE, []);
    const list = Array.isArray(manifest) ? manifest : [];
    const record = list.find((item) => String(item.id) === String(id));
    if (!record) return { success: false, error: '记录不存在' };
    if (Array.isArray(record.installedFiles)) {
      for (const file of record.installedFiles) {
        try {
          if (file && fs.existsSync(file)) fs.rmSync(file, { recursive: true, force: true });
        } catch (e) {}
      }
    } else if (record.installPath && fs.existsSync(record.installPath)) {
      fs.rmSync(record.installPath, { recursive: true, force: true });
    }
    // 同时删除模组工作目录（解压文件与下载的压缩包），避免残留。
    const cfg = modsConfig();
    const stagingRoot = path.resolve(cfg.stagingRoot || '');
    const underRoot = (target) => {
      if (!target) return false;
      const resolved = path.resolve(target);
      const rel = path.relative(stagingRoot, resolved);
      return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
    };
    try {
      if (record.stagingPath && underRoot(record.stagingPath) && fs.existsSync(record.stagingPath)) {
        fs.rmSync(record.stagingPath, { recursive: true, force: true });
      }
      if (record.archivePath && underRoot(record.archivePath) && fs.existsSync(record.archivePath)) {
        fs.rmSync(record.archivePath, { recursive: true, force: true });
      }
    } catch (e) {}

    const nextList = list.filter((item) => String(item.id) !== String(id));
    writeJsonFile(MODS_MANIFEST_FILE, nextList);
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message || '卸载失败' };
  }
});

ipcMain.handle('mods:backup', (event, id) => {
  try { return createModBackup(id); } catch (e) { return { success: false, error: e.message || '备份失败' }; }
});

ipcMain.handle('mods:list-backups', (event, id) => {
  try { return { success: true, backups: listModBackups(id) }; } catch (e) { return { success: false, error: e.message || '读取备份失败' }; }
});

ipcMain.handle('mods:restore-backup', (event, id) => {
  try { return restoreModBackup(id); } catch (e) { return { success: false, error: e.message || '恢复失败' }; }
});

ipcMain.handle('app:diagnostics', () => {
  let crash = '';
  try { crash = fs.existsSync(crashLogFile) ? fs.readFileSync(crashLogFile, 'utf8').slice(-20000) : ''; } catch (e) {}
  return {
    appVersion: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    userData: app.getPath('userData'),
    crashLog: crash,
    mods: modsConfig(),
  };
});

ipcMain.handle('mods:cancel-download', () => {
  try {
    if (activeDownloadRequest) {
      activeDownloadRequest.destroy(new Error('用户取消下载'));
      activeDownloadRequest = null;
      return { success: true };
    }
  } catch (e) {}
  return { success: false, error: '当前没有正在下载的任务' };
});

ipcMain.handle('mods:is-fivem-running', () => new Promise((resolve) => {
  try {
    const { execFile } = require('child_process');
    execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 4000 }, (error, stdout) => {
      if (error) return resolve({ running: false });
      const text = String(stdout || '').toLowerCase();
      resolve({ running: text.includes('fivem.exe') || text.includes('fivem_gtaprocess.exe') });
    });
  } catch (e) {
    resolve({ running: false });
  }
}));

ipcMain.handle('mods:open-folder', (event, target) => {
  const value = String(target || '');
  if (value && fs.existsSync(value)) shell.openPath(value);
  return { success: true };
});

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !closeToTrayEnabled) app.quit();
});
