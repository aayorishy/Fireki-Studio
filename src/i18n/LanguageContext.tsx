import React, { createContext, useContext } from 'react';
import { translations, Language, TranslationKey } from './translations';

interface LanguageContextType {
  language: Language;
  t: (key: TranslationKey | string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/**
 * Fireki Studio 现已固定为简体中文界面。
 * 保留 LanguageContext 以兼容既有组件，后续如需多语言可在此扩展。
 */
export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const language: Language = 'zh';

  const t = (key: TranslationKey | string, fallback?: string): string => {
    const dict = translations.zh as Record<string, string>;
    if (dict[key]) return dict[key];
    return fallback || key;
  };

  return (
    <LanguageContext.Provider value={{ language, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
