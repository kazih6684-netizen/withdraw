import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MoreVertical,
  Share,
  ShieldCheck,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import { BrowserInstallPlatform, useOnlineStatus } from '../hooks/usePWAInstall';

interface PWAInstallState {
  isInstallable: boolean;
  isInstalled: boolean;
  isStandalone?: boolean;
  isIOS: boolean;
  browserPlatform: BrowserInstallPlatform;
  install: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  markAsInstalled: () => void;
}

export const PWAInstallModal: React.FC<{
  isOpen: boolean;
  onSkip: () => void;
  appLogoUrl?: string;
  pwa: PWAInstallState;
  initialManualGuide?: boolean;
}> = ({ isOpen, onSkip, appLogoUrl, pwa, initialManualGuide = false }) => {
  const [installing, setInstalling] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(initialManualGuide);
  const [dismissNotice, setDismissNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setInstalling(false);
      setShowManualGuide(initialManualGuide);
      setDismissNotice(false);
    }
  }, [isOpen, initialManualGuide]);

  if (!isOpen || pwa.isStandalone) {
    return null;
  }

  const handleInstallClick = async () => {
    if (installing) return;
    setInstalling(true);
    setDismissNotice(false);

    const outcome = await pwa.install();
    setInstalling(false);

    if (outcome === 'accepted') {
      onSkip();
    } else if (outcome === 'dismissed') {
      setDismissNotice(true);
    } else {
      setShowManualGuide(true);
    }
  };

  const renderManualSteps = () => {
    if (pwa.browserPlatform === 'ios') {
      return (
        <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 space-y-3 text-left">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <Share size={14} className="text-indigo-400 shrink-0" />
            <span>iOS Safari Installation Guide</span>
          </div>
          <ol className="space-y-2.5 text-xs text-zinc-400 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-md bg-zinc-800 text-zinc-200 font-mono font-semibold text-[11px] flex items-center justify-center shrink-0">
                1
              </span>
              <span>
                Tap the <strong className="text-zinc-100">Share</strong> icon in the browser toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-md bg-zinc-800 text-zinc-200 font-mono font-semibold text-[11px] flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Scroll down, select <strong className="text-zinc-100">Add to Home Screen</strong>, and tap{' '}
                <strong className="text-zinc-100">Add</strong>.
              </span>
            </li>
          </ol>
        </div>
      );
    }

    return (
      <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 space-y-3 text-left">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
          <MoreVertical size={14} className="text-indigo-400 shrink-0" />
          <span>Browser Installation Guide</span>
        </div>
        <ol className="space-y-2.5 text-xs text-zinc-400 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-md bg-zinc-800 text-zinc-200 font-mono font-semibold text-[11px] flex items-center justify-center shrink-0">
              1
            </span>
            <span>
              Open your browser menu (<MoreVertical size={12} className="inline text-zinc-200" />) in the top corner.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-md bg-zinc-800 text-zinc-200 font-mono font-semibold text-[11px] flex items-center justify-center shrink-0">
              2
            </span>
            <span>
              Select <strong className="text-zinc-100">Install App</strong> or{' '}
              <strong className="text-zinc-100">Add to Home Screen</strong> to install on your device.
            </span>
          </li>
        </ol>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 overflow-y-auto">
      <div
        onClick={onSkip}
        className="fixed inset-0 bg-black/80"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-sm bg-[#111216] border border-zinc-800 rounded-2xl p-6 z-10 my-auto animate-modal-in">
        <button
          type="button"
          onClick={onSkip}
          className="absolute top-4 right-4 p-2 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/70 transition-colors"
          aria-label="Skip installation"
        >
          <X size={18} />
        </button>

        <div className="flex flex-col items-center text-center pt-1">
          <div className="w-16 h-16 rounded-full border border-zinc-700 bg-[#09090b] p-1 overflow-hidden">
            <img
              src={appLogoUrl || '/pwa-192x192.png'}
              alt="Unity Earning"
              className="w-full h-full object-cover rounded-full"
            />
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-400 mt-4">
            Desktop & Mobile App
          </p>
          <h3 className="text-lg font-bold text-white mt-1">
            Install Unity Earning
          </h3>
          <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
            Install the application to your home screen for instant launch, full-screen access, and smoother performance.
          </p>
        </div>

        <div className="mt-5 space-y-3">
          {!showManualGuide ? (
            <>
              <div className="bg-[#09090b] border border-zinc-800 rounded-xl divide-y divide-zinc-800/80 text-left">
                <div className="flex items-center gap-3 px-3.5 py-2.5 text-xs text-zinc-300">
                  <Smartphone size={15} className="text-zinc-400 shrink-0" />
                  <span>Dedicated full-screen application view</span>
                </div>
                <div className="flex items-center gap-3 px-3.5 py-2.5 text-xs text-zinc-300">
                  <Zap size={15} className="text-zinc-400 shrink-0" />
                  <span>One-tap launch from your home screen</span>
                </div>
                <div className="flex items-center gap-3 px-3.5 py-2.5 text-xs text-zinc-300">
                  <ShieldCheck size={15} className="text-zinc-400 shrink-0" />
                  <span>Supported on Chrome, Safari, Edge, and Android</span>
                </div>
              </div>

              {dismissNotice && (
                <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs px-3 py-2 rounded-lg text-center">
                  Installation was dismissed. You can retry below or skip for now.
                </div>
              )}

              <button
                type="button"
                onClick={handleInstallClick}
                disabled={installing}
                className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {installing ? (
                  <>
                    <span className="w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                    <span>Installing...</span>
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    <span>Install Application</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onSkip}
                className="w-full min-h-[44px] py-2.5 px-4 bg-transparent hover:bg-zinc-800/70 text-zinc-400 hover:text-zinc-200 font-medium text-xs rounded-xl border border-zinc-800 transition-colors"
              >
                Skip for Now
              </button>
            </>
          ) : (
            <>
              {renderManualSteps()}

              <button
                type="button"
                onClick={() => {
                  pwa.markAsInstalled();
                  onSkip();
                }}
                className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={16} />
                <span>Mark as Installed</span>
              </button>

              <button
                type="button"
                onClick={onSkip}
                className="w-full min-h-[44px] py-2.5 px-4 bg-transparent hover:bg-zinc-800/70 text-zinc-400 hover:text-zinc-200 font-medium text-xs rounded-xl border border-zinc-800 transition-colors"
              >
                Skip for Now
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<{
  isInstalled: boolean;
  onClick: () => void;
}> = ({ isInstalled, onClick }) => {
  if (isInstalled) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[40px] px-2.5 sm:px-3.5 py-2 bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
      title="Install App on Phone"
    >
      <Download size={14} className="shrink-0" />
      <span>Install</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[60] flex items-center gap-2 rounded-lg bg-[#111216] border border-amber-500/40 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg">
      <span className="h-2 w-2 rounded-full bg-amber-400" />
      <span>Offline Mode — Connection Unavailable</span>
    </div>
  );
};
