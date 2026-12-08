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
import { RequestData, UserProfile } from './types';
import { LandingPage } from './components/LandingPage';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { OfflineIndicator, PWAInstallModal } from './components/PWAInstallModal';
import { FormalSplashLoader } from './components/FormalLoader';
import { usePWAInstall } from './hooks/usePWAInstall';

export default function App() {
  const [view, setView] = useState<'landing' | 'user' | 'admin'>('landing');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [notifications, setNotifications] = useState<RequestData[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [autoUnlockMemberId, setAutoUnlockMemberId] = useState<string | null>(null);
  const [userPinConfig, setUserPinConfig] = useState<string>('1234');
  const [appLogoUrl, setAppLogoUrl] = useState<string>('');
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
          if (data.logoUrl !== undefined) setAppLogoUrl(data.logoUrl);
        } else {
          setDoc(
            doc(db, 'settings', 'config'),
            { userPin: '1234', logoUrl: '' },
            { merge: true }
          ).catch(console.error);
        }
      },
      (err) => {
        console.error('Failed to fetch settings', err);
      }
    );

    const savedAdmin = localStorage.getItem('unity_admin_session');
    if (savedAdmin === 'true') {
      setIsAdminSession(true);
      setView('admin');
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
    setView('admin');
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
            onAdminLogin={handleAdminAuthSuccess}
            userPinConfig={userPinConfig}
            appLogoUrl={appLogoUrl}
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
