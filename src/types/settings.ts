import type { CustomChannelRule } from './log';

export type SessionDateFormat = 'DD/MMM/YYYY' | 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY';

export interface AppSettings {
  // Otomatik Yedekleme Ayarları
  autoBackupEnabled: boolean;
  backupPath: string;
  backupOnGameClose: boolean;
  backupPeriodic: boolean;
  periodicIntervalMinutes: number;
  removeTimestamps: boolean;
  suppressNotifications: boolean;
  warnDuplicateBackups: boolean;
  closeToTray: boolean;
  startWithWindows: boolean;
  startMinimizedToTray: boolean;
  sessionDateFormat: SessionDateFormat;
  backupMonthlyFolders: boolean;
  customChannels: CustomChannelRule[];

  // Hızlı Bağlantı Butonları
  showWebsiteIcon: boolean;
  showForumsIcon: boolean;
  showUcpIcon: boolean;

  // Güncelleme Ayarları
  autoCheckUpdates: boolean;
  ignoreBetaUpdates: boolean;
  updateTimeoutSeconds: number;

  // Sesli Uyarılar & AFK Alarmı
  soundAlertsEnabled: boolean;
  onlyAlertWhenAltTabbed: boolean;
  ignoreSecondMonitorAltTab: boolean;
  alertCharacterName: string;
  alertOnPM: boolean;
  alertOnSMS: boolean;
  alertCustomKeywords: string;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  autoBackupEnabled: true,
  backupPath: '',
  backupOnGameClose: true,
  backupPeriodic: true,
  periodicIntervalMinutes: 10,
  removeTimestamps: false,
  suppressNotifications: true,
  warnDuplicateBackups: false,
  closeToTray: true,
  startWithWindows: false,
  startMinimizedToTray: false,
  sessionDateFormat: 'YYYY-MM-DD',
  backupMonthlyFolders: false,
  customChannels: [
    { id: 'cc_mic', name: '麦克风 / 舞台', pattern: '[Microphone]', color: '#FDBA74' },
    { id: 'cc_low', name: '低声说话（[Low]）', pattern: '[Low]', color: '#CBD5E1' },
  ],

  showWebsiteIcon: true,
  showForumsIcon: true,
  showUcpIcon: true,

  autoCheckUpdates: true,
  ignoreBetaUpdates: true,
  updateTimeoutSeconds: 5,

  soundAlertsEnabled: true,
  onlyAlertWhenAltTabbed: true,
  ignoreSecondMonitorAltTab: true,
  alertCharacterName: '',
  alertOnPM: true,
  alertOnSMS: true,
  alertCustomKeywords: 'Code 3, PANIC, /dep',
};
