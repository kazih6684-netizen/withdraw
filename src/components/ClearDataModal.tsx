import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface ClearActionOption {
  id: string;
  label: string;
  description?: string;
  count?: number;
  tone?: 'secondary' | 'danger';
  onConfirm: () => void;
}

export function ClearDataModal({
  isOpen,
  title,
  description,
  loading = false,
  onClose,
  primaryAction,
  secondaryAction,
}: {
  isOpen: boolean;
  title: string;
  description: string;
  loading?: boolean;
  onClose: () => void;
  primaryAction: ClearActionOption;
  secondaryAction?: ClearActionOption;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-data-modal-title"
    >
      <div
        onClick={() => !loading && onClose()}
        className="fixed inset-0 bg-black/80"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md bg-[#111216] border border-zinc-800 rounded-2xl p-6 space-y-5 animate-modal-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle size={19} />
            </div>
            <div>
              <h3 id="clear-data-modal-title" className="text-base font-bold text-white">
                {title}
              </h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{description}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors shrink-0 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          >
            <X size={17} />
          </button>
        </div>

        <div className="space-y-2.5">
          {secondaryAction && (
            <button
              type="button"
              disabled={loading || secondaryAction.count === 0}
              onClick={secondaryAction.onConfirm}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-left transition-colors flex items-center justify-between gap-3 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold">{secondaryAction.label}</p>
                {secondaryAction.description && (
                  <p className="text-[11px] text-amber-200/75 mt-0.5">
                    {secondaryAction.description}
                  </p>
                )}
              </div>
              {typeof secondaryAction.count === 'number' && (
                <span className="font-mono tabular-nums text-xs font-semibold text-amber-300 shrink-0">
                  {secondaryAction.count}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={loading || primaryAction.count === 0}
            onClick={primaryAction.onConfirm}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-left transition-colors flex items-center justify-between gap-3 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {loading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
              ) : (
                <Trash2 size={15} className="shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold">
                  {loading ? 'Clearing records...' : primaryAction.label}
                </p>
                {primaryAction.description && (
                  <p className="text-[11px] text-rose-100/80 mt-0.5">
                    {primaryAction.description}
                  </p>
                )}
              </div>
            </div>
            {typeof primaryAction.count === 'number' && (
              <span className="font-mono tabular-nums text-xs font-semibold text-white shrink-0">
                {primaryAction.count}
              </span>
            )}
          </button>
        </div>

        <div className="flex justify-end pt-1 border-t border-zinc-800/80">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
