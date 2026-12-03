import { createContext, useContext, useEffect, useState } from 'react';
import { translateText, translations } from '../utils/i18n.js';

const I18nContext = createContext(null);

export const I18nProvider = ({ children }) => {
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('phidim-language') === 'en' ? 'en' : 'ne';
    } catch {
      return 'ne';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'ne'
      ? 'फिदिम नगरपालिका कृत्रिम गर्भाधान सेवा व्यवस्थापन प्रणाली'
      : 'Phidim Municipality AI Service Management System';
    try {
      localStorage.setItem('phidim-language', lang);
    } catch {
      // Language remains active for the current page when storage is unavailable.
    }
  }, [lang]);

  const t = (key) => {
    return translations[lang]?.[key] || translations.en[key] || key;
  };
  const tText = (value) => translateText(lang, value);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'en' ? 'ne' : 'en'));
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLanguage, t, tText }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => useContext(I18nContext);
