import React, { useEffect, useState } from 'react';
import { Clock, ShieldCheck, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { getTimestampMs } from '../utils/helpers';

export const StatusBadge: React.FC<{ status: string; onLight?: boolean }> = ({
  status,
  onLight = false,
}) => {
  const key = (status || 'pending').toLowerCase();

  const darkMap: Record<string, { text: string; bg: string; label: string }> = {
    pending: {
      text: 'text-amber-300',
      bg: 'bg-amber-500/10 border-amber-500/25',
      label: 'Pending',
    },
    accepted: {
      text: 'text-emerald-300',
      bg: 'bg-emerald-500/10 border-emerald-500/25',
      label: 'Accepted',
    },
    confirmed: {
      text: 'text-blue-300',
      bg: 'bg-blue-500/10 border-blue-500/25',
      label: 'Confirmed',
    },
    approved: {
      text: 'text-emerald-300',
      bg: 'bg-emerald-500/10 border-emerald-500/25',
      label: 'Approved',
    },
    rejected: {
      text: 'text-rose-300',
      bg: 'bg-rose-500/10 border-rose-500/25',
      label: 'Rejected',
    },
    expired: {
      text: 'text-zinc-400',
      bg: 'bg-zinc-800 border-zinc-700',
      label: 'Expired',
    },
  };

  const lightMap: Record<string, { text: string; bg: string; label: string }> = {
    pending: {
      text: 'text-amber-800',
      bg: 'bg-amber-50 border-amber-300',
      label: 'Pending',
    },
    accepted: {
      text: 'text-emerald-800',
      bg: 'bg-emerald-50 border-emerald-300',
      label: 'Accepted',
    },
    confirmed: {
      text: 'text-blue-800',
      bg: 'bg-blue-50 border-blue-300',
      label: 'Confirmed',
    },
    approved: {
      text: 'text-emerald-800',
      bg: 'bg-emerald-50 border-emerald-300',
      label: 'Approved',
    },
    rejected: {
      text: 'text-rose-800',
      bg: 'bg-rose-50 border-rose-300',
      label: 'Rejected',
    },
    expired: {
      text: 'text-slate-600',
      bg: 'bg-slate-100 border-slate-300',
      label: 'Expired',
    },
  };

  const config = (onLight ? lightMap : darkMap)[key] || {
    text: onLight ? 'text-slate-700' : 'text-zinc-300',
    bg: onLight ? 'bg-slate-100 border-slate-300' : 'bg-zinc-800 border-zinc-700',
    label: status || 'Unknown',
  };

  const Icon =
    key === 'confirmed' || key === 'accepted' || key === 'approved'
      ? CheckCircle2
      : key === 'rejected'
      ? XCircle
      : key === 'expired'
      ? AlertCircle
      : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${config.bg} ${config.text} shrink-0`}
    >
      <Icon size={11} className="shrink-0" />
      <span>{config.label}</span>
    </span>
  );
};

export const CountdownTimer: React.FC<{
  createdAt: any;
  expiresAt?: any;
  onExpire?: () => void;
  variant?: 'badge' | 'box' | 'compact' | 'admin';
  className?: string;
  enable20MinRule?: boolean;
  onLight?: boolean;
}> = ({
  createdAt,
  expiresAt,
  onExpire,
  variant = 'badge',
  className = '',
  enable20MinRule = true,
  onLight = false,
}) => {
  const [now, setNow] = useState<number>(Date.now());

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const createdMs = getTimestampMs(createdAt);
  const target = expiresAt ? getTimestampMs(expiresAt) : createdMs + 6 * 3600 * 1000;
  const timeLeft = Math.max(0, target - now);
  const elapsed = Math.max(0, now - createdMs);

  const TWENTY_MIN_MS = 20 * 60 * 1000;
  const isBefore20Min = enable20MinRule && elapsed < TWENTY_MIN_MS;
  const isExpired = timeLeft <= 0;

  useEffect(() => {
    if (isExpired && onExpire) {
      onExpire();
    }
  }, [isExpired, onExpire]);

  const hours = Math.floor(timeLeft / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
  const formattedTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const lockRemaining = Math.max(0, TWENTY_MIN_MS - elapsed);
  const lockM = Math.floor(lockRemaining / 60000);
  const lockS = Math.floor((lockRemaining % 60000) / 1000);
  const formattedLockWait = `${String(lockM).padStart(2, '0')}:${String(lockS).padStart(2, '0')}`;

  if (variant === 'admin') {
    if (isExpired) {
      return (
        <span
          className={`inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-md border bg-zinc-900 text-zinc-400 border-zinc-800 ${className}`}
        >
          Expired
        </span>
      );
    }

    if (isBefore20Min) {
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 border border-rose-500/25 ${className}`}
        >
          <Clock size={11} className="text-rose-400 shrink-0" />
          <span>{formattedTime}</span>
          <span className="text-[10px] text-rose-400/90 font-sans">({formattedLockWait} lock)</span>
        </span>
      );
    }

    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 ${className}`}
      >
        <Clock size={11} className="text-emerald-400 shrink-0" />
        <span>{formattedTime}</span>
        <span className="text-[10px] text-emerald-400/90 font-sans">Active</span>
      </span>
    );
  }

  if (variant === 'box') {
    if (isExpired) {
      return (
        <div
          className={`w-full bg-[#09090b] border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between ${className}`}
        >
          <div className="flex items-center gap-2.5">
            <Clock size={18} className="text-zinc-500 shrink-0" />
            <div className="text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Pre-Booking Expired
              </p>
              <p className="text-xs text-zinc-500">6-hour payment window elapsed</p>
            </div>
          </div>
          <div className="font-mono tabular-nums text-sm font-bold px-2.5 py-1 rounded-lg border bg-zinc-900 text-zinc-500 border-zinc-800">
            00:00:00
          </div>
        </div>
      );
    }

    if (isBefore20Min) {
      return (
        <div
          className={`w-full bg-rose-500/10 border border-rose-500/30 rounded-xl p-3.5 flex items-center justify-between ${className}`}
        >
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <Clock size={18} className="text-rose-400 shrink-0" />
            <div className="text-left min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                20-Minute Lock Active
              </p>
              <p className="text-xs text-zinc-300 truncate">
                Wait <span className="font-mono tabular-nums font-semibold text-rose-300">{formattedLockWait}</span> before submitting payment
              </p>
            </div>
          </div>
          <div className="font-mono tabular-nums text-sm font-bold px-2.5 py-1 rounded-lg border bg-[#09090b] text-rose-300 border-rose-500/30 shrink-0">
            {formattedTime}
          </div>
        </div>
      );
    }

    return (
      <div
        className={`w-full bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3.5 flex items-center justify-between ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0 pr-2">
          <Clock size={18} className="text-emerald-400 shrink-0" />
          <div className="text-left min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              Payment Window Open
            </p>
            <p className="text-xs text-zinc-300 truncate">Complete payment before timer expires</p>
          </div>
        </div>
        <div className="font-mono tabular-nums text-sm font-bold px-2.5 py-1 rounded-lg border bg-[#09090b] text-emerald-300 border-emerald-500/30 shrink-0">
          {formattedTime}
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    if (isExpired) {
      return (
        <span
          className={`inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
            onLight
              ? 'bg-slate-100 text-slate-500 border-slate-300'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800'
          } ${className}`}
        >
          Expired
        </span>
      );
    }
    if (isBefore20Min) {
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
            onLight
              ? 'bg-rose-50 text-rose-700 border-rose-300'
              : 'bg-rose-500/10 text-rose-300 border-rose-500/25'
          } ${className}`}
        >
          <Clock size={11} className="shrink-0" />
          <span>{formattedTime} · Lock ({formattedLockWait})</span>
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
          onLight
            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
            : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
        } ${className}`}
      >
        <Clock size={11} className="shrink-0" />
        <span>{formattedTime} · Open</span>
      </span>
    );
  }

  if (isExpired) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-semibold px-2.5 py-1 rounded-lg border bg-zinc-900 text-zinc-400 border-zinc-800 ${className}`}
      >
        Expired
      </span>
    );
  }

  if (isBefore20Min) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-semibold px-2.5 py-1 rounded-lg border bg-rose-500/10 text-rose-300 border-rose-500/30 ${className}`}
      >
        <Clock size={12} />
        <span>{formattedTime} (20m Lock)</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-semibold px-2.5 py-1 rounded-lg border bg-emerald-500/10 text-emerald-300 border-emerald-500/30 ${className}`}
    >
      <Clock size={12} />
      <span>{formattedTime} (Open)</span>
    </span>
  );
};

export function BarcodeSVG({ value, dark = true }: { value: string; dark?: boolean }) {
  const bars = [
    3, 1, 2, 1, 4, 1, 2, 3, 1, 2, 4, 1, 1, 3, 2, 1, 3, 1, 2, 4, 1, 2, 3, 1, 2, 1, 4, 2, 1, 3, 1, 2,
    3, 1, 4, 1, 2, 3, 1, 2,
  ];
  return (
    <div className="flex flex-col items-center">
      <div
        className={`flex items-center gap-[2px] h-6 px-2 ${
          dark ? 'bg-slate-100 rounded' : 'bg-white/5 rounded'
        } py-0.5`}
      >
        {bars.map((w, i) => (
          <div
            key={i}
            className={`h-full ${i % 2 === 0 ? (dark ? 'bg-slate-900' : 'bg-white/80') : 'bg-transparent'}`}
            style={{ width: `${w}px` }}
          />
        ))}
      </div>
      <span
        className={`text-[8px] font-mono tracking-widest ${dark ? 'text-slate-600' : 'text-zinc-400'} mt-0.5`}
      >
        {value}
      </span>
    </div>
  );
}

export function QRCodeSVG({
  color = '#0f172a',
  bgColor = '#ffffff',
  size = 64,
}: {
  color?: string;
  bgColor?: string;
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <rect width="64" height="64" rx="8" fill={bgColor} stroke={color} strokeOpacity="0.25" strokeWidth="1.2" />
      <rect x="7" y="7" width="16" height="16" rx="2" stroke={color} strokeWidth="2" fill="none" />
      <rect x="11" y="11" width="8" height="8" rx="1" fill={color} />
      <rect x="41" y="7" width="16" height="16" rx="2" stroke={color} strokeWidth="2" fill="none" />
      <rect x="45" y="11" width="8" height="8" rx="1" fill={color} />
      <rect x="7" y="41" width="16" height="16" rx="2" stroke={color} strokeWidth="2" fill="none" />
      <rect x="11" y="45" width="8" height="8" rx="1" fill={color} />
      <rect x="27" y="9" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="33" y="9" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="27" y="15" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="33" y="18" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="9" y="27" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="15" y="31" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="21" y="27" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="27" y="27" width="4" height="4" rx="1" fill={color} />
      <rect x="35" y="27" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="43" y="27" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="51" y="27" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="27" y="35" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="33" y="35" width="4" height="4" rx="1" fill={color} />
      <rect x="41" y="35" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="49" y="35" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="27" y="43" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="33" y="47" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="41" y="43" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="47" y="47" width="3" height="3" fill={color} fillOpacity="0.85" />
      <rect x="43" y="51" width="4" height="4" rx="1" fill={color} />
      <rect x="51" y="43" width="3" height="3" fill={color} fillOpacity="0.85" />
    </svg>
  );
}

export function OfficialSealSVG({ color = '#0284c7' }: { color?: string }) {
  return (
    <svg width="56" height="56" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0 opacity-95">
      <circle cx="40" cy="40" r="37" stroke={color} strokeWidth="1.8" strokeDasharray="3 2" />
      <circle cx="40" cy="40" r="32" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
      <circle cx="40" cy="40" r="23" stroke="#059669" strokeWidth="1.2" />
      <polygon points="40,27 43,35 51,35 44,40 47,48 40,43 33,48 36,40 29,35 37,35" fill="#059669" fillOpacity="0.85" />
    </svg>
  );
}

export function OfficialVerifiedSealSVG({ onWhite = true }: { onWhite?: boolean }) {
  return (
    <div className="relative w-12 h-12 rounded-full bg-emerald-600 p-[1.5px] flex items-center justify-center shrink-0">
      <div
        className={`w-full h-full rounded-full ${
          onWhite ? 'bg-white border border-emerald-500/30' : 'bg-[#09090b] border border-emerald-400/30'
        } flex flex-col items-center justify-center p-1`}
      >
        <ShieldCheck size={18} className="text-emerald-600" />
        <span
          className={`text-[6.5px] tracking-widest uppercase font-black ${
            onWhite ? 'text-slate-800' : 'text-emerald-300'
          } leading-none mt-0.5`}
        >
          VERIFIED
        </span>
      </div>
    </div>
  );
}
