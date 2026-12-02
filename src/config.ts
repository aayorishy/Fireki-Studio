/**
 * Fireki Studio 站点配置
 */
export const APP_VERSION = '1.1.0';

export const SITE_URL = 'https://studio.ayko.cn';
export const LS_RP_FORUM_URL = 'https://forum.ls-rp.cn';
export const LS_RP_UCP_URL = 'https://ucp.ls-rp.cn';
export const LS_RP_GITHUB_URL = 'https://github.com/aayorishy/LS-RP-Log-Studio';
export const LS_RP_GITHUB_ISSUES_URL = `${LS_RP_GITHUB_URL}/issues/new`;

/** PHP 登录后台默认地址（部署 PHP 后按实际目录修改） */
export const LS_RP_API_BASE_DEFAULT = 'https://studio.ayko.cn';

const API_BASE_STORAGE_KEY = 'lsrp_api_base';

export const normalizeApiBase = (base: string): string => base.trim().replace(/\/+$/, '');

export const getApiBase = (): string => {
  try {
    const saved = localStorage.getItem(API_BASE_STORAGE_KEY);
    if (saved && /^https?:\/\//i.test(saved)) return normalizeApiBase(saved);
  } catch (e) {}
  return LS_RP_API_BASE_DEFAULT;
};

export const setApiBase = (base: string): void => {
  try {
    localStorage.setItem(API_BASE_STORAGE_KEY, normalizeApiBase(base));
  } catch (e) {}
};
