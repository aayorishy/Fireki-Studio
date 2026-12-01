import React from 'react';
import { AlertCircle, Check, CheckCircle2, Loader2, ShieldCheck, X } from 'lucide-react';
import kookLogo from '../../assets/kook.png';
import { useAuth } from '../../auth/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';

export const LoginModal: React.FC = () => {
  const { t } = useLanguage();
  const {
    isLoginOpen,
    closeLogin,
    startLogin,
    loginStatus,
    loginError,
  } = useAuth();

  if (!isLoginOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none font-sans">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        {/* 标题栏 */}
        <div className="h-12 border-b border-zinc-800 px-5 flex items-center justify-between bg-zinc-950">
          <div className="flex items-center gap-2">
            <img src={kookLogo} alt="KOOK" className="w-4 h-4 rounded" />
            <h2 className="text-sm font-bold text-zinc-100">{t('auth_login_title')}</h2>
          </div>
          <button
            onClick={closeLogin}
            className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
            title={t('auth_login_cancel')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* 品牌区 */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
              <img src={kookLogo} alt="KOOK" className="w-8 h-8 rounded-lg" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-zinc-100">KOOK</h3>
              <p className="text-[11px] text-zinc-400 leading-snug">{t('auth_login_desc')}</p>
            </div>
          </div>

          {/* 权益 */}
          <div className="space-y-2 rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
            {[t('auth_login_feature_ss'), t('auth_login_feature_identity'), t('auth_login_feature_privacy')].map((item) => (
              <div key={item} className="flex items-center gap-2 text-[11px] text-zinc-300">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* 状态区 */}
          {loginStatus === 'waiting' && (
            <div className="space-y-2 rounded-xl bg-sky-950/30 border border-sky-500/30 p-3">
              <div className="flex items-center gap-2 text-[11px] text-sky-200">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400 shrink-0" />
                <span>{t('auth_login_waiting')}</span>
              </div>
              <button
                type="button"
                onClick={startLogin}
                className="text-[11px] text-sky-300 hover:text-sky-200 underline underline-offset-2"
              >
                {t('auth_login_reopen')}
              </button>
            </div>
          )}

          {loginStatus === 'success' && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-950/40 border border-emerald-500/40 p-3 text-[11px] text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t('auth_login_success')}</span>
            </div>
          )}

          {loginStatus === 'error' && (
            <div className="flex items-start gap-2 rounded-xl bg-red-950/40 border border-red-500/40 p-3 text-[11px] text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{loginError || t('auth_login_error')}</span>
            </div>
          )}

          {/* 主按钮 */}
          {(loginStatus === 'idle' || loginStatus === 'error') && (
            <button
              type="button"
              onClick={startLogin}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-bold shadow-lg shadow-black/20 transition-colors"
            >
              <img src={kookLogo} alt="KOOK" className="w-4 h-4 rounded" />
              <span>{loginStatus === 'error' ? t('auth_login_retry') : t('auth_login_start')}</span>
            </button>
          )}

          {loginStatus === 'waiting' && (
            <p className="text-[10px] text-zinc-500 text-center">{t('auth_login_new_window')}</p>
          )}

        </div>

        {/* 隐私说明 */}
        <div className="px-5 py-3 border-t border-zinc-800 bg-zinc-950 flex items-start gap-2 text-[10px] text-zinc-500 leading-relaxed">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
          <span>{t('auth_login_privacy')}</span>
        </div>
      </div>
    </div>
  );
};
