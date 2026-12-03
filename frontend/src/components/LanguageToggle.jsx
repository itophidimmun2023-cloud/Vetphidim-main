import { Globe } from 'lucide-react';
import { useI18n } from '../context/I18nContext.jsx';

export default function LanguageToggle({ className = '' }) {
  const { lang, toggleLanguage, tText } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap ${className}`}
      title={tText('Switch Language (English / Nepali)')}
      aria-label={tText('Switch Language (English / Nepali)')}
    >
      <Globe className="w-3.5 h-3.5 text-slate-500" />
      <span>{lang === 'en' ? 'EN' : 'नेपाली'}</span>
    </button>
  );
}
