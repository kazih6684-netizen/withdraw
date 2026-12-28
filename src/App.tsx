import React, { useCallback, useEffect, useState } from 'react';
import {
  auth,
  collection,
  db,
  doc,
  getDoc,
  logFirestoreError,
  limit,
  onAuthStateChanged,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  signOut,
} from './lib/firebase';
import { AppDownloadItem, RequestData, TeamMember, UserProfile } from './types';
import { LandingPage } from './components/LandingPage';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { STLDashboard } from './components/STLDashboard';
import { OfflineIndicator, PWAInstallModal } from './components/PWAInstallModal';
import { FormalSplashLoader } from './components/FormalLoader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { usePWAInstall } from './hooks/usePWAInstall';
import { safeFetchJson } from './utils/adminPin';

const SESSION_KEYS = {
  LEGACY_ADMIN: 'unity_admin_session',
  ADMIN: 'unity_admin_session_v2',
  STL: 'unity_stl_session',
  USER: 'unity_user_session',
  MEMBER_ID: 'unity_active_member_id',
  MEMBER_NAME: 'unity_active_member_name',
} as const;

interface StoredAdminSession {
  active: true;
  pinVersion: string;
  token?: string;
  loggedInAt: number;
}

function getInitialAdminSession(): StoredAdminSession | null {
  try {
    localStorage.removeItem(SESSION_KEYS.LEGACY_ADMIN);
    const raw = localStorage.getItem(SESSION_KEYS.ADMIN);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAdminSession>;
    if (
      parsed &&
      parsed.active === true &&
      typeof parsed.pinVersion === 'string' &&
      parsed.pinVersion.length > 0 &&
      typeof parsed.loggedInAt === 'number'
    ) {
      return {
        active: true,
        pinVersion: parsed.pinVersion,
        token: typeof parsed.token === 'string' && parsed.token ? parsed.token : undefined,
        loggedInAt: parsed.loggedInAt,
      };
    }
    localStorage.removeItem(SESSION_KEYS.ADMIN);
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveAdminSession(session: StoredAdminSession) {
  try {
    localStorage.setItem(SESSION_KEYS.ADMIN, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

function clearAdminSessionStorage() {
  try {
    localStorage.removeItem(SESSION_KEYS.LEGACY_ADMIN);
    localStorage.removeItem(SESSION_KEYS.ADMIN);
  } catch {
    // ignore storage errors
  }
}

function getInitialView(savedAdmin: StoredAdminSession | null): 'landing' | 'user' | 'stl' | 'admin' {
  if (savedAdmin) return 'admin';
  try {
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

export default function App() {
  const [initialAdminSession] = useState<StoredAdminSession | null>(() => getInitialAdminSession());
  const [view, setView] = useState<'landing' | 'user' | 'stl' | 'admin'>(() =>
    getInitialView(initialAdminSession)
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminRequests, setAdminRequests] = useState<RequestData[]>([]);
  const [adminToken, setAdminToken] = useState<string | null>(
    () => initialAdminSession?.token || null
  );
  const [isAdminSession, setIsAdminSession] = useState<boolean>(() => Boolean(initialAdminSession));
  const [configLoaded, setConfigLoaded] = useState(false);
  const [activeMemberSession, setActiveMemberSession] = useState<{
    id: string;
    name: string;
  } | null>(() => getInitialMemberSession());
  const [autoUnlockMemberId, setAutoUnlockMemberId] = useState<string | null>(null);
  const [userPinConfig, setUserPinConfig] = useState<string>('1234');
  const [stlPinConfig, setStlPinConfig] = useState<string>('5678');
  const [adminPinHash, setAdminPinHash] = useState<string>('');
  const [adminPinSalt, setAdminPinSalt] = useState<string>('');
  const [adminPinLength, setAdminPinLength] = useState<number>(6);
  const [appLogoUrl, setAppLogoUrl] = useState<string>('');
  const [appDownloads, setAppDownloads] = useState<AppDownloadItem[]>([]);
  const [downloadRedDot, setDownloadRedDot] = useState<boolean>(false);
  const [leadSubmissionEnabled, setLeadSubmissionEnabled] = useState<boolean>(true);
  const [paymentCheckerUrl, setPaymentCheckerUrl] = useState<string>('');
  const [meetingTimeInvoiceUrl, setMeetingTimeInvoiceUrl] = useState<string>('');
  const [premiumWorkUrl, setPremiumWorkUrl] = useState<string>('');
  const [rulesUrl, setRulesUrl] = useState<string>('');
  const [logoMakerUrl, setLogoMakerUrl] = useState<string>('');
  const [offerPortfolioUrl, setOfferPortfolioUrl] = useState<string>('');
  const [subAdminApplyUrl, setSubAdminApplyUrl] = useState<string>('');
  const [refundRequestUrl, setRefundRequestUrl] = useState<string>('');
  const pwa = usePWAInstall();
  const [showInstallPopup, setShowInstallPopup] = useState(false);
  const [manualInstallOnly, setManualInstallOnly] = useState(false);

  useEffect(() => {
    if (pwa.isStandalone) {
      setShowInstallPopup(false);
    }
  }, [pwa.isStandalone]);

  // Verify server token when present (skip gracefully on static shared deployments)
  useEffect(() => {
    if (!adminToken) return;
    let cancelled = false;
    void safeFetchJson<{ ok?: boolean; valid?: boolean }>('/api/auth/admin-verify', {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    }).then((result) => {
      if (!cancelled && result.reachable && !result.ok) {
        clearAdminSessionStorage();
        setAdminToken(null);
        setIsAdminSession(false);
        setView((prev) => (prev === 'admin' ? 'landing' : prev));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  // Invalidate persisted Admin session if the Admin PIN was rotated on another device
  useEffect(() => {
    if (!configLoaded || !isAdminSession) return;
    const saved = getInitialAdminSession();
    if (!saved) return;
    if (saved.pinVersion === 'env' || saved.pinVersion === 'fingerprint') return;
    if (adminPinHash && saved.pinVersion !== adminPinHash) {
      clearAdminSessionStorage();
      setAdminToken(null);
      setIsAdminSession(false);
      setView((prev) => (prev === 'admin' ? 'landing' : prev));
    }
  }, [configLoaded, isAdminSession, adminPinHash]);

  useEffect(() => {
    const unsubscribeConfig = onSnapshot(
      doc(db, 'settings', 'config'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.userPin) setUserPinConfig(data.userPin);
          if (data.stlPin) setStlPinConfig(data.stlPin);
          if (typeof data.adminPinHash === 'string') {
            setAdminPinHash(data.adminPinHash);
          } else {
            setAdminPinHash('');
          }
          if (typeof data.adminPinSalt === 'string') {
            setAdminPinSalt(data.adminPinSalt);
          } else {
            setAdminPinSalt('');
          }
          if (
            typeof data.adminPinLength === 'number' &&
            data.adminPinLength >= 4 &&
            data.adminPinLength <= 8
          ) {
            setAdminPinLength(data.adminPinLength);
          } else {
            setAdminPinLength(6);
          }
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
          if (typeof data.paymentCheckerUrl === 'string') {
            setPaymentCheckerUrl(data.paymentCheckerUrl);
          } else {
            setPaymentCheckerUrl('');
          }
          if (typeof data.meetingTimeInvoiceUrl === 'string') {
            setMeetingTimeInvoiceUrl(data.meetingTimeInvoiceUrl);
          } else {
            setMeetingTimeInvoiceUrl('');
          }
          if (typeof data.premiumWorkUrl === 'string') {
            setPremiumWorkUrl(data.premiumWorkUrl);
          } else {
            setPremiumWorkUrl('');
          }
          if (typeof data.rulesUrl === 'string') {
            setRulesUrl(data.rulesUrl);
          } else {
            setRulesUrl('');
          }
          if (typeof data.logoMakerUrl === 'string') {
            setLogoMakerUrl(data.logoMakerUrl);
          } else {
            setLogoMakerUrl('');
          }
          if (typeof data.offerPortfolioUrl === 'string') {
            setOfferPortfolioUrl(data.offerPortfolioUrl);
          } else {
            setOfferPortfolioUrl('');
          }
          if (typeof data.subAdminApplyUrl === 'string') {
            setSubAdminApplyUrl(data.subAdminApplyUrl);
          } else {
            setSubAdminApplyUrl('');
          }
          if (typeof data.refundRequestUrl === 'string') {
            setRefundRequestUrl(data.refundRequestUrl);
          } else {
            setRefundRequestUrl('');
          }
        }
        setConfigLoaded(true);
        // When settings/config does not exist yet, keep safe local defaults without writing inside onSnapshot
      },
      (err) => {
        setConfigLoaded(true);
        logFirestoreError(err, OperationType.GET, 'settings/config');
      }
    );

    const savedAdmin = getInitialAdminSession();
    const savedSTL = localStorage.getItem(SESSION_KEYS.STL) === 'true';
    const savedUser = localStorage.getItem(SESSION_KEYS.USER) === 'true';

    let restoredView: 'landing' | 'user' | 'stl' | 'admin' = 'landing';
    if (savedAdmin) {
      restoredView = 'admin';
      setIsAdminSession(true);
      setView('admin');
    } else if (savedSTL) {
      restoredView = 'stl';
      setView('stl');
    } else if (savedUser) {
      restoredView = 'user';
      setView('user');
    }

    if (restoredView !== 'landing' && restoredView !== 'admin') {
      const shouldShowInstall = !pwa.isInstalled && !pwa.isStandalone;
      if (shouldShowInstall) {
        setManualInstallOnly(false);
        setShowInstallPopup(true);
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
              setView('admin');
            } else {
              localStorage.setItem(SESSION_KEYS.USER, 'true');
              setView('user');
            }
          }
        } catch (error) {
          logFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        }
      }
      setAuthLoading(false);
    });

    return () => {
      unsubscribe();
      unsubscribeConfig();
    };
  }, []);

  // Admin requests sync (used by Admin settings tools)
  useEffect(() => {
    if (!isAdminSession) {
      setAdminRequests([]);
      return;
    }

    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(200));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const reqs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setAdminRequests(reqs);
      },
      (error) => logFirestoreError(error, OperationType.LIST, 'requests')
    );

    return () => unsubscribe();
  }, [isAdminSession]);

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
      try {
        localStorage.removeItem(SESSION_KEYS.MEMBER_ID);
        localStorage.removeItem(SESSION_KEYS.MEMBER_NAME);
      } catch {
        // ignore
      }
    }
  }, []);

  const handleAdminAuthSuccess = (token?: string) => {
    setAutoUnlockMemberId(null);
    setAdminToken(token || null);
    setIsAdminSession(true);
    saveAdminSession({
      active: true,
      pinVersion: token ? 'env' : adminPinHash || 'fingerprint',
      token: token || undefined,
      loggedInAt: Date.now(),
    });
    try {
      localStorage.removeItem(SESSION_KEYS.LEGACY_ADMIN);
      localStorage.removeItem(SESSION_KEYS.STL);
      localStorage.removeItem(SESSION_KEYS.USER);
    } catch {
      // ignore
    }
    setShowInstallPopup(false);
    setView('admin');
  };

  const handleAdminPinUpdated = useCallback(
    (newHash: string) => {
      if (!isAdminSession) return;
      saveAdminSession({
        active: true,
        pinVersion: newHash,
        token: adminToken || undefined,
        loggedInAt: Date.now(),
      });
    },
    [isAdminSession, adminToken]
  );

  const handleSTLAuthSuccess = () => {
    setAutoUnlockMemberId(null);
    setAdminToken(null);
    setIsAdminSession(false);
    clearAdminSessionStorage();
    try {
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
    setAdminToken(null);
    setIsAdminSession(false);
    clearAdminSessionStorage();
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
    }
  };

  const handleHeaderInstallClick = async () => {
    const outcome = await pwa.install();
    if (outcome === 'unavailable') {
      setManualInstallOnly(true);
      setShowInstallPopup(true);
    } else if (outcome === 'accepted') {
      setShowInstallPopup(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setAdminToken(null);
    setIsAdminSession(false);
    setActiveMemberSession(null);
    setAutoUnlockMemberId(null);
    setShowInstallPopup(false);
    clearAdminSessionStorage();
    try {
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
    <ErrorBoundary>
      <div
        className={`font-sans ${
          view === 'landing'
            ? 'fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-[#020203] text-zinc-100 selection:bg-indigo-500/30 flex items-center justify-center'
            : 'min-h-screen overflow-x-hidden bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30'
        }`}
      >
        <div
          className={`mx-auto w-full flex flex-col ${
            view === 'landing'
              ? 'max-w-[420px] max-h-[100dvh] justify-center items-center px-4 py-2'
              : 'max-w-5xl min-h-screen pt-2.5 sm:pt-4 px-4 sm:px-6 lg:px-8 pb-20 justify-start items-stretch'
          }`}
        >
          {view === 'landing' && (
            <LandingPage
              onEnter={handleEnterAsGuest}
              onSTLLogin={handleSTLAuthSuccess}
              onAdminLogin={handleAdminAuthSuccess}
              userPinConfig={userPinConfig}
              stlPinConfig={stlPinConfig}
              adminPinHash={adminPinHash}
              adminPinSalt={adminPinSalt}
              adminPinLength={adminPinLength}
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
              paymentCheckerUrl={paymentCheckerUrl}
              meetingTimeInvoiceUrl={meetingTimeInvoiceUrl}
              premiumWorkUrl={premiumWorkUrl}
              rulesUrl={rulesUrl}
              logoMakerUrl={logoMakerUrl}
              offerPortfolioUrl={offerPortfolioUrl}
              subAdminApplyUrl={subAdminApplyUrl}
              refundRequestUrl={refundRequestUrl}
              persistedMemberId={activeMemberSession?.id || null}
              onActiveMemberChange={handleActiveMemberChange}
            />
          )}
          {view === 'admin' && isAdminSession && (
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
              requests={adminRequests}
              onUserView={() => setView('user')}
              appLogoUrl={appLogoUrl}
              isPWAInstalled={pwa.isStandalone}
              onOpenPWAInstall={handleHeaderInstallClick}
              appDownloads={appDownloads}
              downloadRedDot={downloadRedDot}
              leadSubmissionEnabled={leadSubmissionEnabled}
              paymentCheckerUrl={paymentCheckerUrl}
              meetingTimeInvoiceUrl={meetingTimeInvoiceUrl}
              premiumWorkUrl={premiumWorkUrl}
              rulesUrl={rulesUrl}
              logoMakerUrl={logoMakerUrl}
              offerPortfolioUrl={offerPortfolioUrl}
              subAdminApplyUrl={subAdminApplyUrl}
              refundRequestUrl={refundRequestUrl}
              onAdminPinUpdated={handleAdminPinUpdated}
            />
          )}
        </div>

        {showInstallPopup && !pwa.isStandalone && view !== 'landing' && (
          <PWAInstallModal
            isOpen={showInstallPopup}
            onSkip={() => {
              setShowInstallPopup(false);
              setManualInstallOnly(false);
            }}
            appLogoUrl={appLogoUrl}
            pwa={pwa}
            initialManualGuide={manualInstallOnly}
          />
        )}

        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
