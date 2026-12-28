import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Delete,
  Fingerprint,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { db, doc, getDoc } from '../lib/firebase';
import { BRAND_WORDMARK_SRC } from '../constants';
import {
  authenticateBiometric,
  getLocalCredentialsForMode,
  isBiometricSupported,
  removeLocalBiometricCredential,
} from '../utils/biometrics';
import { FormalVerificationOverlay } from './FormalLoader';
import { playKeypadTone } from '../utils/sound';
import { safeFetchJson, verifyAdminPinHash } from '../utils/adminPin';

export function LandingPage({
  onEnter,
  onSTLLogin,
  onAdminLogin,
  userPinConfig,
  stlPinConfig = '5678',
  adminPinHash = '',
  adminPinSalt = '',
  adminPinLength = 6,
}: {
  onEnter: (memberId?: string) => void;
  onSTLLogin: () => void;
  onAdminLogin: (token?: string) => void;
  userPinConfig: string;
  stlPinConfig?: string;
  adminPinHash?: string;
  adminPinSalt?: string;
  adminPinLength?: number;
  appLogoUrl?: string;
}) {
  const [loginMode, setLoginMode] = useState<'user' | 'stl' | 'admin'>('user');
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successSubtitle, setSuccessSubtitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricMessage, setBiometricMessage] = useState<string | null>(null);

  const hasFirestoreAdminPin = Boolean(adminPinHash && adminPinSalt);
  const clampedAdminLength =
    typeof adminPinLength === 'number' && adminPinLength >= 4 && adminPinLength <= 8
      ? adminPinLength
      : 6;

  const expectedLength =
    loginMode === 'admin'
      ? hasFirestoreAdminPin
        ? clampedAdminLength
        : 6
      : loginMode === 'stl'
      ? stlPinConfig?.length || 4
      : userPinConfig?.length || 4;
  const maxEntryLength = loginMode === 'admin' && !hasFirestoreAdminPin ? 8 : expectedLength;

  const modeTheme =
    loginMode === 'stl'
      ? {
          topBorder: 'border-t-emerald-500',
          tabActive: 'bg-emerald-600 text-white shadow-[0_2px_12px_rgba(16,185,129,0.32)]',
          slotFilled: 'border-emerald-400/80 bg-emerald-500/15 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]',
          slotCurrent: 'border-emerald-400/45 bg-[#0A0C10] shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)]',
          dotFilled: 'bg-emerald-400',
          cta: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_6px_20px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.18)]',
          title: 'STL Access PIN',
          desc: `Enter your ${expectedLength}-digit STL PIN`,
          ctaLabel: 'Sign In to STL',
          successLabel: 'Opening STL Portal...',
        }
      : loginMode === 'admin'
      ? {
          topBorder: 'border-t-sky-500',
          tabActive: 'bg-sky-600 text-white shadow-[0_2px_12px_rgba(2,132,199,0.35)]',
          slotFilled: 'border-sky-400/80 bg-sky-500/15 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]',
          slotCurrent: 'border-sky-400/45 bg-[#0A0C10] shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)]',
          dotFilled: 'bg-sky-400',
          cta: 'bg-sky-600 hover:bg-sky-500 text-white shadow-[0_6px_20px_rgba(2,132,199,0.28),inset_0_1px_0_rgba(255,255,255,0.18)]',
          title: 'Admin Access PIN',
          desc: hasFirestoreAdminPin
            ? `Enter your ${clampedAdminLength}-digit Admin PIN`
            : 'Enter your Admin PIN (4–8 digits)',
          ctaLabel: 'Sign In to Admin',
          successLabel: 'Opening Admin...',
        }
      : {
          topBorder: 'border-t-indigo-500',
          tabActive: 'bg-indigo-600 text-white shadow-[0_2px_12px_rgba(79,70,229,0.36)]',
          slotFilled: 'border-indigo-400/80 bg-indigo-500/15 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]',
          slotCurrent: 'border-indigo-400/45 bg-[#0A0C10] shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)]',
          dotFilled: 'bg-indigo-300',
          cta: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_6px_20px_rgba(79,70,229,0.3),inset_0_1px_0_rgba(255,255,255,0.16)]',
          title: 'Member Access PIN',
          desc: `Enter your ${expectedLength}-digit portal passcode`,
          ctaLabel: 'Sign In to Portal',
          successLabel: 'Opening User Portal...',
        };

  const triggerSuccess = useCallback((callback: () => void, subtitle?: string) => {
    playKeypadTone('success');
    setIsSuccess(true);
    setError(false);
    setErrorMessage(null);
    setBiometricMessage(null);
    setSuccessSubtitle(subtitle || '');
    setTimeout(() => {
      callback();
    }, 880);
  }, []);

  const triggerError = useCallback((msg?: string) => {
    playKeypadTone('error');
    setError(true);
    setErrorMessage(msg || 'Incorrect passcode. Please try again.');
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
    }, 950);
  }, []);

  const verifyAdminPin = useCallback(
    async (candidatePin: string) => {
      if (submitting || isSuccess) return;
      const cleanPin = candidatePin.replace(/\D/g, '');
      if (cleanPin.length < 4 || cleanPin.length > 8) {
        triggerError('Enter a valid 4 to 8 digit Admin PIN.');
        return;
      }

      setSubmitting(true);
      setError(false);
      setErrorMessage(null);
      try {
        // 1. Primary: Verify against hashed Admin PIN stored in Firestore settings/config
        //    (works across phone, PWA, Shared App URL, and Dev URL without server crashes)
        if (hasFirestoreAdminPin) {
          const valid = await verifyAdminPinHash(cleanPin, adminPinSalt, adminPinHash);
          if (valid) {
            triggerSuccess(() => onAdminLogin(), 'Opening Admin...');
            return;
          }
          triggerError('Incorrect Admin PIN. Please try again.');
          return;
        }

        // 2. Fallback: Safely check server ADMIN_PASSCODE if backend API returns JSON
        const result = await safeFetchJson<{
          ok?: boolean;
          token?: string;
          error?: string;
        }>('/api/auth/admin-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: cleanPin }),
        });

        if (result.reachable && result.data) {
          if (!result.ok || !result.data.ok || !result.data.token) {
            triggerError(result.data.error || 'Incorrect Admin PIN. Please try again.');
            return;
          }
          triggerSuccess(() => onAdminLogin(result.data!.token), 'Opening Admin...');
          return;
        }

        triggerError('Admin PIN not set yet. Unlock with Fingerprint to set it in Settings.');
      } finally {
        setSubmitting(false);
      }
    },
    [
      adminPinHash,
      adminPinSalt,
      hasFirestoreAdminPin,
      isSuccess,
      onAdminLogin,
      submitting,
      triggerError,
      triggerSuccess,
    ]
  );

  const handleKeypadPress = useCallback(
    (key: string) => {
      if (isSuccess || submitting) return;

      if (key === 'del') {
        if (pin.length > 0) playKeypadTone('delete');
        setPin((prev) => prev.slice(0, -1));
        setError(false);
        setErrorMessage(null);
        return;
      }
      if (key === 'clear') {
        if (pin.length > 0) playKeypadTone('clear');
        setPin('');
        setError(false);
        setErrorMessage(null);
        return;
      }

      if (pin.length < maxEntryLength) {
        playKeypadTone('digit', key);
        const newPin = pin + key;
        setPin(newPin);
        setError(false);
        setErrorMessage(null);

        if (loginMode === 'admin') {
          if (hasFirestoreAdminPin && newPin.length === clampedAdminLength) {
            void verifyAdminPin(newPin);
          }
        } else if (loginMode === 'stl') {
          if (newPin === stlPinConfig) {
            triggerSuccess(onSTLLogin, 'Opening STL Portal...');
          } else if (newPin.length >= expectedLength) {
            triggerError();
          }
        } else {
          if (newPin === userPinConfig) {
            triggerSuccess(onEnter, 'Opening User Portal...');
          } else if (newPin.length >= expectedLength) {
            triggerError();
          }
        }
      }
    },
    [
      clampedAdminLength,
      expectedLength,
      hasFirestoreAdminPin,
      isSuccess,
      loginMode,
      maxEntryLength,
      onEnter,
      onSTLLogin,
      pin,
      stlPinConfig,
      submitting,
      triggerError,
      triggerSuccess,
      userPinConfig,
      verifyAdminPin,
    ]
  );

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSuccess || submitting) return;

    if (loginMode === 'admin') {
      void verifyAdminPin(pin);
    } else if (loginMode === 'stl') {
      if (pin === stlPinConfig) {
        triggerSuccess(onSTLLogin, 'Opening STL Portal...');
      } else {
        triggerError();
      }
    } else {
      if (pin === userPinConfig) {
        triggerSuccess(onEnter, 'Opening User Portal...');
      } else {
        triggerError();
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSuccess || submitting) return;
      if (e.key >= '0' && e.key <= '9') {
        handleKeypadPress(e.key);
      } else if (e.key === 'Backspace') {
        handleKeypadPress('del');
      } else if (e.key === 'Escape') {
        setPin('');
        setError(false);
        setErrorMessage(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeypadPress, isSuccess, submitting]);

  const switchMode = (mode: 'user' | 'stl' | 'admin') => {
    if (isSuccess || biometricLoading || submitting) return;
    if (mode !== loginMode) playKeypadTone('tab');
    setLoginMode(mode);
    setPin('');
    setError(false);
    setErrorMessage(null);
    setBiometricMessage(null);
  };

  const handleFingerprintLogin = async () => {
    if (isSuccess || biometricLoading || loginMode === 'stl') return;
    setError(false);
    setErrorMessage(null);
    setBiometricMessage(null);
    setBiometricLoading(true);

    try {
      const matched = await authenticateBiometric(loginMode);

      if (loginMode === 'admin') {
        const snap = await getDoc(doc(db, 'settings', 'config'));
        if (snap.exists() && snap.data().adminFingerprintEnabled === false) {
          removeLocalBiometricCredential('admin');
          setBiometricMessage('Admin fingerprint lock was disabled. Enter PIN.');
          return;
        }
        triggerSuccess(() => onAdminLogin(), 'Biometric verified · Opening Admin...');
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
          `Welcome back, ${memberName}`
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
    <div className="w-full max-w-[388px] mx-auto flex flex-col items-center justify-center select-none gap-2.5 sm:gap-3">
      {/* Lightweight Animated Wordmark Showcase (pure CSS transform/opacity, zero lag) */}
      <div className="relative w-full flex flex-col items-center justify-center pt-1 pb-0.5 shrink-0">
        {/* Soft breathing ambient aura echoing cyan-to-emerald logo colors */}
        <div
          className="pointer-events-none absolute -top-5 inset-x-3 h-28 rounded-full blur-2xl animate-brand-aura"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(6,182,212,0.18) 0%, rgba(16,185,129,0.12) 50%, rgba(0,0,0,0) 78%)',
          }}
          aria-hidden="true"
        />

        {/* Animated Top Scan Rail */}
        <div className="relative w-full max-w-[270px] h-px bg-white/[0.08] overflow-hidden mb-1">
          <span
            className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-cyan-300/90 to-emerald-400/90 animate-brand-scan"
            aria-hidden="true"
          />
        </div>

        {/* Official Wordmark + Specular Sheen Sweep + Subtle Micro-Glitch Echo */}
        <div className="relative w-[262px] sm:w-[292px] h-[66px] sm:h-[74px] mx-auto overflow-hidden flex items-center justify-center">
          <img
            src={BRAND_WORDMARK_SRC}
            alt="Unity Earning E-Learning Platform"
            className="w-full h-full object-cover object-center mix-blend-lighten select-none pointer-events-none"
            draggable={false}
          />

          {/* Subtle clipped micro-glitch ghost slice (occasional, restrained, zero JS) */}
          <img
            src={BRAND_WORDMARK_SRC}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center mix-blend-lighten animate-brand-glitch opacity-0 select-none"
            style={{ filter: 'hue-rotate(16deg) brightness(1.18)' }}
            draggable={false}
          />

          {/* Smooth diagonal light sheen sweeping across metallic text */}
          <span
            className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-brand-sheen"
            aria-hidden="true"
          />
        </div>

        {/* Lower Framing Hairline */}
        <div className="relative w-full max-w-[220px] h-px bg-gradient-to-r from-transparent via-white/20 to-transparent mt-0.5" />
      </div>

      {/* Main Deep Obsidian Black Login Card */}
      <div
        className={`relative w-full bg-[#090A0D] rounded-2xl border border-white/[0.08] border-t-[2.5px] transition-colors duration-200 shadow-[0_28px_72px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.06)] p-4 sm:p-5 overflow-hidden flex flex-col gap-3 sm:gap-3.5 ${modeTheme.topBorder}`}
      >
        {isSuccess && (
          <FormalVerificationOverlay
            variant="dark"
            title="Login Successful"
            subtitle={successSubtitle || modeTheme.successLabel}
          />
        )}

        {/* Mode Switcher Tabs (User / STL / Admin) */}
        <div
          className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center p-1 bg-[#030305] border border-white/[0.07] rounded-xl gap-1 shadow-[inset_0_1px_4px_rgba(0,0,0,0.8)]"
          role="tablist"
          aria-label="Select portal mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={loginMode === 'user'}
            onClick={() => switchMode('user')}
            className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap ${
              loginMode === 'user'
                ? modeTheme.tabActive
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <UserIcon size={13} className="shrink-0" />
            <span>User</span>
          </button>

          <span className="w-px h-5 bg-white/[0.12] shrink-0" aria-hidden="true" />

          <button
            type="button"
            role="tab"
            aria-selected={loginMode === 'stl'}
            onClick={() => switchMode('stl')}
            className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap ${
              loginMode === 'stl'
                ? modeTheme.tabActive
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <ClipboardList size={13} className="shrink-0" />
            <span>STL</span>
          </button>

          <span className="w-px h-5 bg-white/[0.12] shrink-0" aria-hidden="true" />

          <button
            type="button"
            role="tab"
            aria-selected={loginMode === 'admin'}
            onClick={() => switchMode('admin')}
            className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap ${
              loginMode === 'admin'
                ? modeTheme.tabActive
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <ShieldCheck size={13} className="shrink-0" />
            <span>Admin</span>
          </button>
        </div>

        {/* Unified Calculator-Style PIN Form for User, STL & Admin */}
        <form onSubmit={handleAuth} className="flex flex-col gap-3.5">
          <div className="text-center">
            <h2 className="text-[15px] font-semibold text-white tracking-tight">
              {modeTheme.title}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">{modeTheme.desc}</p>
          </div>

          {/* Crisp Recessed Black PIN Indicator Slots */}
          <div
            className={`flex justify-center items-center gap-2 py-0.5 ${
              error ? 'animate-formal-shake' : ''
            }`}
          >
            {Array.from({ length: Math.max(expectedLength, pin.length) }).map((_, idx) => {
              const isFilled = idx < pin.length;
              const isCurrent = idx === pin.length;
              const compactSlots = Math.max(expectedLength, pin.length) >= 7;
              return (
                <div
                  key={idx}
                  className={`${compactSlots ? 'w-8 h-10' : 'w-10 h-11'} rounded-xl flex items-center justify-center transition-all duration-150 border-[1.5px] ${
                    isSuccess
                      ? 'border-emerald-400 bg-emerald-500/20'
                      : error
                      ? 'border-rose-500 bg-rose-500/15'
                      : isFilled
                      ? modeTheme.slotFilled
                      : isCurrent
                      ? modeTheme.slotCurrent
                      : 'border-white/[0.09] bg-[#040406] shadow-[inset_0_1px_4px_rgba(0,0,0,0.8)]'
                  }`}
                >
                  {isFilled && (
                    <span
                      className={`w-2.5 h-2.5 rounded-full transition-transform duration-150 ${
                        isSuccess
                          ? 'bg-emerald-400'
                          : error
                          ? 'bg-rose-400'
                          : modeTheme.dotFilled
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Feedback Line */}
          <div className="min-h-[18px] flex items-center justify-center text-center px-1">
            {error && errorMessage ? (
              <p className="text-rose-400 text-xs font-medium leading-tight">{errorMessage}</p>
            ) : biometricMessage ? (
              <p className="text-amber-300 text-xs font-medium leading-tight">
                {biometricMessage}
              </p>
            ) : submitting ? (
              <p className="text-zinc-300 text-xs font-medium">Verifying PIN...</p>
            ) : isSuccess ? (
              <p className="text-emerald-400 text-xs font-semibold">Access granted.</p>
            ) : (
              <p className="text-zinc-500 text-[11.5px]">
                {hasLocalPasskey
                  ? 'Enter PIN or tap Fingerprint to continue'
                  : 'Use the keypad or your keyboard'}
              </p>
            )}
          </div>

          {/* Tactile Onyx Calculator-Style Numeric Keypad with Layered Shadows */}
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                disabled={isSuccess || submitting}
                onClick={() => handleKeypadPress(num.toString())}
                className="h-[46px] sm:h-[50px] bg-[#12141A] hover:bg-[#191C24] active:bg-[#0D0F14] active:translate-y-[1.5px] active:shadow-[0_1px_3px_rgba(0,0,0,0.85),inset_0_1px_3px_rgba(0,0,0,0.75)] disabled:opacity-40 border border-white/[0.08] shadow-[0_6px_14px_rgba(0,0,0,0.65),0_2px_0_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.08)] rounded-xl font-mono tabular-nums font-semibold text-lg text-white transition-all duration-100 flex items-center justify-center"
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              disabled={isSuccess || submitting || pin.length === 0}
              onClick={() => handleKeypadPress('clear')}
              className="h-[46px] sm:h-[50px] bg-[#0B0C10] hover:bg-[#12141A] active:translate-y-[1.5px] active:shadow-[0_1px_3px_rgba(0,0,0,0.8)] disabled:opacity-30 border border-white/[0.07] shadow-[0_5px_12px_rgba(0,0,0,0.58),0_2px_0_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.04)] rounded-xl font-semibold text-xs text-zinc-400 hover:text-white transition-all duration-100 flex items-center justify-center"
            >
              Clear
            </button>

            <button
              type="button"
              disabled={isSuccess || submitting}
              onClick={() => handleKeypadPress('0')}
              className="h-[46px] sm:h-[50px] bg-[#12141A] hover:bg-[#191C24] active:bg-[#0D0F14] active:translate-y-[1.5px] active:shadow-[0_1px_3px_rgba(0,0,0,0.85),inset_0_1px_3px_rgba(0,0,0,0.75)] disabled:opacity-40 border border-white/[0.08] shadow-[0_6px_14px_rgba(0,0,0,0.65),0_2px_0_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.08)] rounded-xl font-mono tabular-nums font-semibold text-lg text-white transition-all duration-100 flex items-center justify-center"
            >
              0
            </button>

            <button
              type="button"
              disabled={isSuccess || submitting || pin.length === 0}
              onClick={() => handleKeypadPress('del')}
              className="h-[46px] sm:h-[50px] bg-[#120C0F] hover:bg-rose-500/15 active:translate-y-[1.5px] active:shadow-[0_1px_3px_rgba(0,0,0,0.8)] disabled:opacity-30 border border-rose-500/20 shadow-[0_5px_12px_rgba(0,0,0,0.58),0_2px_0_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.04)] rounded-xl text-rose-400 hover:text-rose-300 transition-all duration-100 flex items-center justify-center"
              aria-label="Backspace"
            >
              <Delete size={18} />
            </button>
          </div>

          {/* Primary Sign-In Action & Refined Biometric Button */}
          <div className="flex items-center gap-2.5 pt-0.5">
            <button
              type="submit"
              disabled={!pin || isSuccess || submitting}
              className={`flex-1 h-11 sm:h-12 rounded-xl font-semibold text-xs tracking-wide transition-all duration-150 flex justify-center items-center gap-2 disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap ${modeTheme.cta}`}
            >
              {submitting ? (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              ) : (
                <CheckCircle2 size={15} />
              )}
              <span>{modeTheme.ctaLabel}</span>
            </button>

            {biometricSupported && loginMode !== 'stl' && (
              <button
                type="button"
                onClick={handleFingerprintLogin}
                disabled={isSuccess || biometricLoading || submitting}
                title={
                  hasLocalPasskey
                    ? loginMode === 'admin'
                      ? 'Unlock Admin Console with Fingerprint'
                      : 'Sign in directly with Fingerprint'
                    : 'Fingerprint Login'
                }
                aria-label="Sign in with Fingerprint"
                className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl border transition-all duration-150 flex items-center justify-center shrink-0 disabled:opacity-40 active:translate-y-[1px] ${
                  hasLocalPasskey
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/50 text-emerald-300 shadow-[0_6px_18px_rgba(16,185,129,0.22),inset_0_1px_0_rgba(255,255,255,0.1)]'
                    : 'bg-[#12141A] hover:bg-[#191C24] border-white/[0.1] text-zinc-200 hover:text-white shadow-[0_6px_14px_rgba(0,0,0,0.65),0_2px_0_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)]'
                }`}
              >
                {hasLocalPasskey && !biometricLoading && (
                  <span
                    className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.95)]"
                    aria-hidden="true"
                  />
                )}
                {biometricLoading ? (
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Fingerprint size={21} strokeWidth={1.9} />
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
