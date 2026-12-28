import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  db,
  deleteDoc,
  doc,
  limit,
  logFirestoreError,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  serverTimestamp,
} from '../lib/firebase';
import { PortalNotification } from '../types';
import { getTimestampMs } from '../utils/helpers';

const PRIORITY_STYLES: Record<
  PortalNotification['priority'],
  { label: string; badge: string; accent: string }
> = {
  normal: {
    label: 'Notice',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    accent: 'border-l-sky-400',
  },
  important: {
    label: 'Important',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    accent: 'border-l-amber-400',
  },
  urgent: {
    label: 'Urgent',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    accent: 'border-l-rose-400',
  },
};

function formatNotificationTime(createdAt: any): string {
  const ms = getTimestampMs(createdAt);
  if (!ms) return 'Just now';
  try {
    return new Date(ms).toLocaleString('en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recently';
  }
}

export function NotificationsModal({
  isOpen,
  notifications,
  onClose,
}: {
  isOpen: boolean;
  notifications: PortalNotification[];
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/80" aria-hidden="true" />
      <div className="relative w-full max-w-md bg-[#0E1015] border border-white/[0.1] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.75)] z-10 overflow-hidden flex flex-col max-h-[82vh] animate-modal-in">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-zinc-800/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
              <Bell size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white leading-tight truncate">
                Notifications
              </h3>
              <p className="text-[11px] text-zinc-500 tabular-nums">
                {notifications.length}{' '}
                {notifications.length === 1 ? 'announcement' : 'announcements'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#161922] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
            aria-label="Close notifications"
          >
            <X size={16} />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 custom-scrollbar">
          {notifications.length > 0 ? (
            notifications.map((item) => {
              const style = PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.normal;
              return (
                <article
                  key={item.id}
                  className={`bg-[#141720] border border-zinc-800/90 border-l-[3px] ${style.accent} rounded-xl p-3.5 space-y-1.5`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white leading-snug break-words">
                      {item.title}
                    </h4>
                    <span
                      className={`text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border shrink-0 ${style.badge}`}
                    >
                      {style.label}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words">
                    {item.message}
                  </p>
                  <p className="text-[10.5px] text-zinc-500 flex items-center gap-1 pt-0.5 font-mono tabular-nums">
                    <Clock size={11} className="shrink-0" />
                    <span>{formatNotificationTime(item.createdAt)}</span>
                  </p>
                </article>
              );
            })
          ) : (
            <div className="py-12 text-center space-y-2">
              <Bell size={28} className="mx-auto text-zinc-700" />
              <p className="text-xs font-medium text-zinc-400">No notifications yet</p>
              <p className="text-[11px] text-zinc-600">
                Updates from Admin will appear here.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-zinc-800/90 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[38px] bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl text-xs font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminNotificationsView() {
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<PortalNotification['priority']>('normal');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...d.data() } as PortalNotification))
        );
      },
      (err) => logFirestoreError(err, OperationType.LIST, 'notifications')
    );
    return () => unsubscribe();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim().slice(0, 100);
    const cleanMessage = message.trim().slice(0, 600);
    if (!cleanTitle || !cleanMessage) {
      setFeedback({ type: 'error', text: 'Please enter both title and message.' });
      return;
    }

    setSending(true);
    setFeedback(null);
    try {
      await addDoc(collection(db, 'notifications'), {
        title: cleanTitle,
        message: cleanMessage,
        priority,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setMessage('');
      setPriority('normal');
      setFeedback({ type: 'success', text: 'Notification sent to Team Leaders and Trainers.' });
    } catch (err: any) {
      logFirestoreError(err, OperationType.CREATE, 'notifications');
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to send notification. Please try again.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (err: any) {
      logFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to delete notification.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compose Card */}
      <form
        onSubmit={handleSend}
        className="bg-[#111216] border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center gap-2.5 pb-2.5 border-b border-zinc-800/80">
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-400 flex items-center justify-center shrink-0">
            <Bell size={16} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white leading-tight">Send Notification</h3>
            <p className="text-[11px] text-zinc-400">
              Shown inside the bell icon on the Team Leader &amp; Trainer login screen
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Title
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Today's meeting time updated"
              className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-sky-500 rounded-xl px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PortalNotification['priority'])}
              className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-sky-500 rounded-xl px-3 text-sm text-white focus:outline-none transition-colors"
            >
              <option value="normal">Notice</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Message
          </label>
          <textarea
            required
            rows={3}
            maxLength={600}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write the announcement message for Team Leaders and Trainers..."
            className="w-full bg-[#09090b] border border-zinc-800 focus:border-sky-500 rounded-xl p-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors resize-none"
          />
          <div className="flex justify-end text-[10.5px] text-zinc-500 font-mono tabular-nums">
            {message.length} / 600
          </div>
        </div>

        {feedback && (
          <div
            className={`text-xs font-medium px-3 py-2 rounded-xl border flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 size={14} className="shrink-0" />
            ) : (
              <AlertTriangle size={14} className="shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending || !title.trim() || !message.trim()}
            className="min-h-[42px] px-5 bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-2"
          >
            <Send size={14} />
            <span>{sending ? 'Sending...' : 'Send Notification'}</span>
          </button>
        </div>
      </form>

      {/* Sent Notifications List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Sent Notifications ({notifications.length})
          </h4>
        </div>

        {notifications.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notifications.map((item) => {
              const style = PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.normal;
              return (
                <div
                  key={item.id}
                  className={`bg-[#111216] border border-zinc-800 border-l-[3px] ${style.accent} rounded-xl p-4 flex flex-col justify-between gap-2.5`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="text-sm font-semibold text-white leading-snug break-words">
                        {item.title}
                      </h5>
                      <span
                        className={`text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border shrink-0 ${style.badge}`}
                      >
                        {style.label}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words">
                      {item.message}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                    <span className="text-[11px] text-zinc-500 font-mono tabular-nums flex items-center gap-1">
                      <Clock size={11} />
                      {formatNotificationTime(item.createdAt)}
                    </span>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => void handleDelete(item.id)}
                      className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors disabled:opacity-40"
                      title="Delete notification"
                      aria-label="Delete notification"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12 bg-[#111216] border border-zinc-800 rounded-xl text-zinc-500 space-y-1.5">
            <Bell size={28} className="mx-auto opacity-30" />
            <p className="text-xs font-medium text-zinc-300">No notifications sent yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
