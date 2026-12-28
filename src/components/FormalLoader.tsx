import React from 'react';

export function FormalVerificationOverlay({
  title,
  subtitle,
  variant = 'dark',
}: {
  title: string;
  subtitle: string;
  variant?: 'light' | 'dark' | 'grey';
}) {
  const isLight = variant === 'light';

  return (
    <div
      className={`absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center animate-modal-in ${
        isLight
          ? 'bg-white/[0.97] backdrop-blur-[2px]'
          : 'bg-[#050507]/[0.97] backdrop-blur-[2px]'
      }`}
      role="status"
      aria-live="polite"
    >
      {/* Animated Success Emblem: Ripple + Drawn Ring + Pop Checkmark */}
      <div className="relative w-20 h-20 flex items-center justify-center mb-5">
        <span
          className={`absolute inset-1 rounded-full border-2 animate-formal-ripple ${
            isLight ? 'border-emerald-500/45' : 'border-emerald-400/50'
          }`}
          aria-hidden="true"
        />

        <svg
          className="w-20 h-20 -rotate-90"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="26"
            stroke={isLight ? '#E2E8F0' : '#181a20'}
            strokeWidth="2.5"
          />
          <circle
            cx="32"
            cy="32"
            r="26"
            stroke={isLight ? '#059669' : '#10B981'}
            strokeWidth="2.8"
            strokeLinecap="round"
            className="animate-formal-circle"
          />
        </svg>

        <div
          className={`absolute inset-3 rounded-full flex items-center justify-center animate-formal-pop ${
            isLight
              ? 'bg-emerald-600 shadow-[0_8px_22px_rgba(5,150,105,0.32)]'
              : 'bg-emerald-500 shadow-[0_8px_26px_rgba(16,185,129,0.35)]'
          }`}
        >
          <svg
            className="w-7 h-7 text-white"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5.5 12.5L10 17L18.5 8"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-formal-check"
            />
          </svg>
        </div>
      </div>

      {/* Crisp Title & Subtitle */}
      <div className="space-y-1 max-w-[260px]">
        <h3
          className={`text-[17px] font-bold tracking-tight ${
            isLight ? 'text-[#0F2B5B]' : 'text-white'
          }`}
        >
          {title}
        </h3>
        <p
          className={`text-xs font-medium leading-relaxed truncate ${
            isLight ? 'text-slate-500' : 'text-zinc-400'
          }`}
        >
          {subtitle}
        </p>
      </div>

      {/* Precision Progress Track */}
      <div
        className={`w-44 h-[3px] rounded-full overflow-hidden mt-5 ${
          isLight ? 'bg-slate-200' : 'bg-zinc-900'
        }`}
      >
        <div
          className={`w-full h-full rounded-full animate-formal-progress ${
            isLight ? 'bg-emerald-600' : 'bg-emerald-500'
          }`}
        />
      </div>
    </div>
  );
}

export function FormalSplashLoader() {
  return (
    <div
      className="min-h-screen bg-[#020203] flex flex-col items-center justify-center px-6 select-none"
      role="status"
      aria-live="polite"
    >
      <div className="w-12 h-12 relative flex items-center justify-center mb-4">
        <svg
          className="w-12 h-12 animate-formal-spin"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r="20"
            stroke="#1f222a"
            strokeWidth="2.5"
          />
          <path
            d="M24 4 A20 20 0 0 1 44 24"
            stroke="#e4e4e7"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-zinc-200">
        Unity Earning
      </p>
      <p className="text-xs text-zinc-500 mt-1">Initializing secure session...</p>
    </div>
  );
}
