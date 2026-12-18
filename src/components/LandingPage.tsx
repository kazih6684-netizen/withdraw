import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Delete,
  Fingerprint,
  ShieldCheck,
  TrendingUp,
  User as UserIcon,
} from 'lucide-react';
import { db, doc, getDoc } from '../lib/firebase';
import {
  authenticateBiometric,
  getLocalCredentialsForMode,
  isBiometricSupported,
  removeLocalBiometricCredential,
} from '../utils/biometrics';
import { FormalVerificationOverlay } from './FormalLoader';

export function LandingPage({
  onEnter,
  onSTLLogin,
  onAdminLogin,
  userPinConfig,
  stlPinConfig = '5678',
  appLogoUrl,
}: {
  onEnter: (memberId?: string) => void;
  onSTLLogin: () => void;
  onAdminLogin: () => void;
  userPinConfig: string;
  stlPinConfig?: string;
  appLogoUrl?: string;
}) {
  const [loginMode, setLoginMode] = useState<'user' | 'stl' | 'admin'>('user');
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successSubtitle, setSuccessSubtitle] = useState('');
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricMessage, setBiometricMessage] = useState<string | null>(null);

  const expectedLength =
    loginMode === 'admin'
      ? 6
      : loginMode === 'stl'
      ? stlPinConfig?.length || 4
      : userPinConfig?.length || 4;

  const triggerSuccess = (callback: () => void, subtitle?: string) => {
    setIsSuccess(true);
    setError(false);
    setBiometricMessage(null);
    setSuccessSubtitle(subtitle || '');
    setTimeout(() => {
      callback();
    }, 750);
  };

  const triggerError = () => {
    setError(true);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([40, 60, 40]);
      } catch {
        // ignore
      }
    }
    setTimeout(() => {
      setPin('');
      setError(false);
    }, 1000);
  };

  const handleKeypadPress = (key: string) => {
    if (isSuccess) return;

    if (key === 'del') {
      setPin((prev) => prev.slice(0, -1));
      setError(false);
    } else if (key === 'clear') {
      setPin('');
      setError(false);
    } else if (pin.length < expectedLength) {
      const newPin = pin + key;
      setPin(newPin);
      setError(false);

      if (loginMode === 'admin') {
        if (newPin === '212650') {
          triggerSuccess(onAdminLogin);
        } else if (newPin.length >= 6) {
          triggerError();
        }
      } else if (loginMode === 'stl') {
        if (newPin === stlPinConfig) {
          triggerSuccess(onSTLLogin, 'Loading STL Portal...');
        } else if (newPin.length >= expectedLength) {
          triggerError();
        }
      } else {
        if (newPin === userPinConfig) {
          triggerSuccess(onEnter);
        } else if (newPin.length >= expectedLength) {
          triggerError();
        }
      }
    }
  };

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSuccess) return;

    if (loginMode === 'admin') {
      if (pin === '212650') {
        triggerSuccess(onAdminLogin);
      } else {
        triggerError();
      }
    } else if (loginMode === 'stl') {
      if (pin === stlPinConfig) {
        triggerSuccess(onSTLLogin, 'Loading STL Portal...');
      } else {
        triggerError();
      }
    } else {
      if (pin === userPinConfig) {
        triggerSuccess(onEnter);
      } else {
        triggerError();
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSuccess) return;
      if (e.key >= '0' && e.key <= '9') {
        handleKeypadPress(e.key);
      } else if (e.key === 'Backspace') {
        handleKeypadPress('del');
      } else if (e.key === 'Escape') {
        setPin('');
        setError(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, loginMode, isSuccess, userPinConfig, stlPinConfig, expectedLength]);

  const switchMode = (mode: 'user' | 'stl' | 'admin') => {
    if (isSuccess || biometricLoading) return;
    setLoginMode(mode);
    setPin('');
    setError(false);
    setBiometricMessage(null);
  };

  const handleFingerprintLogin = async () => {
    if (isSuccess || biometricLoading || loginMode === 'stl') return;
    setError(false);
    setBiometricMessage(null);
    setBiometricLoading(true);

    try {
      const matched = await authenticateBiometric(loginMode);

      if (loginMode === 'admin') {
        const snap = await getDoc(doc(db, 'settings', 'config'));
        if (snap.exists() && snap.data().adminFingerprintEnabled === false) {
          removeLocalBiometricCredential('admin');
          setBiometricMessage('Admin fingerprint lock was disabled. Enter passcode.');
          return;
        }
        triggerSuccess(onAdminLogin, 'Biometric verified · Loading Admin Console...');
      } else {
        if (!matched.memberId) {
          setBiometricMessage('Member profile reference missing. Please enter PIN.');
          return;
        }
        const memberSnap = await getDoc(doc(db, 'teamMembers', matched.memberId));
        if (!memberSnap.exists() || !memberSnap.data().fingerprintEnabled) {
          removeLocalBiometricCredential('member', matched.memberId);
          setBiometricMessage('Fingerprint access was revoked or removed. Use PIN.');
          return;
        }
        const memberName = (memberSnap.data().name as string) || matched.memberName;
        triggerSuccess(
          () => onEnter(matched.memberId),
          `Opening ${memberName}'s workspace...`
        );
      }
    } catch (err: any) {
      setBiometricMessage(err?.message || 'Fingerprint login failed.');
    } finally {
      setBiometricLoading(false);
    }
  };

  const hasLocalPasskey =
    loginMode === 'stl' ? false : getLocalCredentialsForMode(loginMode).length > 0;
  const biometricSupported = isBiometricSupported();

  return (
    <div className="w-full max-w-[390px] mx-auto flex flex-col items-center justify-center select-none gap-3">
      {/* Brand Header */}
      <div className="text-center space-y-1.5">
        <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] bg-[#111216] rounded-full mx-auto flex items-center justify-center border border-zinc-800 overflow-hidden p-1">
          {appLogoUrl ? (
            <img src={appLogoUrl} alt="Unity Earning" className="w-full h-full object-cover rounded-full" />
          ) : (
            <TrendingUp size={26} className="text-zinc-100" />
          )}
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            UNITY EARNING
          </h1>
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-zinc-400">
            SECURE ACCESS PORTAL
          </p>
        </div>
      </div>

      {/* Formal Login Container */}
      <div className="relative w-full bg-[#111216] rounded-2xl border border-zinc-800 p-4 sm:p-5 overflow-hidden flex flex-col gap-3.5">
        {/* Formal Verification Overlay */}
        {isSuccess && (
          <FormalVerificationOverlay
            title="Verification Successful"
            subtitle={
              successSubtitle ||
              (loginMode === 'admin'
                ? 'Loading Admin Workspace...'
                : loginMode === 'stl'
                ? 'Loading STL Portal...'
                : 'Loading User Portal...')
            }
          />
        )}

        {/* Segmented Mode Switcher: User Portal | STL | Admin */}
        <div className="grid grid-cols-3 p-1 bg-[#09090b] border border-zinc-800 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => switchMode('user')}
            className={`min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              loginMode === 'user'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <UserIcon size={13} className="shrink-0" />
            <span>User</span>
          </button>

          <button
            type="button"
            onClick={() => switchMode('stl')}
            className={`min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              loginMode === 'stl'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ClipboardList size={13} className="shrink-0" />
            <span>STL</span>
          </button>

          <button
            type="button"
            onClick={() => switchMode('admin')}
            className={`min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              loginMode === 'admin'
                ? 'bg-indigo-600 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ShieldCheck size={13} className="shrink-0" />
            <span>Admin</span>
          </button>
        </div>

        {/* PIN Entry Form */}
        <form onSubmit={handleAuth} className="flex flex-col gap-3">
          <div className="text-center">
            <h2 className="text-sm font-semibold text-white">
              {loginMode === 'admin'
                ? 'Admin Passcode'
                : loginMode === 'stl'
                ? 'STL Access PIN'
                : 'User Access PIN'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {loginMode === 'admin'
                ? 'Enter 6-digit administrator code'
                : loginMode === 'stl'
                ? `Enter ${expectedLength}-digit STL code`
                : `Enter ${expectedLength}-digit access code`}
            </p>
          </div>

          {/* PIN Indicator Slots */}
          <div className="flex justify-center items-center gap-2 sm:gap-2.5 py-0.5">
            {Array.from({ length: expectedLength }).map((_, idx) => {
              const isFilled = idx < pin.length;
              const isCurrent = idx === pin.length;
              return (
                <div
                  key={idx}
                  className={`w-10 h-11 sm:w-11 sm:h-12 rounded-xl flex items-center justify-center transition-colors duration-150 border ${
                    isSuccess
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : error
                      ? 'border-rose-500 bg-rose-500/10'
                      : isFilled
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : isCurrent
                      ? 'border-zinc-500 bg-[#181a20]'
                      : 'border-zinc-800 bg-[#09090b]'
                  }`}
                >
                  {isFilled && (
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        isSuccess
                          ? 'bg-emerald-400'
                          : error
                          ? 'bg-rose-400'
                          : 'bg-white'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Status Message */}
          <div className="min-h-4 flex items-center justify-center text-center px-1">
            {error ? (
              <p className="text-rose-400 text-xs font-medium">
                Incorrect passcode. Please try again.
              </p>
            ) : biometricMessage ? (
              <p className="text-amber-300 text-[11px] font-medium leading-tight">
                {biometricMessage}
              </p>
            ) : isSuccess ? (
              <p className="text-emerald-400 text-xs font-medium">
                Access granted. Redirecting...
              </p>
            ) : (
              <p className="text-zinc-500 text-xs">
                {hasLocalPasskey
                  ? 'Enter PIN or tap Fingerprint to sign in'
                  : 'Use keypad or keyboard to enter PIN'}
              </p>
            )}
          </div>

          {/* Tactile Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                disabled={isSuccess}
                onClick={() => handleKeypadPress(num.toString())}
                className="h-11 sm:h-12 bg-[#181a20] hover:bg-[#22252e] active:bg-zinc-700 disabled:opacity-50 border border-zinc-800 rounded-xl font-mono tabular-nums font-semibold text-xl text-white transition-colors flex items-center justify-center"
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              disabled={isSuccess || pin.length === 0}
              onClick={() => handleKeypadPress('clear')}
              className="h-11 sm:h-12 bg-[#09090b] hover:bg-[#181a20] disabled:opacity-35 border border-zinc-800 rounded-xl font-semibold text-xs tracking-wider text-zinc-400 hover:text-white transition-colors flex items-center justify-center uppercase"
            >
              Clear
            </button>

            <button
              type="button"
              disabled={isSuccess}
              onClick={() => handleKeypadPress('0')}
              className="h-11 sm:h-12 bg-[#181a20] hover:bg-[#22252e] active:bg-zinc-700 disabled:opacity-50 border border-zinc-800 rounded-xl font-mono tabular-nums font-semibold text-xl text-white transition-colors flex items-center justify-center"
            >
              0
            </button>

            <button
              type="button"
              disabled={isSuccess || pin.length === 0}
              onClick={() => handleKeypadPress('del')}
              className="h-11 sm:h-12 bg-[#09090b] hover:bg-[#181a20] disabled:opacity-35 border border-zinc-800 rounded-xl text-rose-400 hover:text-rose-300 transition-colors flex items-center justify-center"
              aria-label="Backspace"
            >
              <Delete size={19} />
            </button>
          </div>

          {/* Action / Submit Row + Fingerprint Quick Access */}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={!pin || isSuccess}
              className={`flex-1 min-h-[44px] h-11 sm:h-12 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors flex justify-center items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed ${
                loginMode === 'admin'
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  : loginMode === 'stl'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-white hover:bg-zinc-200 text-zinc-950'
              }`}
            >
              <CheckCircle2 size={16} />
              <span>
                {loginMode === 'admin'
                  ? 'Sign In as Admin'
                  : loginMode === 'stl'
                  ? 'Sign In to STL'
                  : 'Sign In to Portal'}
              </span>
            </button>

            {biometricSupported && loginMode !== 'stl' && (
              <button
                type="button"
                onClick={handleFingerprintLogin}
                disabled={isSuccess || biometricLoading}
                title={
                  hasLocalPasskey
                    ? loginMode === 'admin'
                      ? 'Unlock Admin Console with Fingerprint'
                      : 'Sign In directly to your Member ID with Fingerprint'
                    : 'Fingerprint Setup Info'
                }
                aria-label="Sign in with Fingerprint"
                className={`w-12 min-h-[44px] h-11 sm:h-12 rounded-xl border transition-colors flex items-center justify-center shrink-0 disabled:opacity-50 ${
                  hasLocalPasskey
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-400'
                    : 'bg-[#181a20] hover:bg-[#22252e] border-zinc-800 text-zinc-300'
                }`}
              >
                {biometricLoading ? (
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Fingerprint size={21} />
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
