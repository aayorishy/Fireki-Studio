import React, { useState } from 'react';
import { 
  X, 
  Settings, 
  RotateCcw, 
  Save, 
  Check, 
  Bell, 
  Play,
  Monitor,
  Power,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import type { AppSettings } from '../../types/settings';
import { DEFAULT_APP_SETTINGS } from '../../types/settings';
import { soundAlerts } from '../../core/soundAlerts';
import { db } from '../../db';
import { useLanguage } from '../../i18n/LanguageContext';

interface ProgramSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
}

export const ProgramSettingsModal: React.FC<ProgramSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}) => {
  if (!isOpen) return null;

  const { t } = useLanguage();
  const [form, setForm] = useState<AppSettings>({ ...settings });
  const [savedMessage, setSavedMessage] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const handleSave = () => {
    onSaveSettings(form);
    setSavedMessage(true);
    setTimeout(() => {
      setSavedMessage(false);
      onClose();
    }, 500);
  };

  const clearAllLogs = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      const api = (window as any).electronAPI;
      await api?.clearLocalLogs?.();
      await db.logs.clear();
      await db.sessions.clear();
      window.location.reload();
    } catch (e) {
      setClearing(false);
    }
  };

  const handleReset = () => {
    setForm({ ...DEFAULT_APP_SETTINGS });
  };

  const handleTestSound = () => {
    soundAlerts.playNotificationChime();
  };

  const handleTestUrgentSound = () => {
    soundAlerts.playUrgentAlertChime();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none font-sans">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl w-full max-w-xl shadow-2xl overflow-hidden">
        {/* Modal Başlık */}
        <div className="h-11 border-b border-zinc-800 px-4 flex items-center justify-between bg-zinc-950">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-purple-400" />
            <h2 className="text-xs font-bold text-zinc-100">
              {t('settings_title')}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Gövde (2 Kolonlu) */}
        <div className="p-4 grid grid-cols-2 gap-4 text-xs max-h-[75vh] overflow-y-auto">
          {/* Sol Kolon: Sesli Uyarılar & AFK Alarmı */}
          <div className="space-y-3">
            <span className="font-semibold text-zinc-300 text-[11px] flex items-center gap-1.5 border-b border-zinc-800 pb-1">
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              {t('ps_sound_section_title')}
            </span>

            <div className="space-y-2.5">
              <label className="flex items-center gap-2 text-zinc-200 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={form.soundAlertsEnabled}
                  onChange={(e) => setForm({ ...form, soundAlertsEnabled: e.target.checked })}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-purple-600 cursor-pointer"
                />
                <span className="text-[11px]">{t('ps_enable_sound')}</span>
              </label>

              {form.soundAlertsEnabled && (
                <div className="space-y-2 pl-2 border-l-2 border-purple-500/30">
                  {/* Sadece Alt-Tabdayken Ses Çal */}
                  <label className="flex items-start gap-2 text-emerald-300 cursor-pointer bg-emerald-950/30 border border-emerald-500/20 p-2 rounded-lg">
                    <input
                      type="checkbox"
                      checked={form.onlyAlertWhenAltTabbed}
                      onChange={(e) => setForm({ ...form, onlyAlertWhenAltTabbed: e.target.checked })}
                      className="w-3.5 h-3.5 mt-0.5 rounded border-zinc-700 bg-zinc-950 accent-emerald-500 cursor-pointer"
                    />
                    <span className="text-[10px] leading-tight">
                      <strong>{t('ps_alt_tab_only')}</strong>{' '}
                      {t('ps_alt_tab_desc')}
                    </span>
                  </label>

                  {/* Çift Monitör + Windowed Borderless Koruması */}
                  {form.onlyAlertWhenAltTabbed && (
                    <label className="flex items-start gap-2 text-sky-300 cursor-pointer bg-sky-950/30 border border-sky-500/20 p-2 rounded-lg">
                      <input
                        type="checkbox"
                        checked={form.ignoreSecondMonitorAltTab ?? true}
                        onChange={(e) => setForm({ ...form, ignoreSecondMonitorAltTab: e.target.checked })}
                        className="w-3.5 h-3.5 mt-0.5 rounded border-zinc-700 bg-zinc-950 accent-sky-500 cursor-pointer"
                      />
                      <span className="text-[10px] leading-tight">
                        <strong className="flex items-center gap-1">
                          <Monitor className="w-3 h-3 inline text-sky-400" />
                          双显示器（无边框窗口）模式：
                        </strong>{' '}
                        当 FiveM 在主屏幕上仍然可见、而你切换到第二块屏幕操作时，避免误触发声音提醒。
                      </span>
                    </label>
                  )}

                  {/* Karakter Adı */}
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400">
                      {t('ps_char_name_desc')}
                    </label>
                    <input
                      type="text"
                      placeholder="例如：John Doe"
                      value={form.alertCharacterName}
                      onChange={(e) => setForm({ ...form, alertCharacterName: e.target.value })}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                    />
                  </div>

                  {/* PM ve SMS Uyarıları */}
                  <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.alertOnPM}
                      onChange={(e) => setForm({ ...form, alertOnPM: e.target.checked })}
                      className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                    />
                    <span className="text-[11px]">{t('ps_on_pm')}</span>
                  </label>

                  <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.alertOnSMS}
                      onChange={(e) => setForm({ ...form, alertOnSMS: e.target.checked })}
                      className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                    />
                    <span className="text-[11px]">{t('ps_on_phone')}</span>
                  </label>

                  {/* Özel Anahtar Kelimeler */}
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400">
                      {t('ps_urgent_keywords_desc')}
                    </label>
                    <input
                      type="text"
                      placeholder="Code 3, PANIC, /dep"
                      value={form.alertCustomKeywords}
                      onChange={(e) => setForm({ ...form, alertCustomKeywords: e.target.value })}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                    />
                  </div>

                  {/* Ses Testi Butonları */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleTestSound}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-semibold border border-zinc-700"
                    >
                      <Play className="w-2.5 h-2.5 text-purple-400" />
                      <span>{t('ps_test_notification')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleTestUrgentSound}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-semibold border border-zinc-700"
                    >
                      <Play className="w-2.5 h-2.5 text-amber-400" />
                      <span>{t('ps_test_urgent')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sağ Kolon: Dil & Başlık Çubuğu & Güncelleme */}
          <div className="space-y-3 border-l border-zinc-800 pl-4">
            <span className="font-semibold text-zinc-300 text-[11px] block border-b border-zinc-800 pb-1 pt-2">
              {t('ps_quick_links')}
            </span>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showWebsiteIcon}
                  onChange={(e) => setForm({ ...form, showWebsiteIcon: e.target.checked })}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                />
                <span className="text-[11px]">{t('ps_show_website')}</span>
              </label>

              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showForumsIcon}
                  onChange={(e) => setForm({ ...form, showForumsIcon: e.target.checked })}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                />
                <span className="text-[11px]">{t('ps_show_forum')}</span>
              </label>

              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showUcpIcon}
                  onChange={(e) => setForm({ ...form, showUcpIcon: e.target.checked })}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                />
                <span className="text-[11px]">{t('ps_show_ucp')}</span>
              </label>
            </div>

            {/* Sistem Tepsisi (Tray) & Windows Başlangıç Ayarları */}
            <span className="font-semibold text-zinc-300 text-[11px] flex items-center gap-1.5 border-b border-zinc-800 pb-1 pt-2">
              <Power className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                系统托盘与开机启动
              </span>
            </span>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.startWithWindows)}
                  onChange={(e) => setForm({ ...form, startWithWindows: e.target.checked })}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                />
                <span className="text-[11px]">
                  随 Windows 自动启动
                </span>
              </label>

              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.startMinimizedToTray)}
                  onChange={(e) => setForm({ ...form, startMinimizedToTray: e.target.checked })}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                />
                <span className="text-[11px]">
                  启动时最小化到系统托盘（后台运行）
                </span>
              </label>

              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.closeToTray)}
                  onChange={(e) => setForm({ ...form, closeToTray: e.target.checked })}
                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-purple-600"
                />
                <span className="text-[11px]">
                  关闭（X）时最小化到系统托盘
                </span>
              </label>
            </div>

            <div className="mt-4 rounded-xl border border-red-500/20 bg-red-950/10 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-red-300">
                    <Trash2 className="h-3.5 w-3.5" /> 清理本地聊天日志
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">删除全部会话、聊天记录和本地 session 文件，不会删除程序设置。</p>
                </div>
                <button type="button" onClick={() => setConfirmClear(true)}
                  className="shrink-0 rounded-md border border-red-500/30 px-2.5 py-1.5 text-[10.5px] text-red-300 hover:bg-red-950/40">
                  清理
                </button>
              </div>
            </div>
          </div>
        </div>

        {confirmClear && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => !clearing && setConfirmClear(false)}>
            <div className="w-full max-w-sm rounded-xl border border-zinc-700 bg-zinc-900 p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <AlertTriangle className="h-4 w-4 text-amber-400" /> 确认清理全部聊天日志？
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
                将删除全部会话、聊天记录以及本地 session 文件。此操作不可恢复，建议先导出 JSON 备份。
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" disabled={clearing} onClick={() => setConfirmClear(false)}
                  className="rounded-md px-3 py-1.5 text-[10.5px] text-zinc-400 hover:bg-zinc-800 disabled:opacity-50">取消</button>
                <button type="button" disabled={clearing} onClick={clearAllLogs}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-[10.5px] font-semibold text-white hover:bg-red-500 disabled:opacity-50">
                  {clearing ? '清理中…' : '确认清理'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="h-12 border-t border-zinc-800 px-4 flex items-center justify-between bg-zinc-950">
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 text-xs transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('ps_reset_settings')}</span>
          </button>

          <div className="flex items-center gap-2">
            {savedMessage && (
              <span className="text-emerald-400 text-xs flex items-center gap-1 font-medium">
                <Check className="w-3.5 h-3.5" />
                <span>{t('settings_saved')}</span>
              </span>
            )}

            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t('settings_save')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
