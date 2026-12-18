import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  HardDriveDownload,
  Link2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  db,
  doc,
  setDoc,
} from '../lib/firebase';
import { AppDownloadItem } from '../types';

const MAX_DOWNLOAD_ITEMS = 20;

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Converts standard Google Drive file share links to direct download URLs
 * while leaving folder URLs and direct HTTPS links intact.
 */
export function convertToDirectDownloadUrl(rawUrl: string): string {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return '#';

  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('drive.google.com')) {
      if (parsed.pathname.includes('/drive/folders/')) {
        return safe;
      }
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const idParam = parsed.searchParams.get('id');
      const fileId = fileMatch?.[1] || idParam;
      if (fileId) {
        return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
      }
    }
  } catch {
    return safe;
  }

  return safe;
}

export function AppDownloadsModal({
  items,
  onClose,
}: {
  items: AppDownloadItem[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] bg-[#09090b] flex flex-col overflow-y-auto custom-scrollbar animate-modal-in">
      {/* Full-Screen Top Header */}
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-10 h-10 rounded-xl bg-[#111216] border border-zinc-800 text-emerald-400 flex items-center justify-center shrink-0 hidden sm:flex">
              <Download size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white truncate">Downloads</h3>
              <p className="text-xs text-zinc-400 truncate">
                Available apps &amp; files for your phone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] bg-[#111216] hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors border border-zinc-800 flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        {/* Download Items */}
        {items.length > 0 ? (
          <div className="space-y-3">
            {items.map((item) => {
              const downloadUrl = convertToDirectDownloadUrl(item.url);
              const isSafe = downloadUrl !== '#';

              return (
                <div
                  key={item.id}
                  className="bg-[#111216] border border-zinc-800 rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#09090b] border border-zinc-800 text-indigo-400 flex items-center justify-center shrink-0">
                      <HardDriveDownload size={18} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-white truncate">
                        {item.title}
                      </h4>
                      <p className="text-xs text-zinc-500 truncate">
                        Ready to download &amp; install
                      </p>
                    </div>
                  </div>

                  {isSafe ? (
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0"
                    >
                      <Download size={14} />
                      <span>Install</span>
                    </a>
                  ) : (
                    <span className="text-[11px] text-rose-400 font-medium shrink-0">
                      Invalid Link
                    </span>
                  )}
                </div>
              );
            })}

            <p className="text-xs text-zinc-500 leading-relaxed pt-1">
              Tap <span className="text-zinc-300 font-medium">Install</span> to start downloading the file. Once downloaded, open it on your phone to complete installation.
            </p>
          </div>
        ) : (
          <div className="bg-[#111216] border border-zinc-800 rounded-2xl text-center py-14 px-6 text-zinc-500 space-y-2">
            <Download size={32} className="mx-auto opacity-30" />
            <p className="text-sm font-medium text-zinc-300">No Downloads Available</p>
            <p className="text-xs text-zinc-500">
              Uploaded app or file links from Admin will appear here.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[46px] py-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors"
        >
          Back
        </button>
      </main>
    </div>
  );
}

export function AdminDownloadsCard({
  items,
  redDotEnabled,
}: {
  items: AppDownloadItem[];
  redDotEnabled: boolean;
}) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingDot, setTogglingDot] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleToggleRedDot = async () => {
    if (togglingDot) return;
    setTogglingDot(true);
    setStatus(null);
    const nextValue = !redDotEnabled;
    try {
      await setDoc(
        doc(db, 'settings', 'config'),
        { downloadRedDot: nextValue },
        { merge: true }
      );
      setStatus({
        type: 'success',
        text: nextValue
          ? 'Red dot indicator turned ON for all member download icons.'
          : 'Red dot indicator turned OFF.',
      });
    } catch (err) {
      console.error('Failed to toggle download red dot:', err);
      setStatus({
        type: 'error',
        text: 'Could not update red dot setting. Please try again.',
      });
    } finally {
      setTogglingDot(false);
    }
  };

  const handleUploadLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim().slice(0, 80);
    const safeUrl = sanitizeExternalUrl(url);

    if (!cleanTitle) {
      setStatus({ type: 'error', text: 'Please enter a name for the file or app.' });
      return;
    }
    if (!safeUrl || safeUrl.length > 500) {
      setStatus({
        type: 'error',
        text: 'Please enter a valid Google Drive or HTTPS download link.',
      });
      return;
    }
    if (items.length >= MAX_DOWNLOAD_ITEMS) {
      setStatus({
        type: 'error',
        text: `Maximum ${MAX_DOWNLOAD_ITEMS} download links reached. Remove an old link first.`,
      });
      return;
    }

    setSaving(true);
    setStatus(null);
    try {
      const newItem: AppDownloadItem = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        title: cleanTitle,
        url: safeUrl,
        createdAt: Date.now(),
      };
      const nextItems = [newItem, ...items];
      await setDoc(
        doc(db, 'settings', 'config'),
        {
          appDownloads: nextItems,
          downloadRedDot: true,
        },
        { merge: true }
      );
      setTitle('');
      setUrl('');
      setStatus({
        type: 'success',
        text: `"${cleanTitle}" uploaded. Red dot notification is ON.`,
      });
    } catch (err) {
      console.error('Failed to upload download link:', err);
      setStatus({
        type: 'error',
        text: 'Failed to save link. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setStatus(null);
    try {
      const nextItems = items.filter((item) => item.id !== id);
      const updatePayload: { appDownloads: AppDownloadItem[]; downloadRedDot?: boolean } = {
        appDownloads: nextItems,
      };
      if (nextItems.length === 0) {
        updatePayload.downloadRedDot = false;
      }
      await setDoc(doc(db, 'settings', 'config'), updatePayload, { merge: true });
      setStatus({
        type: 'success',
        text:
          nextItems.length === 0
            ? 'Link removed and red dot turned OFF.'
            : 'Download link removed.',
      });
    } catch (err) {
      console.error('Failed to remove download link:', err);
      setStatus({
        type: 'error',
        text: 'Failed to remove link. Please try again.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-5 lg:col-span-2">
      {/* Header + Red Dot Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
        <div className="flex items-start gap-3">
          <div className="relative w-10 h-10 rounded-xl bg-[#09090b] border border-zinc-800 text-emerald-400 flex items-center justify-center shrink-0">
            <Download size={19} />
            {redDotEnabled && (
              <span
                className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 ring-2 ring-[#111216]"
                aria-hidden="true"
              />
            )}
          </div>
          <div>
            <h3 className="font-bold text-base text-white">App Download Links (Google Drive)</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Publish Google Drive links that appear under the download icon in every member&apos;s Select Action menu.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleRedDot}
          disabled={togglingDot}
          className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 ${
            redDotEnabled
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/20'
              : 'bg-[#09090b] border-zinc-800 text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              redDotEnabled ? 'bg-rose-500' : 'bg-zinc-600'
            }`}
            aria-hidden="true"
          />
          <span>Red Dot: {redDotEnabled ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Upload Form */}
      <form onSubmit={handleUploadLink} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-4 space-y-1">
          <label htmlFor="download-title" className="text-[11px] font-medium text-zinc-400 block">
            Display Name
          </label>
          <input
            id="download-title"
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setStatus(null);
            }}
            placeholder="e.g. Unity Earning App"
            className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-emerald-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
          />
        </div>

        <div className="sm:col-span-5 space-y-1">
          <label htmlFor="download-url" className="text-[11px] font-medium text-zinc-400 block">
            Google Drive Link
          </label>
          <div className="relative">
            <Link2
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              id="download-url"
              type="url"
              maxLength={500}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setStatus(null);
              }}
              placeholder="https://drive.google.com/file/d/..."
              className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-emerald-500 rounded-xl py-2.5 pl-9 pr-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
            />
          </div>
        </div>

        <div className="sm:col-span-3 flex items-end">
          <button
            type="submit"
            disabled={saving || !title.trim() || !url.trim()}
            className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-formal-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <Upload size={14} />
                <span>Upload</span>
              </>
            )}
          </button>
        </div>
      </form>

      {status && (
        <div
          className={`text-xs font-medium p-2.5 rounded-lg border flex items-center gap-2 ${
            status.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 size={15} className="shrink-0" />
          ) : (
            <AlertTriangle size={15} className="shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Published Links List */}
      {items.length > 0 ? (
        <div className="bg-[#09090b] border border-zinc-800 rounded-xl divide-y divide-zinc-800/80 overflow-hidden">
          {items.map((item) => {
            const downloadUrl = convertToDirectDownloadUrl(item.url);
            return (
              <div
                key={item.id}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                  <p className="text-[11px] text-zinc-500 truncate font-mono mt-0.5">
                    {item.url}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {downloadUrl !== '#' && (
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-emerald-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      title="Open download link"
                    >
                      <ExternalLink size={13} />
                      <span className="hidden sm:inline">Test</span>
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDeleteItem(item.id)}
                    className="min-h-[36px] min-w-[36px] p-2 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 transition-colors flex items-center justify-center disabled:opacity-50"
                    title="Delete link"
                    aria-label="Delete download link"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-zinc-500 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3">
          No download links uploaded yet. Upload a Google Drive link above to make it available under the Download icon.
        </p>
      )}
    </div>
  );
}
