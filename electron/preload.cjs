const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  getSavedSessionFiles: (customDir) => ipcRenderer.invoke('get-saved-session-files', customDir),
  selectFolderDialog: () => ipcRenderer.invoke('select-folder-dialog'),
  getDefaultBackupPath: () => ipcRenderer.invoke('get-default-backup-path'),
  updateCaptureSettings: (settings) => ipcRenderer.invoke('update-capture-settings', settings),
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  setStartWithWindows: (enable) => ipcRenderer.invoke('set-start-with-windows', enable),
  isFiveMForeground: (ignoreSecondMonitor) => ipcRenderer.invoke('is-fivem-foreground', ignoreSecondMonitor),
  updateAppLanguage: (lang) => ipcRenderer.invoke('update-app-language', lang),
  getPersistedSettings: () => ipcRenderer.invoke('get-persisted-settings'),
  savePersistedSettings: (data) => ipcRenderer.invoke('save-persisted-settings', data),
  secureTokenSet: (token) => ipcRenderer.invoke('secure-token-set', token),
  secureTokenGet: () => ipcRenderer.invoke('secure-token-get'),
  secureTokenClear: () => ipcRenderer.invoke('secure-token-clear'),
  clearLocalLogs: () => ipcRenderer.invoke('clear-local-logs'),
  modsGetConfig: () => ipcRenderer.invoke('mods:get-config'),
  modsSelectStaging: () => ipcRenderer.invoke('mods:select-staging'),
  modsSelectFiveM: () => ipcRenderer.invoke('mods:select-fivem'),
  modsDetectFiveM: () => ipcRenderer.invoke('mods:detect-fivem'),
  modsListInstalled: () => ipcRenderer.invoke('mods:list-installed'),
  modsDownload: (payload) => ipcRenderer.invoke('mods:download', payload),
  modsInstall: (id, options) => ipcRenderer.invoke('mods:install', id, options),
  modsSetEnabled: (id, enabled) => ipcRenderer.invoke('mods:set-enabled', id, enabled),
  modsUninstall: (id) => ipcRenderer.invoke('mods:uninstall', id),
  modsBackup: (id) => ipcRenderer.invoke('mods:backup', id),
  modsListBackups: (id) => ipcRenderer.invoke('mods:list-backups', id),
  modsRestoreBackup: (id) => ipcRenderer.invoke('mods:restore-backup', id),
  modsCancelDownload: () => ipcRenderer.invoke('mods:cancel-download'),
  modsIsFiveMRunning: () => ipcRenderer.invoke('mods:is-fivem-running'),
  getDiagnostics: () => ipcRenderer.invoke('app:diagnostics'),
  modsOpenFolder: (target) => ipcRenderer.invoke('mods:open-folder', target),
  onModsDownloadProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('mods:download-progress', handler);
    return () => ipcRenderer.removeListener('mods:download-progress', handler);
  },

  onFiveMStatus: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('fivem-status', handler);
    return () => ipcRenderer.removeListener('fivem-status', handler);
  },
  onFiveMSessionStart: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('fivem-session-start', handler);
    return () => ipcRenderer.removeListener('fivem-session-start', handler);
  },
  onFiveMNewLines: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('fivem-new-lines', handler);
    return () => ipcRenderer.removeListener('fivem-new-lines', handler);
  },
  onFiveMSessionEnd: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('fivem-session-end', handler);
    return () => ipcRenderer.removeListener('fivem-session-end', handler);
  },
  copyImageToClipboard: (base64Data) => ipcRenderer.invoke('copy-image-to-clipboard', base64Data),
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  saveFileDialog: (options) => ipcRenderer.invoke('save-file-dialog', options),
  downloadUpdate: (url) => ipcRenderer.invoke('download-update', url),
  installUpdate: (filePath) => ipcRenderer.invoke('install-update', filePath),
  onUpdateDownloadProgress: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('update-download-progress', handler);
    return () => ipcRenderer.removeListener('update-download-progress', handler);
  },
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
});
