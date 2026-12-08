import React from 'react';

export function FormalVerificationOverlay({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div
      className="absolute inset-0 z-30 bg-[#0b0d11]/98 flex flex-col items-center justify-center p-6 text-center animate-modal-in"
      role="status"
      aria-live="polite"
    >
      {/* Precision Emerald SVG Verification Ring + Vector Check */}
      <div className="relative w-16 h-16 flex items-center justify-center mb-4">
        <svg
          className="w-16 h-16 -rotate-90"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="26"
            stroke="#1f232b"
            strokeWidth="2.5"
          />
          <circle
            cx="32"
            cy="32"
            r="26"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="animate-formal-circle"
          />
        </svg>

        <div className="absolute inset-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
          <svg
            className="w-6 h-6 text-emerald-400"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5.5 12.5L10 17L18.5 8"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-formal-check"
            />
          </svg>
        </div>
      </div>

      {/* Formal Title & Status */}
      <div className="space-y-1 max-w-[240px]">
        <h3 className="text-[15px] font-semibold text-white tracking-tight">
          {title}
        </h3>
        <p className="text-xs text-zinc-400 leading-relaxed truncate">
          {subtitle}
        </p>
      </div>

      {/* Smooth Precision Progress Track */}
      <div className="w-40 h-[3px] bg-zinc-800/90 rounded-full overflow-hidden mt-4">
        <div className="w-full h-full bg-emerald-500 rounded-full animate-formal-progress" />
      </div>
    </div>
  );
}

export function FormalSplashLoader() {
  return (
    <div
      className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center px-6 select-none"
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
            stroke="#1f232b"
            strokeWidth="2.5"
          />
          <path
            d="M24 4 A20 20 0 0 1 44 24"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-zinc-300">
        Unity Earning
      </p>
      <p className="text-xs text-zinc-500 mt-1">Initializing secure session...</p>
    </div>
  );
}
