import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Radio,
  Send,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  enableBackgroundAccess,
  getBackgroundPermissionEnabled,
  getNotificationPermission,
  LiveAlertBannerItem,
  NotificationPermStatus,
  PushTargetIdentity,
  requestNotificationPermission,
  sendTestWebPush,
  subscribeDeviceToWebPush,
} from '../utils/notifications';

export function PermissionPromptModal({
  isOpen,
  roleLabel,
  isStandalone,
  pushTarget,
  pushSynced = false,
  pushError = null,
  onClose,
  onPermissionsUpdated,
  onPushSyncResult,
}: {
  isOpen: boolean;
  roleLabel: string;
  isStandalone: boolean;
  pushTarget?: PushTargetIdentity | null;
  pushSynced?: boolean;
  pushError?: string | null;
  onClose: () => void;
  onPermissionsUpdated?: () => void;
  onPushSyncResult?: (ok: boolean, error?: string) => void;
}) {
  const [notifStatus, setNotifStatus] = useState<NotificationPermStatus>(() =>
    getNotificationPermission()
  );
  const [bgEnabled, setBgEnabled] = useState<boolean>(() => getBackgroundPermissionEnabled());
  const [busy, setBusy] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [testSuccess, setTestSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNotifStatus(getNotificationPermission());
      setBgEnabled(getBackgroundPermissionEnabled());
      setFeedback(pushError || null);
      setTestSuccess(null);
    }
  }, [isOpen, pushError]);

  if (!isOpen) return null;

  const syncPushIfReady = async (perm: NotificationPermStatus): Promise<boolean> => {
    if (perm !== 'granted' || !pushTarget) return false;
    const res = await subscribeDeviceToWebPush(pushTarget);
    onPushSyncResult?.(res.ok, res.error);
    if (!res.ok && res.error) {
      setFeedback(res.error);
    }
    return res.ok;
  };

  const handleAllowNotifications = async () => {
    setBusy(true);
    setFeedback(null);
    setTestSuccess(null);
    const result = await requestNotificationPermission();
    setNotifStatus(result);

    if (result === 'granted') {
      await syncPushIfReady(result);
    }

    setBusy(false);

    if (result === 'denied') {
      setFeedback(
        'Notification permission is blocked in browser/app settings. Open your phone App Settings > Notifications to enable alerts.'
      );
    } else if (result === 'unsupported') {
      setFeedback(
        'System notifications require installing the app or opening in a supported mobile browser.'
      );
    }
    onPermissionsUpdated?.();
  };

  const handleAllowBackground = async () => {
    setBusy(true);
    setFeedback(null);
    setTestSuccess(null);
    await enableBackgroundAccess();
    setBgEnabled(true);
    if (getNotificationPermission() === 'granted') {
      await syncPushIfReady('granted');
    }
    setBusy(false);
    onPermissionsUpdated?.();
  };

  const handleEnableAll = async () => {
    setBusy(true);
    setFeedback(null);
    setTestSuccess(null);
    await enableBackgroundAccess();
    setBgEnabled(true);

    let currentNotif = getNotificationPermission();
    if (currentNotif === 'default') {
      currentNotif = await requestNotificationPermission();
      setNotifStatus(currentNotif);
    }

    let synced = false;
    if (currentNotif === 'granted') {
      synced = await syncPushIfReady(currentNotif);
    }

    setBusy(false);
    onPermissionsUpdated?.();

    if (currentNotif === 'granted' && (synced || !pushTarget)) {
      onClose();
    } else if (currentNotif === 'denied') {
      setFeedback(
        'Background access enabled, but Notifications are blocked in browser settings. Enable Notifications in App Info to receive screen alerts.'
      );
    } else if (currentNotif === 'unsupported') {
      setFeedback(
        'Background sync enabled. Install this app to your Home Screen to enable system screen notifications.'
      );
    }
  };

  const handleSendTest = async () => {
    setTestingPush(true);
    setFeedback(null);
    setTestSuccess(null);
    const res = await sendTestWebPush(pushTarget);
    setTestingPush(false);
    if (res.ok) {
      onPushSyncResult?.(true);
      onPermissionsUpdated?.();
      setTestSuccess('Test push sent from server. Minimize the app to confirm screen delivery.');
    } else {
      onPushSyncResult?.(false, res.error);
      setFeedback(res.error || 'Could not deliver test push.');
    }
  };

  const bothActive = notifStatus === 'granted' && bgEnabled && (!pushTarget || pushSynced);

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 overflow-y-auto">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-sm bg-[#111216] border border-zinc-800 rounded-2xl p-6 z-10 my-auto space-y-5 animate-modal-in">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/70 transition-colors"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className="text-center space-y-2 pt-1">
          <div className="w-12 h-12 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto">
            <Bell size={22} />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-400">
            Required Permissions
          </p>
          <h3 className="text-lg font-bold text-white">Enable Live Alerts</h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Allow Notification &amp; Background Push for{' '}
            <span className="text-zinc-200 font-medium">{roleLabel}</span> so request updates appear on your phone even when the app is closed.
          </p>
        </div>

        <div className="space-y-2.5">
          {/* Notification Permission Row */}
          <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  notifStatus === 'granted'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    : 'bg-[#111216] border-zinc-800 text-indigo-400'
                }`}
              >
                <Bell size={17} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">Notification Permission</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {notifStatus === 'granted'
                    ? 'Browser permission granted'
                    : notifStatus === 'denied'
                    ? 'Blocked · Enable in browser settings'
                    : notifStatus === 'unsupported'
                    ? 'Install app on phone to activate'
                    : 'Tap Allow to show screen alerts'}
                </p>
              </div>
            </div>

            {notifStatus === 'granted' ? (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold shrink-0 flex items-center gap-1">
                <CheckCircle2 size={12} />
                Allowed
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleAllowNotifications}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition-colors shrink-0 disabled:opacity-50"
              >
                Allow
              </button>
            )}
          </div>

          {/* Background Permission Row */}
          <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  bgEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    : 'bg-[#111216] border-zinc-800 text-cyan-400'
                }`}
              >
                <Activity size={17} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">Background Permission</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {bgEnabled
                    ? 'Enabled · Keeps account & sync active'
                    : 'Keeps session & real-time sync active'}
                </p>
              </div>
            </div>

            {bgEnabled ? (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold shrink-0 flex items-center gap-1">
                <CheckCircle2 size={12} />
                Allowed
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleAllowBackground}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold transition-colors shrink-0 disabled:opacity-50"
              >
                Allow
              </button>
            )}
          </div>

          {/* Closed-App Push Server Registration Row */}
          <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  pushSynced
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    : 'bg-[#111216] border-zinc-800 text-amber-400'
                }`}
              >
                <Radio size={17} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">Closed-App Push Link</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {!pushTarget
                    ? 'Unlock a Leader/Trainer profile first'
                    : pushSynced
                    ? 'Linked to server · Works when app is closed'
                    : 'Not linked to push server yet'}
                </p>
              </div>
            </div>

            {pushSynced ? (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold shrink-0 flex items-center gap-1">
                <CheckCircle2 size={12} />
                Synced
              </span>
            ) : pushTarget && notifStatus === 'granted' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleEnableAll}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-semibold transition-colors shrink-0 disabled:opacity-50"
              >
                Link
              </button>
            ) : null}
          </div>

          {!isStandalone && (
            <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3 flex items-start gap-2.5 text-[11px] text-zinc-400">
              <Smartphone size={15} className="text-amber-400 shrink-0 mt-0.5" />
              <span>
                For reliable background notifications on mobile, install this app on your phone and allow <strong className="text-zinc-200">Notifications</strong> &amp; <strong className="text-zinc-200">Unrestricted Background Usage</strong>.
              </span>
            </div>
          )}
        </div>

        {feedback && (
          <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs px-3 py-2.5 rounded-xl flex items-start gap-2 leading-relaxed">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <span>{feedback}</span>
          </div>
        )}

        {testSuccess && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs px-3 py-2.5 rounded-xl flex items-start gap-2 leading-relaxed">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            <span>{testSuccess}</span>
          </div>
        )}

        <div className="space-y-2">
          {!bothActive ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleEnableAll}
              className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShieldCheck size={16} />
              <span>{busy ? 'Linking...' : 'Allow & Enable Both'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={16} />
              <span>Permissions Active · Continue</span>
            </button>
          )}

          {notifStatus === 'granted' && (
            <button
              type="button"
              disabled={testingPush || busy}
              onClick={handleSendTest}
              className="w-full min-h-[40px] py-2 px-4 bg-[#09090b] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send size={14} />
              <span>{testingPush ? 'Sending Test Push...' : 'Send Test Notification'}</span>
            </button>
          )}

          {!bothActive && (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[40px] py-2 px-4 bg-transparent hover:bg-zinc-800/70 border border-zinc-800 text-zinc-400 hover:text-zinc-200 rounded-xl text-xs font-medium transition-colors"
            >
              Later
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function LiveAlertStack({
  alerts,
  onDismiss,
}: {
  alerts: LiveAlertBannerItem[];
  onDismiss: (id: string) => void;
}) {
  if (alerts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[80] space-y-2 pointer-events-none">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          className={`pointer-events-auto rounded-xl border p-3.5 shadow-xl flex items-start gap-3 animate-modal-in ${
            alert.tone === 'success'
              ? 'bg-[#111216] border-emerald-500/40 text-emerald-300'
              : alert.tone === 'danger'
              ? 'bg-[#111216] border-rose-500/40 text-rose-300'
              : 'bg-[#111216] border-indigo-500/40 text-indigo-300'
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-[#09090b] border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
            <Bell size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">{alert.title}</p>
            <p className="text-[11px] text-zinc-300 mt-0.5 leading-snug">{alert.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(alert.id)}
            className="p-1 text-zinc-500 hover:text-white rounded-md shrink-0"
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
