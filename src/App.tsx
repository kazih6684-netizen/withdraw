import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  auth,
  collection,
  db,
  doc,
  getDoc,
  handleFirestoreError,
  onAuthStateChanged,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  setDoc,
  signOut,
} from './lib/firebase';
import { limit } from 'firebase/firestore';
import { AppDownloadItem, RequestData, TeamMember, UserProfile } from './types';
import { LandingPage } from './components/LandingPage';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { STLDashboard } from './components/STLDashboard';
import { OfflineIndicator, PWAInstallModal } from './components/PWAInstallModal';
import { FormalSplashLoader } from './components/FormalLoader';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  clearPermissionPromptDismissed,
  dispatchSystemNotification,
  getBackgroundPermissionEnabled,
  getNotificationPermission,
  hasDismissedPermissionPrompt,
  LiveAlertBannerItem,
  markPermissionPromptDismissed,
  PushTargetIdentity,
  subscribeDeviceToWebPush,
  unsubscribeDeviceFromWebPush,
} from './utils/notifications';
import { LiveAlertStack, PermissionPromptModal } from './components/PermissionPromptModal';
import { formatBDT, getMySubmittedRequestIds, getTimestampMs } from './utils/helpers';

const SESSION_KEYS = {
  ADMIN: 'unity_admin_session',
  STL: 'unity_stl_session',
  USER: 'unity_user_session',
  MEMBER_ID: 'unity_active_member_id',
  MEMBER_NAME: 'unity_active_member_name',
  ADMIN_NOTIFIED_IDS: 'unity_admin_notified_reqs',
  ADMIN_LAST_SEEN_MS: 'unity_admin_last_seen_ms',
} as const;

function getInitialView(): 'landing' | 'user' | 'stl' | 'admin' {
  try {
    if (localStorage.getItem(SESSION_KEYS.ADMIN) === 'true') return 'admin';
    if (localStorage.getItem(SESSION_KEYS.STL) === 'true') return 'stl';
    if (localStorage.getItem(SESSION_KEYS.USER) === 'true') return 'user';
  } catch {
    // ignore storage errors
  }
  return 'landing';
}

function getInitialMemberSession(): { id: string; name: string } | null {
  try {
    const id = localStorage.getItem(SESSION_KEYS.MEMBER_ID);
    const name = localStorage.getItem(SESSION_KEYS.MEMBER_NAME) || '';
    if (id) return { id, name };
  } catch {
    // ignore
  }
  return null;
}

function formatRequestTypeLabel(type?: string): string {
  if (type === 'seat_booking') return 'Seat Booking';
  if (type === 'sure_shot') return 'Sure Shot';
  return 'Withdraw Request';
}

export default function App() {
  const [view, setView] = useState<'landing' | 'user' | 'stl' | 'admin'>(() => getInitialView());
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [notifications, setNotifications] = useState<RequestData[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isAdminSession, setIsAdminSession] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SESSION_KEYS.ADMIN) === 'true';
    } catch {
      return false;
    }
  });
  const [activeMemberSession, setActiveMemberSession] = useState<{
    id: string;
    name: string;
  } | null>(() => getInitialMemberSession());
  const [autoUnlockMemberId, setAutoUnlockMemberId] = useState<string | null>(null);
  const [userPinConfig, setUserPinConfig] = useState<string>('1234');
  const [stlPinConfig, setStlPinConfig] = useState<string>('5678');
  const [appLogoUrl, setAppLogoUrl] = useState<string>('');
  const [appDownloads, setAppDownloads] = useState<AppDownloadItem[]>([]);
  const [downloadRedDot, setDownloadRedDot] = useState<boolean>(false);
  const [leadSubmissionEnabled, setLeadSubmissionEnabled] = useState<boolean>(true);
  const pwa = usePWAInstall();
  const [showInstallPopup, setShowInstallPopup] = useState(false);
  const [manualInstallOnly, setManualInstallOnly] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState<boolean>(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [liveAlerts, setLiveAlerts] = useState<LiveAlertBannerItem[]>([]);

  const adminInitialLoadDoneRef = useRef(false);
  const memberInitialLoadDoneRef = useRef<string | null>(null);

  const alertsReady =
    getNotificationPermission() === 'granted' &&
    getBackgroundPermissionEnabled() &&
    pushSubscribed;

  const refreshAlertsReady = useCallback(() => {
    setPushError((prev) => (getNotificationPermission() === 'granted' ? prev : null));
  }, []);

  const pushLiveAlert = useCallback(
    (title: string, message: string, tone: 'info' | 'success' | 'danger' = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setLiveAlerts((prev) => [{ id, title, message, tone, createdAt: Date.now() }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setLiveAlerts((prev) => prev.filter((item) => item.id !== id));
      }, 6500);
    },
    []
  );

  const maybePromptPermissions = useCallback(
    (currentView: 'landing' | 'user' | 'stl' | 'admin', installOpen: boolean) => {
      if (currentView === 'landing' || currentView === 'stl' || installOpen) return;
      const ready =
        getNotificationPermission() === 'granted' &&
        getBackgroundPermissionEnabled() &&
        pushSubscribed;
      if (!ready && !hasDismissedPermissionPrompt()) {
        setShowPermissionModal(true);
      }
    },
    [pushSubscribed]
  );

  useEffect(() => {
    if (pwa.isStandalone) {
      setShowInstallPopup(false);
    }
  }, [pwa.isStandalone]);

  useEffect(() => {
    const unsubscribeConfig = onSnapshot(
      doc(db, 'settings', 'config'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.userPin) setUserPinConfig(data.userPin);
          if (data.stlPin) setStlPinConfig(data.stlPin);
          if (data.logoUrl !== undefined) setAppLogoUrl(data.logoUrl);
          if (Array.isArray(data.appDownloads)) {
            setAppDownloads(data.appDownloads);
          } else {
            setAppDownloads([]);
          }
          if (data.downloadRedDot !== undefined) {
            setDownloadRedDot(Boolean(data.downloadRedDot));
          }
          if (data.leadSubmissionEnabled !== undefined) {
            setLeadSubmissionEnabled(Boolean(data.leadSubmissionEnabled));
          }
        } else {
          setDoc(
            doc(db, 'settings', 'config'),
            {
              userPin: '1234',
              stlPin: '5678',
              logoUrl: '',
              appDownloads: [],
              downloadRedDot: false,
              leadSubmissionEnabled: true,
            },
            { merge: true }
          ).catch(console.error);
        }
      },
      (err) => {
        console.error('Failed to fetch settings', err);
      }
    );

    const savedAdmin = localStorage.getItem(SESSION_KEYS.ADMIN) === 'true';
    const savedSTL = localStorage.getItem(SESSION_KEYS.STL) === 'true';
    const savedUser = localStorage.getItem(SESSION_KEYS.USER) === 'true';

    let restoredView: 'landing' | 'user' | 'stl' | 'admin' = 'landing';
    if (savedAdmin) {
      setIsAdminSession(true);
      restoredView = 'admin';
      setView('admin');
    } else if (savedSTL) {
      restoredView = 'stl';
      setView('stl');
    } else if (savedUser) {
      restoredView = 'user';
      setView('user');
    }

    if (restoredView !== 'landing') {
      const shouldShowInstall = !pwa.isInstalled && !pwa.isStandalone;
      if (shouldShowInstall) {
        setManualInstallOnly(false);
        setShowInstallPopup(true);
      } else {
        maybePromptPermissions(restoredView, false);
      }
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const profile = userDoc.data() as UserProfile;
            setCurrentUser(profile);
            if (profile.role === 'admin') {
              setIsAdminSession(true);
              localStorage.setItem(SESSION_KEYS.ADMIN, 'true');
              setView('admin');
            } else if (localStorage.getItem(SESSION_KEYS.ADMIN) !== 'true') {
              localStorage.setItem(SESSION_KEYS.USER, 'true');
              setView('user');
            }
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        }
      }
      setAuthLoading(false);
    });

    return () => {
      unsubscribe();
      unsubscribeConfig();
    };
  }, []);

  // Admin Incoming Request Real-Time Notifications & Queue
  useEffect(() => {
    if (!isAdminSession) {
      adminInitialLoadDoneRef.current = false;
      return;
    }

    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const reqs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setNotifications(reqs);

        let notifiedIds: string[] = [];
        try {
          notifiedIds = JSON.parse(localStorage.getItem(SESSION_KEYS.ADMIN_NOTIFIED_IDS) || '[]');
        } catch {
          notifiedIds = [];
        }
        const notifiedSet = new Set(notifiedIds);

        const lastSeenRaw = localStorage.getItem(SESSION_KEYS.ADMIN_LAST_SEEN_MS);
        const lastSeenMs = lastSeenRaw ? Number(lastSeenRaw) : 0;

        if (!adminInitialLoadDoneRef.current) {
          adminInitialLoadDoneRef.current = true;
          const newPending = lastSeenMs
            ? reqs.filter(
                (req) =>
                  req.status === 'pending' &&
                  !notifiedSet.has(req.id) &&
                  getTimestampMs(req.createdAt) > lastSeenMs - 5000
              )
            : [];

          // Mark all existing pending IDs as seen so old items don't replay on first login
          reqs.forEach((req) => notifiedSet.add(req.id));
          try {
            localStorage.setItem(
              SESSION_KEYS.ADMIN_NOTIFIED_IDS,
              JSON.stringify(Array.from(notifiedSet).slice(-200))
            );
            localStorage.setItem(SESSION_KEYS.ADMIN_LAST_SEEN_MS, String(Date.now()));
          } catch {
            // ignore
          }

          if (newPending.length > 0) {
            const latest = newPending[0];
            const typeLabel = formatRequestTypeLabel(latest.type);
            const title =
              newPending.length === 1
                ? `New ${typeLabel}`
                : `${newPending.length} New Requests`;
            const body =
              newPending.length === 1
                ? `${latest.senderName || latest.recipientName} · ${formatBDT(latest.amount || 0)} (${latest.recipientName})`
                : `Latest from ${latest.senderName || latest.recipientName} (${typeLabel})`;
            pushLiveAlert(title, body, 'info');
            dispatchSystemNotification({
              title,
              body,
              tag: `admin-req-${latest.id}`,
              icon: appLogoUrl,
              tone: 'info',
            });
          }
          return;
        }

        // Live incremental additions
        let changed = false;
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const req = { id: change.doc.id, ...change.doc.data() } as RequestData;
            if (req.status === 'pending' && !notifiedSet.has(req.id)) {
              notifiedSet.add(req.id);
              changed = true;
              const typeLabel = formatRequestTypeLabel(req.type);
              const title = `New ${typeLabel}`;
              const body = `${req.senderName || req.recipientName} · ${formatBDT(req.amount || 0)} (ID: ${req.recipientName})`;
              pushLiveAlert(title, body, 'info');
              dispatchSystemNotification({
                title,
                body,
                tag: `admin-req-${req.id}`,
                icon: appLogoUrl,
                tone: 'info',
              });
            }
          }
        });

        try {
          localStorage.setItem(SESSION_KEYS.ADMIN_LAST_SEEN_MS, String(Date.now()));
          if (changed) {
            localStorage.setItem(
              SESSION_KEYS.ADMIN_NOTIFIED_IDS,
              JSON.stringify(Array.from(notifiedSet).slice(-200))
            );
          }
        } catch {
          // ignore
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'requests')
    );

    return () => unsubscribe();
  }, [isAdminSession, appLogoUrl, pushLiveAlert]);

  // Member Sender Request Accept / Reject Notifications (only when logged in as that member)
  useEffect(() => {
    if (view !== 'user' || !activeMemberSession?.id || isAdminSession) {
      memberInitialLoadDoneRef.current = null;
      return;
    }

    const memberId = activeMemberSession.id;
    const memberNameLower = activeMemberSession.name.trim().toLowerCase();
    const storageKey = `unity_member_req_statuses_${memberId}`;

    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const myLocalIds = getMySubmittedRequestIds();
        let savedStatuses: Record<string, string> = {};
        try {
          savedStatuses = JSON.parse(localStorage.getItem(storageKey) || '{}');
        } catch {
          savedStatuses = {};
        }

        const isMyMemberRequest = (req: RequestData): boolean => {
          if (req.submittedByUid) {
            return req.submittedByUid === memberId;
          }
          return (
            myLocalIds.includes(req.id) &&
            Boolean(req.recipientName && req.recipientName.trim().toLowerCase() === memberNameLower)
          );
        };

        const reqs = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() } as RequestData))
          .filter(isMyMemberRequest);

        const isFirstRunForMember = memberInitialLoadDoneRef.current !== memberId;
        memberInitialLoadDoneRef.current = memberId;

        const notifyStatusChange = (req: RequestData) => {
          const isPositive = req.status === 'accepted' || req.status === 'confirmed';
          const isNegative = req.status === 'rejected';
          if (!isPositive && !isNegative) return;

          const typeLabel = formatRequestTypeLabel(req.type);
          const statusWord =
            req.status === 'confirmed'
              ? 'Confirmed'
              : req.status === 'accepted'
              ? 'Accepted'
              : 'Rejected';
          const title = `${typeLabel} ${statusWord}`;
          const candidateText = req.senderName || req.recipientName;
          const amountText = req.amount ? ` (${formatBDT(req.amount)})` : '';
          const body = `Your ${typeLabel} for ${candidateText}${amountText} was ${statusWord.toLowerCase()} by Admin.`;

          pushLiveAlert(title, body, isPositive ? 'success' : 'danger');
          dispatchSystemNotification({
            title,
            body,
            tag: `member-req-${req.id}-${req.status}`,
            icon: appLogoUrl,
            tone: isPositive ? 'success' : 'danger',
          });
        };

        if (isFirstRunForMember) {
          reqs.forEach((req) => {
            const prevStatus = savedStatuses[req.id];
            if (
              prevStatus === 'pending' &&
              (req.status === 'accepted' || req.status === 'confirmed' || req.status === 'rejected')
            ) {
              notifyStatusChange(req);
            }
            savedStatuses[req.id] = req.status;
          });
        } else {
          snapshot.docChanges().forEach((change) => {
            const req = { id: change.doc.id, ...change.doc.data() } as RequestData;
            if (!isMyMemberRequest(req)) return;
            const prevStatus = savedStatuses[req.id];
            if (
              change.type === 'modified' &&
              prevStatus !== req.status &&
              (req.status === 'accepted' || req.status === 'confirmed' || req.status === 'rejected')
            ) {
              notifyStatusChange(req);
            }
            savedStatuses[req.id] = req.status;
          });
        }

        // Trim status cache to keep localStorage compact
        const trimmedEntries = Object.entries(savedStatuses).slice(-120);
        try {
          localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(trimmedEntries)));
        } catch {
          // ignore
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'requests')
    );

    return () => unsubscribe();
  }, [view, activeMemberSession?.id, activeMemberSession?.name, isAdminSession, appLogoUrl, pushLiveAlert]);

  const currentPushTarget: PushTargetIdentity | null = isAdminSession
    ? { role: 'admin' }
    : view === 'user' && activeMemberSession?.id
    ? {
        role: 'member',
        memberId: activeMemberSession.id,
        memberName: activeMemberSession.name,
      }
    : null;

  useEffect(() => {
    if (!currentPushTarget) {
      setPushSubscribed(false);
      setPushError(null);
      return;
    }

    if (getNotificationPermission() !== 'granted') {
      setPushSubscribed(false);
      return;
    }

    let cancelled = false;
    let retryTimer: number | undefined;

    const attemptSync = async (attempt = 0) => {
      if (cancelled) return;
      const res = await subscribeDeviceToWebPush(currentPushTarget);
      if (cancelled) return;
      setPushSubscribed(res.ok);
      setPushError(res.ok ? null : res.error || null);

      if (!res.ok && attempt < 2) {
        retryTimer = window.setTimeout(() => {
          void attemptSync(attempt + 1);
        }, attempt === 0 ? 2500 : 7000);
      } else if (!res.ok && !hasDismissedPermissionPrompt() && !showInstallPopup) {
        setShowPermissionModal(true);
      }
    };

    void attemptSync(0);

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible') {
        void attemptSync(2);
      }
    };

    window.addEventListener('focus', handleVisibilityOrOnline);
    window.addEventListener('online', handleVisibilityOrOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);

    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('focus', handleVisibilityOrOnline);
      window.removeEventListener('online', handleVisibilityOrOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
    };
  }, [
    currentPushTarget?.role,
    currentPushTarget?.memberId,
    currentPushTarget?.memberName,
    showInstallPopup,
  ]);

  const handleActiveMemberChange = useCallback((member: TeamMember | null) => {
    if (member) {
      setActiveMemberSession({ id: member.id, name: member.name });
      try {
        localStorage.setItem(SESSION_KEYS.MEMBER_ID, member.id);
        localStorage.setItem(SESSION_KEYS.MEMBER_NAME, member.name);
      } catch {
        // ignore
      }
    } else {
      setActiveMemberSession(null);
      void unsubscribeDeviceFromWebPush();
      try {
        localStorage.removeItem(SESSION_KEYS.MEMBER_ID);
        localStorage.removeItem(SESSION_KEYS.MEMBER_NAME);
      } catch {
        // ignore
      }
    }
  }, []);

  const handleAdminAuthSuccess = () => {
    setAutoUnlockMemberId(null);
    setIsAdminSession(true);
    try {
      localStorage.setItem(SESSION_KEYS.ADMIN, 'true');
      localStorage.removeItem(SESSION_KEYS.STL);
      localStorage.removeItem(SESSION_KEYS.USER);
      if (!localStorage.getItem(SESSION_KEYS.ADMIN_LAST_SEEN_MS)) {
        localStorage.setItem(SESSION_KEYS.ADMIN_LAST_SEEN_MS, String(Date.now()));
      }
    } catch {
      // ignore
    }
    setView('admin');
    const willOpenInstall = !pwa.isInstalled && !pwa.isStandalone;
    if (willOpenInstall) {
      setManualInstallOnly(false);
      setShowInstallPopup(true);
    } else {
      maybePromptPermissions('admin', false);
    }
  };

  const handleSTLAuthSuccess = () => {
    setAutoUnlockMemberId(null);
    setIsAdminSession(false);
    try {
      localStorage.removeItem(SESSION_KEYS.ADMIN);
      localStorage.removeItem(SESSION_KEYS.USER);
      localStorage.setItem(SESSION_KEYS.STL, 'true');
    } catch {
      // ignore
    }
    setView('stl');
    if (!pwa.isInstalled && !pwa.isStandalone) {
      setManualInstallOnly(false);
      setShowInstallPopup(true);
    }
  };

  const handleEnterAsGuest = (memberId?: string) => {
    setAutoUnlockMemberId(memberId || null);
    if (memberId) {
      try {
        localStorage.setItem(SESSION_KEYS.MEMBER_ID, memberId);
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem(SESSION_KEYS.USER, 'true');
      localStorage.removeItem(SESSION_KEYS.STL);
    } catch {
      // ignore
    }
    setView('user');
    const willOpenInstall = !pwa.isInstalled && !pwa.isStandalone;
    if (willOpenInstall) {
      setManualInstallOnly(false);
      setShowInstallPopup(true);
    } else {
      maybePromptPermissions('user', false);
    }
  };

  const handleHeaderInstallClick = async () => {
    const outcome = await pwa.install();
    if (outcome === 'unavailable') {
      setManualInstallOnly(true);
      setShowInstallPopup(true);
    } else if (outcome === 'accepted') {
      setShowInstallPopup(false);
      maybePromptPermissions(view, false);
    }
  };

  const handleLogout = async () => {
    await unsubscribeDeviceFromWebPush();
    await signOut(auth);
    setIsAdminSession(false);
    setActiveMemberSession(null);
    setAutoUnlockMemberId(null);
    setShowInstallPopup(false);
    setShowPermissionModal(false);
    clearPermissionPromptDismissed();
    try {
      localStorage.removeItem(SESSION_KEYS.ADMIN);
      localStorage.removeItem(SESSION_KEYS.STL);
      localStorage.removeItem(SESSION_KEYS.USER);
      localStorage.removeItem(SESSION_KEYS.MEMBER_ID);
      localStorage.removeItem(SESSION_KEYS.MEMBER_NAME);
    } catch {
      // ignore
    }
    setView('landing');
  };

  if (authLoading) {
    return <FormalSplashLoader />;
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30 font-sans overflow-x-hidden">
      <div
        className={`mx-auto w-full flex flex-col ${
          view === 'landing'
            ? 'max-w-md min-h-[100dvh] justify-center items-center py-3 px-4'
            : 'max-w-5xl min-h-screen pt-4 sm:pt-6 px-4 sm:px-6 lg:px-8 pb-20 justify-start items-stretch'
        }`}
      >
        {view === 'landing' && (
          <LandingPage
            onEnter={handleEnterAsGuest}
            onSTLLogin={handleSTLAuthSuccess}
            onAdminLogin={handleAdminAuthSuccess}
            userPinConfig={userPinConfig}
            stlPinConfig={stlPinConfig}
            appLogoUrl={appLogoUrl}
          />
        )}
        {view === 'stl' && (
          <STLDashboard
            onLogout={handleLogout}
            appLogoUrl={appLogoUrl}
            isPWAInstalled={pwa.isStandalone}
            onOpenPWAInstall={handleHeaderInstallClick}
          />
        )}
        {view === 'user' && (
          <UserDashboard
            user={currentUser}
            onLogout={handleLogout}
            onAdminClick={() => setView('admin')}
            isAdminSession={isAdminSession}
            appLogoUrl={appLogoUrl}
            isPWAInstalled={pwa.isStandalone}
            onOpenPWAInstall={handleHeaderInstallClick}
            autoUnlockMemberId={autoUnlockMemberId}
            onClearAutoUnlock={() => setAutoUnlockMemberId(null)}
            appDownloads={appDownloads}
            downloadRedDot={downloadRedDot}
            leadSubmissionEnabled={leadSubmissionEnabled}
            persistedMemberId={activeMemberSession?.id || null}
            onActiveMemberChange={handleActiveMemberChange}
            alertsReady={alertsReady}
            onOpenPermissions={() => {
              clearPermissionPromptDismissed();
              setShowPermissionModal(true);
            }}
          />
        )}
        {view === 'admin' && (
          <AdminDashboard
            user={
              currentUser || {
                name: 'Admin',
                uid: 'admin',
                role: 'admin',
                email: '',
                createdAt: null,
              }
            }
            onLogout={handleLogout}
            notifications={notifications}
            showNotifications={showNotifications}
            setShowNotifications={setShowNotifications}
            onUserView={() => setView('user')}
            appLogoUrl={appLogoUrl}
            isPWAInstalled={pwa.isStandalone}
            onOpenPWAInstall={handleHeaderInstallClick}
            appDownloads={appDownloads}
            downloadRedDot={downloadRedDot}
            leadSubmissionEnabled={leadSubmissionEnabled}
            alertsReady={alertsReady}
            onOpenPermissions={() => {
              clearPermissionPromptDismissed();
              setShowPermissionModal(true);
            }}
          />
        )}
      </div>

      {showInstallPopup && !pwa.isStandalone && view !== 'landing' && (
        <PWAInstallModal
          isOpen={showInstallPopup}
          onSkip={() => {
            setShowInstallPopup(false);
            setManualInstallOnly(false);
            maybePromptPermissions(view, false);
          }}
          appLogoUrl={appLogoUrl}
          pwa={pwa}
          initialManualGuide={manualInstallOnly}
        />
      )}

      {showPermissionModal && view !== 'landing' && (
        <PermissionPromptModal
          isOpen={showPermissionModal}
          roleLabel={
            isAdminSession
              ? 'Admin Console'
              : activeMemberSession?.name || 'your account'
          }
          isStandalone={pwa.isStandalone}
          pushTarget={currentPushTarget}
          pushSynced={pushSubscribed}
          pushError={pushError}
          onClose={() => {
            markPermissionPromptDismissed();
            setShowPermissionModal(false);
            refreshAlertsReady();
          }}
          onPermissionsUpdated={refreshAlertsReady}
          onPushSyncResult={(ok, err) => {
            setPushSubscribed(ok);
            setPushError(ok ? null : err || null);
          }}
        />
      )}

      <LiveAlertStack
        alerts={liveAlerts}
        onDismiss={(id) => setLiveAlerts((prev) => prev.filter((item) => item.id !== id))}
      />

      <OfflineIndicator />
    </div>
  );
}
