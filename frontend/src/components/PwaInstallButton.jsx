import { Check, Download, Share } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../context/I18nContext.jsx';

const isIosDevice = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isStandaloneApp = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export default function PwaInstallButton() {
  const { tText } = useI18n();
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(isStandaloneApp);
  const [showInstructions, setShowInstructions] = useState(false);
  const [installError, setInstallError] = useState('');

  useEffect(() => {
    const handleInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (installPrompt) {
      try {
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        if (choice.outcome === 'accepted') setInstalled(true);
      } catch (error) {
        console.error('Unable to open the app installation prompt.', error);
        setInstallError('The install prompt failed. Use your browser menu to install this app.');
        setShowInstructions(true);
      }
      setInstallPrompt(null);
      return;
    }
    setInstallError('');
    setShowInstructions(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        disabled={installed}
        title={tText(installed ? 'App installed' : 'Install App')}
        aria-label={tText(installed ? 'App installed' : 'Install App')}
        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 sm:px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:text-green-800"
      >
        {installed ? <Check className="h-4 w-4 text-green-700" /> : <Download className="h-4 w-4" />}
        <span className="hidden sm:inline">{tText(installed ? 'App installed' : 'Install App')}</span>
      </button>

      {showInstructions && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowInstructions(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start gap-3">
              <Share className="mt-0.5 h-5 w-5 shrink-0 text-green-700" />
              <div>
                <h2 id="pwa-install-title" className="text-base font-semibold text-slate-900">
                  {tText('Install this app on your phone')}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {isIosDevice()
                    ? tText('On iPhone or iPad, tap Share in Safari, then choose Add to Home Screen.')
                    : tText('If the install prompt did not open, use your browser menu and choose Install app or Add to Home screen.')}
                </p>
                {installError && (
                  <p className="mt-2 text-xs text-red-700">{tText(installError)}</p>
                )}
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {tText('An internet connection is required the first time. Offline service records sync after you reconnect and sign in.')}
                </p>
                <button
                  type="button"
                  onClick={() => setShowInstructions(false)}
                  className="mt-5 w-full rounded-md bg-green-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-green-800"
                >
                  {tText('Close')}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
