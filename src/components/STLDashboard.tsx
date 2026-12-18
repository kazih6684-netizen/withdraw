import React from 'react';
import { ClipboardList, LogOut } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallModal';
import { LeadsView } from './LeadsView';

export function STLDashboard({
  onLogout,
  appLogoUrl,
  isPWAInstalled,
  onOpenPWAInstall,
}: {
  onLogout: () => void;
  appLogoUrl?: string;
  isPWAInstalled: boolean;
  onOpenPWAInstall: () => void;
}) {
  return (
    <div className="flex-1 flex flex-col gap-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#111216] border border-zinc-800 text-emerald-400 flex items-center justify-center overflow-hidden shrink-0">
            {appLogoUrl ? (
              <img src={appLogoUrl} alt="Unity Earning" className="w-full h-full object-cover rounded-full" />
            ) : (
              <ClipboardList size={18} />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white truncate">STL Portal</h2>
            <p className="text-[11px] text-zinc-500 hidden sm:block">
              Daily lead directory and meeting archive
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton isInstalled={isPWAInstalled} onClick={onOpenPWAInstall} />
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors text-zinc-300 hover:text-white flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
            title="Sign Out"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Anonymous Daily Leads Feed */}
      <div className="flex-1">
        <LeadsView mode="stl" />
      </div>
    </div>
  );
}
