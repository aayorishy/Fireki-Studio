import React, { useEffect, useRef, useState } from 'react';
import { 
  Minus, 
  Square, 
  X, 
  HardDrive, 
  Settings, 
  Globe, 
  ShieldCheck,
  RefreshCw,
  MessageSquare,
  LogIn,
  LogOut,
  ChevronDown,
  LayoutGrid,
  Users,
  UserRound,
  ExternalLink
} from 'lucide-react';
import type { AppSettings } from '../../types/settings';
import logoText from '../../assets/fireki-logo.png';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../auth/AuthContext';
import { SITE_URL, LS_RP_FORUM_URL, LS_RP_UCP_URL, getApiBase } from '../../config';

interface TitlebarProps {
  fiveMState: 'waiting_for_fivem' | 'waiting_for_chat' | 'capturing';
  fiveMMessage: string;
  activeSessionName?: string;
  settings: AppSettings;
  hasUpdateBadge?: boolean;
  onOpenBackupSettings: () => void;
  onOpenProgramSettings: () => void;
  onOpenCheckUpdates: () => void;
  onOpenAbout: () => void;
  onOpenFeedback: () => void;
  onOpenToolbox: () => void;
  onOpenProfile: () => void;
  onOpenChangelog: () => void;
}

export const Titlebar: React.FC<TitlebarProps> = ({
  fiveMState,
  fiveMMessage,
  settings,
  hasUpdateBadge,
  onOpenBackupSettings,
  onOpenProgramSettings,
  onOpenCheckUpdates,
  onOpenAbout,
  onOpenFeedback,
  onOpenToolbox,
  onOpenProfile,
  onOpenChangelog,
}) => {
  const { t } = useLanguage();
  const { user, token, isAuthenticated, isChecking, openLogin, logout } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [liveIdentify, setLiveIdentify] = useState('');
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!user || user.identify_num || !token) {
      setLiveIdentify(user?.identify_num || '');
      return;
    }
    let active = true;
    fetch(getApiBase() + '/app/auth/profile.php', {
      headers: { Authorization: 'Bearer ' + token },
    })
      .then((response) => response.json())
      .then((data) => {
        if (active && data && data.ok && data.identify_num) {
          setLiveIdentify(String(data.identify_num));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user?.id, user?.identify_num, token]);

  const displayName = user ? user.nickname || user.username || 'KOOK' : '';
  const displayNumber = liveIdentify || user?.identify_num || user?.id || '';
  const userLabel = user ? displayName + '#' + displayNumber : '';
  const avatarText = displayName.trim().charAt(0).toUpperCase() || 'K';

  const isElectron = typeof window !== 'undefined' && (window as any).electronAPI?.isElectron;

  const handleMinimize = () => {
    (window as any).electronAPI?.minimizeWindow?.();
  };

  const handleMaximize = () => {
    (window as any).electronAPI?.maximizeWindow?.();
  };

  const handleClose = () => {
    (window as any).electronAPI?.closeWindow?.();
  };

  const openUrl = (url: string) => {
    const electronAPI = (window as any).electronAPI;
    if (electronAPI?.openExternalUrl) {
      electronAPI.openExternalUrl(url);
    } else {
      window.open(url, '_blank');
    }
  };

  return (
    <div
      style={{ WebkitAppRegion: 'drag' } as any}
      className="h-9 bg-zinc-950 border-b border-zinc-800/80 flex items-center justify-between px-3 select-none z-50 text-xs text-zinc-400 shrink-0 font-sans"
    >
      {/* 左侧：品牌与快捷链接 */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 mr-2">
          <img
            src={logoText}
            alt="Fireki Studio"
            className="h-6 w-auto object-contain shrink-0"
          />
        </div>

        {/* 菜单链接 */}
        <div
          style={{ WebkitAppRegion: 'no-drag' } as any}
          className="flex items-center gap-1"
        >
          <button
            onClick={onOpenToolbox}
            className="px-2 py-0.5 rounded hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors flex items-center gap-1"
            title="工具箱"
          >
            <LayoutGrid className="w-3 h-3 text-purple-300" />
            <span className="hidden md:inline">工具箱</span>
          </button>

          <button
            onClick={onOpenChangelog}
            className="px-2 py-0.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors hidden sm:inline-flex"
            title="更新内容"
          >
            更新内容
          </button>

          <button
            onClick={onOpenAbout}
            className="px-2 py-0.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            {t('about')}
          </button>

          <button
            onClick={onOpenFeedback}
            className="px-2 py-0.5 rounded hover:bg-purple-950/40 border border-purple-500/20 text-purple-300 hover:text-purple-100 transition-colors flex items-center gap-1"
            title={t('feedback')}
          >
            <MessageSquare className="w-3 h-3 text-purple-400" />
            <span className="hidden md:inline">{t('feedback')}</span>
          </button>

          <button
            onClick={onOpenCheckUpdates}
            className={`px-2 py-0.5 rounded transition-colors hidden sm:flex items-center gap-1.5 ${
              hasUpdateBadge
                ? 'bg-purple-950/60 border border-purple-500/40 text-purple-200 hover:bg-purple-900/60'
                : 'hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100'
            }`}
            title={t('check_updates')}
          >
            <RefreshCw className={`w-3 h-3 ${hasUpdateBadge ? 'text-purple-300 animate-spin-slow' : 'text-purple-400'}`} />
            <span className="hidden md:inline">{t('check_updates')}</span>
            {hasUpdateBadge && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-sm animate-pulse"></span>
            )}
          </button>

          <button
            onClick={onOpenBackupSettings}
            className="px-2 py-0.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors flex items-center gap-1"
          >
            <HardDrive className="w-3 h-3 text-purple-400" />
            <span className="hidden md:inline">{t('backup')}</span>
          </button>

          {settings.showWebsiteIcon && (
            <button
              onClick={() => openUrl(SITE_URL)}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-sky-300 transition-colors"
              title="官方网站"
            >
              <Globe className="w-3.5 h-3.5 text-sky-400" />
            </button>
          )}

          {settings.showForumsIcon && (
            <button
              onClick={() => openUrl(LS_RP_FORUM_URL)}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-purple-300 transition-colors"
              title={t('forums')}
            >
              <Users className="w-3.5 h-3.5 text-purple-400" />
            </button>
          )}

          {settings.showUcpIcon && (
            <button
              onClick={() => openUrl(LS_RP_UCP_URL)}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-emerald-300 transition-colors"
              title={t('ucp')}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            </button>
          )}
        </div>
      </div>

      {/* 中部 / 右侧：FiveM 状态与窗口控制 */}
      <div className="flex items-center gap-2.5">
        {/* FiveM 实时状态 */}
        <div className="flex items-center gap-1.5 text-[11px] mr-1">
          {fiveMState === 'capturing' && (
            <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="hidden sm:inline">{t('status_capturing')}</span>
            </div>
          )}

          {fiveMState === 'waiting_for_chat' && (
            <div className="flex items-center gap-1.5 text-amber-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              <span className="hidden sm:inline">{t('status_waiting_chat')}</span>
            </div>
          )}

          {fiveMState === 'waiting_for_fivem' && (
            <div className="flex items-center gap-1.5 text-zinc-500 font-medium">
              <span className="w-2 h-2 rounded-full bg-zinc-600"></span>
              <span className="hidden sm:inline">{t('status_waiting_fivem')}</span>
            </div>
          )}
        </div>

        {/* KOOK 登录状态 */}
        <div
          style={{ WebkitAppRegion: 'no-drag' } as any}
          className="relative"
          ref={userMenuRef}
        >
          {isAuthenticated && user ? (
            <button
              onClick={() => setIsUserMenuOpen((prev) => !prev)}
              className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-[10px] font-semibold text-zinc-200 transition-colors"
              title={userLabel}
            >
              <span className="relative w-[18px] h-[18px] rounded-full overflow-hidden bg-sky-600 shrink-0">
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
                  {avatarText}
                </span>
                {user.avatar && (
                  <img
                    src={user.avatar}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                )}
              </span>
              <span className="hidden md:inline max-w-[180px] truncate">{userLabel}</span>
              <ChevronDown className="w-2.5 h-2.5 text-zinc-500" />
            </button>
          ) : (
            <button
              onClick={openLogin}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-200 text-[10px] font-semibold transition-colors"
              title={t('auth_login_start')}
            >
              <LogIn className="w-3 h-3" />
              <span>{t('auth_login_button')}</span>
            </button>
          )}

          {isUserMenuOpen && isAuthenticated && user && (
            <div className="absolute right-0 top-full mt-2 w-64 overflow-hidden bg-zinc-900 border border-zinc-700/80 rounded-xl shadow-2xl z-[100]">
              <div className="flex items-center gap-2.5 px-3 py-3 border-b border-zinc-800 bg-zinc-950/50">
                <span className="relative w-9 h-9 rounded-full overflow-hidden bg-sky-600 shrink-0 border border-zinc-700">
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
                    {avatarText}
                  </span>
                  {user.avatar && (
                    <img
                      src={user.avatar}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-zinc-100 truncate">{userLabel}</p>
                  <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
                    @{user.username || user.nickname || 'kook'}
                  </p>
                </div>
              </div>

              <div className="p-1.5">
                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[11px] text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                >
                  <UserRound className="w-3.5 h-3.5 text-sky-400" />
                  <span>个人中心</span>
                  <ExternalLink className="w-3 h-3 ml-auto text-zinc-600" />
                </button>

                <div className="my-1 border-t border-zinc-800" />

                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[11px] text-red-300 hover:bg-red-950/40 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('auth_logout')}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 程序设置 */}
        <div style={{ WebkitAppRegion: 'no-drag' } as any}>
          <button
            onClick={onOpenProgramSettings}
            className="p-1.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
            title={t('settings')}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 窗口控制（Electron） */}
        {isElectron && (
          <div
            style={{ WebkitAppRegion: 'no-drag' } as any}
            className="flex items-center h-full -mr-3"
          >
            <button
              onClick={handleMinimize}
              className="h-9 px-3.5 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors flex items-center justify-center"
              title="最小化"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleMaximize}
              className="h-9 px-3.5 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors flex items-center justify-center"
              title="最大化"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleClose}
              className="h-9 px-3.5 hover:bg-red-600 text-zinc-400 hover:text-white transition-colors flex items-center justify-center"
              title="关闭"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
