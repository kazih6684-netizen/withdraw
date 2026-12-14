import React, { useEffect, useState } from 'react';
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
import { AppDownloadItem, RequestData, UserProfile } from './types';
import { LandingPage } from './components/LandingPage';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { STLDashboard } from './components/STLDashboard';
import { OfflineIndicator, PWAInstallModal } from './components/PWAInstallModal';
import { FormalSplashLoader } from './components/FormalLoader';
import { usePWAInstall } from './hooks/usePWAInstall';

export default function App() {
  const [view, setView] = useState<'landing' | 'user' | 'stl' | 'admin'>('landing');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [notifications, setNotifications] = useState<RequestData[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isAdminSession, setIsAdminSession] = useState(false);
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

    const savedAdmin = localStorage.getItem('unity_admin_session');
    const savedSTL = localStorage.getItem('unity_stl_session');
    if (savedAdmin === 'true') {
      setIsAdminSession(true);
      setView('admin');
      if (!pwa.isInstalled) {
        setManualInstallOnly(false);
        setShowInstallPopup(true);
      }
    } else if (savedSTL === 'true') {
      setView('stl');
      if (!pwa.isInstalled) {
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
            } else if (view !== 'admin') {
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

  useEffect(() => {
    if (isAdminSession) {
      const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const reqs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
          setNotifications(reqs);
        },
        (error) => handleFirestoreError(error, OperationType.GET, 'requests')
      );
      return () => unsubscribe();
    }
  }, [isAdminSession]);

  const handleAdminAuthSuccess = () => {
    setAutoUnlockMemberId(null);
    setIsAdminSession(true);
    localStorage.setItem('unity_admin_session', 'true');
    localStorage.removeItem('unity_stl_session');
    setView('admin');
    if (!pwa.isInstalled) {
      setManualInstallOnly(false);
      setShowInstallPopup(true);
    }
  };

  const handleSTLAuthSuccess = () => {
    setAutoUnlockMemberId(null);
    setIsAdminSession(false);
    localStorage.removeItem('unity_admin_session');
    localStorage.setItem('unity_stl_session', 'true');
    setView('stl');
    if (!pwa.isInstalled) {
      setManualInstallOnly(false);
      setShowInstallPopup(true);
    }
  };

  const handleEnterAsGuest = (memberId?: string) => {
    setAutoUnlockMemberId(memberId || null);
    setView('user');
    if (!pwa.isInstalled) {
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
    setIsAdminSession(false);
    setAutoUnlockMemberId(null);
    setShowInstallPopup(false);
    localStorage.removeItem('unity_admin_session');
    localStorage.removeItem('unity_stl_session');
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
  );
}
