import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MoreVertical,
  Share,
  X,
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
        <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-3.5 space-y-2.5 text-left">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2B5B]">
            <Share size={14} className="shrink-0" />
            <span>Add from Safari</span>
          </div>
          <ol className="space-y-2 text-xs text-slate-600 leading-snug">
            <li className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-md bg-[#0F2B5B] text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
                1
              </span>
              <span>
                Tap <strong className="text-slate-900">Share</strong> in Safari.
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-md bg-[#0F2B5B] text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Choose <strong className="text-slate-900">Add to Home Screen</strong>.
              </span>
            </li>
          </ol>
        </div>
      );
    }

    return (
      <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-3.5 space-y-2.5 text-left">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2B5B]">
          <MoreVertical size={14} className="shrink-0" />
          <span>Install from Browser</span>
        </div>
        <ol className="space-y-2 text-xs text-slate-600 leading-snug">
          <li className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-md bg-[#0F2B5B] text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
              1
            </span>
            <span>
              Tap the menu (<MoreVertical size={12} className="inline text-slate-900" />) at the top corner.
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-md bg-[#0F2B5B] text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
              2
            </span>
            <span>
              Select <strong className="text-slate-900">Install App</strong> or{' '}
              <strong className="text-slate-900">Add to Home Screen</strong>.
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
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-[340px] bg-white border border-slate-200 border-t-[3.5px] border-t-[#0F2B5B] rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.22)] p-6 z-10 my-auto animate-modal-in">
        <button
          type="button"
          onClick={onSkip}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Close"
        >
          <X size={17} />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 p-1.5 shadow-xs overflow-hidden">
            <img
              src={appLogoUrl || '/pwa-192x192.png'}
              alt="Unity Earning"
              className="w-full h-full object-cover rounded-xl"
            />
          </div>

          <h3 className="text-[17px] font-bold text-[#0F2B5B] tracking-tight mt-3.5">
            Install Unity Earning
          </h3>
          <p className="text-[13px] text-slate-600 mt-1.5 leading-relaxed max-w-[260px]">
            Install the app on your phone for a smoother experience.
          </p>
        </div>

        <div className="mt-5 space-y-2.5">
          {!showManualGuide ? (
            <>
              {dismissNotice && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px] font-medium px-3 py-2 rounded-lg text-center">
                  Install cancelled. Tap below to try again.
                </div>
              )}

              <button
                type="button"
                onClick={handleInstallClick}
                disabled={installing}
                className="w-full h-11 px-4 bg-[#0F2B5B] hover:bg-[#173d7c] text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs disabled:opacity-60"
              >
                {installing ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Installing...</span>
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    <span>Install App</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onSkip}
                className="w-full h-10 px-4 bg-transparent hover:bg-slate-100 text-slate-500 hover:text-slate-800 font-medium text-xs rounded-xl transition-colors"
              >
                Not Now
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
                className="w-full h-11 px-4 bg-[#0F2B5B] hover:bg-[#173d7c] text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <CheckCircle2 size={15} />
                <span>Done, Installed</span>
              </button>

              <button
                type="button"
                onClick={onSkip}
                className="w-full h-10 px-4 bg-transparent hover:bg-slate-100 text-slate-500 hover:text-slate-800 font-medium text-xs rounded-xl transition-colors"
              >
                Not Now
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
  iconOnly?: boolean;
}> = ({ isInstalled, onClick, iconOnly = false }) => {
  if (isInstalled) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={
        iconOnly
          ? 'w-[34px] h-[34px] bg-zinc-100 hover:bg-white text-zinc-950 rounded-lg transition-colors flex items-center justify-center shrink-0'
          : 'min-h-[34px] px-2.5 sm:px-3 py-1.5 bg-zinc-100 hover:bg-white text-zinc-950 rounded-lg text-[11.5px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0'
      }
      title="Install App on Phone"
      aria-label="Install App on Phone"
    >
      <Download size={iconOnly ? 15 : 13} className="shrink-0" />
      {!iconOnly && <span>Install</span>}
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
