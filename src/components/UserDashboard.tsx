import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Bell,
  CheckCircle2,
  ChevronRight,
  Delete,
  Download,
  FileText,
  Fingerprint,
  History as HistoryIcon,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  collection,
  db,
  deleteDoc,
  doc,
  handleFirestoreError,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from '../lib/firebase';
import { AppDownloadItem, FakeInvoice1Data, FakeInvoice2Data, RequestData, TeamMember, UserProfile } from '../types';
import {
  getMemberLocalCredential,
  isBiometricSupported,
  registerBiometricCredential,
  removeLocalBiometricCredential,
} from '../utils/biometrics';
import { TRANSLATIONS } from '../constants';
import { FormalVerificationOverlay } from './FormalLoader';
import { MemberDesignBadge } from './MemberDesignBadge';
import { PWAInstallButton } from './PWAInstallModal';
import {
  InvoiceReceiptModal,
  PostBookingSuccessModal,
  SeatBookingModal,
  SureShotInvoiceModal,
  SureShotPreBookingModal,
  WithdrawModal,
} from './BookingModals';
import {
  FakeBookingDisclaimerModal,
  FakeInvoice1FormModal,
  FakeInvoice1Modal,
  FakeInvoice2FormModal,
  FakeInvoice2Modal,
} from './FakeBookingModals';
import { HistoryModal } from './HistoryModal';
import { formatMeetingLabel, LeadNameModal } from './LeadModals';
import { AppDownloadsModal } from './AppDownloadsModal';
import { getTimestampMs } from '../utils/helpers';

export function UserDashboard({
  user,
  onLogout,
  onAdminClick,
  isAdminSession,
  appLogoUrl,
  isPWAInstalled,
  onOpenPWAInstall,
  autoUnlockMemberId,
  onClearAutoUnlock,
  appDownloads = [],
  downloadRedDot = false,
  leadSubmissionEnabled = true,
  persistedMemberId = null,
  onActiveMemberChange,
  alertsReady = false,
  onOpenPermissions,
}: {
  user: UserProfile | null;
  onLogout: () => void;
  onAdminClick: () => void;
  isAdminSession: boolean;
  appLogoUrl?: string;
  isPWAInstalled: boolean;
  onOpenPWAInstall: () => void;
  autoUnlockMemberId?: string | null;
  onClearAutoUnlock?: () => void;
  appDownloads?: AppDownloadItem[];
  downloadRedDot?: boolean;
  leadSubmissionEnabled?: boolean;
  persistedMemberId?: string | null;
  onActiveMemberChange?: (member: TeamMember | null) => void;
  alertsReady?: boolean;
  onOpenPermissions?: () => void;
}) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [pinTargetMember, setPinTargetMember] = useState<TeamMember | null>(null);
  const [memberPinInput, setMemberPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [memberPinSuccess, setMemberPinSuccess] = useState(false);
  const [activeMember, setActiveMember] = useState<TeamMember | null>(null);
  const [showOptionModal, setShowOptionModal] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricFeedback, setBiometricFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [activeModal, setActiveModal] = useState<
    | 'none'
    | 'withdraw'
    | 'seat_booking'
    | 'sure_shot'
    | 'sure_shot_invoice'
    | 'history'
    | 'post_booking'
    | 'invoice'
    | 'fake_disclaimer'
    | 'fake_form_1'
    | 'fake_form_2'
    | 'fake_invoice_1'
    | 'fake_invoice_2'
    | 'lead_name'
    | 'downloads'
  >('none');

  const [fakeInvoice1Data, setFakeInvoice1Data] = useState<FakeInvoice1Data | null>(null);
  const [fakeInvoice2Data, setFakeInvoice2Data] = useState<FakeInvoice2Data | null>(null);
  const [latestBooking, setLatestBooking] = useState<RequestData | null>(null);
  const [latestSureShot, setLatestSureShot] = useState<RequestData | null>(null);
  const [history, setHistory] = useState<RequestData[]>([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'leader' | 'trainer'>('leader');

  // Auto-purge sure_shot pre-bookings older than 6 hours
  useEffect(() => {
    const purgeExpired = async () => {
      const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
      const now = Date.now();
      for (const req of history) {
        if (req.type === 'sure_shot') {
          const createdMs = getTimestampMs(req.createdAt);
          if (now - createdMs >= SIX_HOURS_MS) {
            try {
              await deleteDoc(doc(db, 'requests', req.id));
            } catch (err) {
              console.error('Failed to auto-purge expired sure shot:', err);
            }
          }
        }
      }
    };
    purgeExpired();
    const interval = setInterval(purgeExpired, 15000);
    return () => clearInterval(interval);
  }, [history]);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'teamMembers'),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember));
        setMembers(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'teamMembers')
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (autoUnlockMemberId && members.length > 0) {
      const target = members.find((m) => m.id === autoUnlockMemberId);
      if (target) {
        setActiveTab(target.role);
        setActiveMember(target);
        onActiveMemberChange?.(target);
        setBiometricFeedback(null);
        setShowOptionModal(true);
        onClearAutoUnlock?.();
      }
    }
  }, [autoUnlockMemberId, members, onClearAutoUnlock]);

  // Restore persisted member login automatically on app restart without auto-opening modal
  useEffect(() => {
    if (!autoUnlockMemberId && !activeMember && persistedMemberId && members.length > 0) {
      const restored = members.find((m) => m.id === persistedMemberId);
      if (restored) {
        setActiveTab(restored.role);
        setActiveMember(restored);
        onActiveMemberChange?.(restored);
      }
    }
  }, [persistedMemberId, members, autoUnlockMemberId]);

  useEffect(() => {
    if (activeMember) {
      const latest = members.find((m) => m.id === activeMember.id);
      if (latest) {
        setActiveMember(latest);
        onActiveMemberChange?.(latest);
      }
    }
  }, [members]);

  useEffect(() => {
    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const allReqs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setHistory(allReqs);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'requests')
    );
    return () => unsubscribe();
  }, []);

  const handleMemberClick = (member: TeamMember) => {
    setPinTargetMember(member);
    setMemberPinInput('');
    setPinError(false);
    setMemberPinSuccess(false);
  };

  const handleVerifyMemberPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTargetMember || memberPinSuccess) return;

    const expectedPin = pinTargetMember.pin || '1234';
    if (memberPinInput === expectedPin) {
      setMemberPinSuccess(true);
      setTimeout(() => {
        setActiveMember(pinTargetMember);
        onActiveMemberChange?.(pinTargetMember);
        setPinTargetMember(null);
        setMemberPinSuccess(false);
        setShowOptionModal(true);
      }, 720);
    } else {
      setPinError(true);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate([40, 60, 40]);
        } catch {
          // ignore
        }
      }
      setTimeout(() => {
        setMemberPinInput('');
        setPinError(false);
      }, 1000);
    }
  };

  const handleKeypadPress = (val: string) => {
    if (!pinTargetMember || memberPinSuccess) return;
    if (val === 'del') {
      setMemberPinInput((prev) => prev.slice(0, -1));
      setPinError(false);
    } else if (val === 'clear') {
      setMemberPinInput('');
      setPinError(false);
    } else if (memberPinInput.length < 8) {
      const newPin = memberPinInput + val;
      setMemberPinInput(newPin);
      setPinError(false);

      const expectedPin = pinTargetMember.pin || '1234';
      if (newPin === expectedPin) {
        setMemberPinSuccess(true);
        setTimeout(() => {
          setActiveMember(pinTargetMember);
          onActiveMemberChange?.(pinTargetMember);
          setPinTargetMember(null);
          setMemberPinSuccess(false);
          setShowOptionModal(true);
        }, 720);
      } else if (newPin.length >= expectedPin.length) {
        setPinError(true);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate([40, 60, 40]);
          } catch {
            // ignore
          }
        }
        setTimeout(() => {
          setMemberPinInput('');
          setPinError(false);
        }, 1000);
      }
    }
  };

  const handleEnableMemberFingerprint = async () => {
    if (!activeMember || biometricLoading) return;
    setBiometricLoading(true);
    setBiometricFeedback(null);
    try {
      const cred = await registerBiometricCredential({
        targetType: 'member',
        memberId: activeMember.id,
        memberName: activeMember.name,
        memberRole: activeMember.role,
      });
      await updateDoc(doc(db, 'teamMembers', activeMember.id), {
        fingerprintEnabled: true,
        fingerprintCredentialId: cred.credentialId,
        fingerprintDevice: cred.deviceLabel,
        fingerprintSetupAt: serverTimestamp(),
      });
      setActiveMember((prev) =>
        prev
          ? {
              ...prev,
              fingerprintEnabled: true,
              fingerprintCredentialId: cred.credentialId,
              fingerprintDevice: cred.deviceLabel,
            }
          : prev
      );
      setBiometricFeedback({
        type: 'success',
        text: 'Fingerprint lock enabled for direct login.',
      });
    } catch (err: any) {
      setBiometricFeedback({
        type: 'error',
        text: err?.message || 'Unable to set up fingerprint lock.',
      });
    } finally {
      setBiometricLoading(false);
    }
  };

  const handleRemoveMemberFingerprint = async () => {
    if (!activeMember || biometricLoading) return;
    setBiometricLoading(true);
    setBiometricFeedback(null);
    try {
      removeLocalBiometricCredential('member', activeMember.id);
      await updateDoc(doc(db, 'teamMembers', activeMember.id), {
        fingerprintEnabled: false,
        fingerprintCredentialId: '',
        fingerprintDevice: '',
        fingerprintSetupAt: null,
      });
      setActiveMember((prev) =>
        prev
          ? {
              ...prev,
              fingerprintEnabled: false,
              fingerprintCredentialId: '',
              fingerprintDevice: '',
            }
          : prev
      );
      setBiometricFeedback({
        type: 'success',
        text: 'Fingerprint lock removed from this ID.',
      });
    } catch (err: any) {
      setBiometricFeedback({
        type: 'error',
        text: err?.message || 'Failed to remove fingerprint lock.',
      });
    } finally {
      setBiometricLoading(false);
    }
  };

  const filteredMembers = members.filter(
    (m) => m.role === activeTab && m.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col gap-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#111216] border border-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
            {appLogoUrl ? (
              <img src={appLogoUrl} alt="Unity Earning" className="w-full h-full object-cover rounded-full" />
            ) : (
              <TrendingUp size={18} className="text-zinc-200" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
              {TRANSLATIONS.TITLE}
            </h2>
            <p className="text-[11px] text-zinc-500 hidden sm:block">
              Select a member profile to submit requests or view records
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenPermissions && (
            <button
              type="button"
              onClick={onOpenPermissions}
              className={`min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border rounded-xl transition-colors flex items-center gap-1.5 text-xs font-medium ${
                alertsReady
                  ? 'border-emerald-500/30 text-emerald-400'
                  : 'border-amber-500/35 text-amber-300'
              }`}
              title="Notification & Background Permissions"
              aria-label="Notification and Background Permissions"
            >
              <Bell size={15} />
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  alertsReady ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </button>
          )}
          <PWAInstallButton isInstalled={isPWAInstalled} onClick={onOpenPWAInstall} />
          {isAdminSession && (
            <button
              type="button"
              onClick={onAdminClick}
              className="min-h-[40px] px-3 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-indigo-400 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-medium"
              title="Switch to Admin Panel"
            >
              <ShieldCheck size={16} />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors text-zinc-300 hover:text-white flex items-center gap-1.5 text-xs font-medium"
            title="Sign Out"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Role Tabs + Search Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="grid grid-cols-2 bg-[#111216] p-1 rounded-xl border border-zinc-800 sm:w-80 shrink-0 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('leader')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'leader'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {TRANSLATIONS.TEAM_LEADER}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trainer')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'trainer'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {TRANSLATIONS.TEAM_TRAINER}
          </button>
        </div>

        <div className="relative flex-1">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            size={16}
          />
          <input
            type="text"
            placeholder={TRANSLATIONS.SEARCH}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full min-h-[48px] bg-[#111216] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* Signed-in Active Account Bar */}
      {activeMember && (
        <div className="bg-[#111216] border border-emerald-500/25 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <MemberDesignBadge name={activeMember.name} role={activeMember.role} size="md" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider">
                Signed In Account
              </p>
              <h3 className="text-sm font-bold text-white truncate">{activeMember.name}</h3>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setBiometricFeedback(null);
                setShowOptionModal(true);
              }}
              className="min-h-[38px] px-3.5 py-2 bg-white hover:bg-zinc-200 text-zinc-950 rounded-lg text-xs font-semibold transition-colors"
            >
              Open Menu
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMember(null);
                onActiveMemberChange?.(null);
              }}
              className="min-h-[38px] px-3 py-2 bg-[#09090b] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg text-xs font-medium transition-colors"
            >
              Switch ID
            </button>
          </div>
        </div>
      )}

      {/* Member Directory Grid */}
      <div className="flex-1">
        {filteredMembers.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredMembers.map((member, idx) => (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  if (activeMember?.id === member.id) {
                    setBiometricFeedback(null);
                    setShowOptionModal(true);
                  } else {
                    handleMemberClick(member);
                  }
                }}
                className={`bg-[#111216] hover:bg-[#181a20] p-4 rounded-xl border text-left flex items-center justify-between transition-colors group ${
                  activeMember?.id === member.id
                    ? 'border-emerald-500/40'
                    : 'border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <MemberDesignBadge
                    name={member.name}
                    role={member.role}
                    size="md"
                    colorIndex={idx}
                  />
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-white truncate">{member.name}</h3>
                    <p className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1.5">
                      {member.fingerprintEnabled ? (
                        <>
                          <Fingerprint size={12} className="text-emerald-400 shrink-0" />
                          <span className="text-emerald-400/90">Fingerprint Added</span>
                        </>
                      ) : (
                        <span>PIN Access Required</span>
                      )}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="text-zinc-600 group-hover:text-zinc-300 transition-colors shrink-0 ml-2"
                  size={18}
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-[#111216] border border-zinc-800 rounded-xl text-zinc-500 space-y-2">
            <Users size={36} className="mx-auto opacity-30" />
            <p className="text-sm font-medium text-zinc-300">No members found</p>
            <p className="text-xs text-zinc-500">
              Try adjusting your search or switching role tabs.
            </p>
          </div>
        )}
      </div>

      {/* Member PIN Verification Modal */}
      {pinTargetMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => !memberPinSuccess && setPinTargetMember(null)}
            className="fixed inset-0 bg-black/80"
            aria-hidden="true"
          />
          <div className="relative w-full max-w-sm bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 z-10 overflow-hidden animate-modal-in">
            {memberPinSuccess && (
              <FormalVerificationOverlay
                title="Access Verified"
                subtitle={`Opening ${pinTargetMember.name}'s workspace...`}
              />
            )}

            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2 text-zinc-400">
                <Lock size={15} />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Account Verification
                </span>
              </div>
              <button
                type="button"
                onClick={() => !memberPinSuccess && setPinTargetMember(null)}
                className="p-1.5 text-zinc-500 hover:text-white rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center gap-3 mb-4 bg-[#09090b] p-3 rounded-xl border border-zinc-800">
              <MemberDesignBadge
                name={pinTargetMember.name}
                role={pinTargetMember.role}
                size="md"
              />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white truncate">
                  {pinTargetMember.name}
                </h3>
                <p className="text-xs text-zinc-400">Enter member PIN to continue</p>
              </div>
            </div>

            <form onSubmit={handleVerifyMemberPin} className="space-y-3.5">
              <div className="flex justify-center items-center gap-2 py-1">
                {Array.from({ length: (pinTargetMember.pin || '1234').length }).map((_, idx) => {
                  const isFilled = idx < memberPinInput.length;
                  const isCurrent = idx === memberPinInput.length;
                  return (
                    <div
                      key={idx}
                      className={`w-10 h-11 rounded-xl flex items-center justify-center transition-colors border ${
                        memberPinSuccess
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : pinError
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
                            memberPinSuccess
                              ? 'bg-emerald-400'
                              : pinError
                              ? 'bg-rose-400'
                              : 'bg-white'
                          }`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="h-4 flex items-center justify-center">
                {pinError ? (
                  <p className="text-rose-400 text-xs font-medium">
                    Incorrect PIN. Please try again.
                  </p>
                ) : memberPinSuccess ? (
                  <p className="text-emerald-400 text-xs font-medium">PIN verified</p>
                ) : (
                  <p className="text-zinc-500 text-xs">
                    Enter {(pinTargetMember.pin || '1234').length}-digit member code
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={memberPinSuccess}
                    onClick={() => handleKeypadPress(num.toString())}
                    className="h-11 bg-[#181a20] hover:bg-[#22252e] active:bg-zinc-700 disabled:opacity-50 border border-zinc-800 rounded-xl font-mono tabular-nums font-semibold text-xl text-white transition-colors flex items-center justify-center"
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={memberPinSuccess}
                  onClick={() => setPinTargetMember(null)}
                  className="h-11 bg-[#09090b] hover:bg-[#181a20] border border-zinc-800 rounded-xl text-xs font-semibold tracking-wider text-zinc-400 hover:text-white transition-colors uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={memberPinSuccess}
                  onClick={() => handleKeypadPress('0')}
                  className="h-11 bg-[#181a20] hover:bg-[#22252e] active:bg-zinc-700 disabled:opacity-50 border border-zinc-800 rounded-xl font-mono tabular-nums font-semibold text-xl text-white transition-colors flex items-center justify-center"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={memberPinSuccess || memberPinInput.length === 0}
                  onClick={() => handleKeypadPress('del')}
                  className="h-11 bg-[#09090b] hover:bg-[#181a20] disabled:opacity-35 border border-zinc-800 rounded-xl text-rose-400 hover:text-rose-300 flex items-center justify-center transition-colors"
                  aria-label="Backspace"
                >
                  <Delete size={19} />
                </button>
              </div>

              <button
                type="submit"
                disabled={!memberPinInput || memberPinSuccess}
                className="w-full min-h-[44px] py-2.5 bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={16} />
                <span>Verify & Continue</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Full-Screen Member Action & Fingerprint Workspace */}
      {showOptionModal && activeMember && (
        <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
          {/* Sticky Top Bar */}
          <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
            <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowOptionModal(false)}
                  className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
                  aria-label="Back to member list"
                >
                  <ArrowLeft size={16} />
                  <span className="hidden sm:inline">Back</span>
                </button>
                <MemberDesignBadge name={activeMember.name} role={activeMember.role} size="sm" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-zinc-400 truncate">
                    {activeMember.role === 'leader' ? 'Team Leader' : 'Team Trainer'}
                  </p>
                  <h2 className="text-sm sm:text-base font-bold text-white truncate">
                    {activeMember.name}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('downloads');
                  }}
                  className="relative min-h-[40px] min-w-[40px] px-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-white rounded-xl transition-colors flex items-center justify-center gap-1.5 text-xs font-medium"
                  title="Downloads & Install"
                  aria-label="Open downloads"
                >
                  <Download size={16} />
                  <span className="hidden sm:inline">Downloads</span>
                  {downloadRedDot && (
                    <span
                      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#09090b]"
                      aria-hidden="true"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveMember(null);
                    onActiveMemberChange?.(null);
                  }}
                  className="min-h-[40px] px-3 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-medium transition-colors"
                >
                  Switch ID
                </button>
              </div>
            </div>
          </header>

          {/* Main Full-Screen Content */}
          <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
            {/* Formal Executive Identity & Fingerprint Lock Section */}
            {(() => {
              const localCred = getMemberLocalCredential(activeMember.id);
              const isLocallyActive = Boolean(activeMember.fingerprintEnabled && localCred);
              const isRemoteActive = Boolean(activeMember.fingerprintEnabled && !localCred);
              const supported = isBiometricSupported();

              return (
                <section className="bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <MemberDesignBadge
                        name={activeMember.name}
                        role={activeMember.role}
                        size="xl"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-400">
                          {activeMember.role === 'leader' ? 'Team Leader Profile' : 'Team Trainer Profile'}
                        </p>
                        <h3 className="text-lg sm:text-xl font-bold text-white truncate mt-0.5">
                          {activeMember.name}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
                          <Fingerprint
                            size={14}
                            className={isLocallyActive ? 'text-emerald-400 shrink-0' : 'text-zinc-400 shrink-0'}
                          />
                          <span>
                            {isLocallyActive
                              ? `Fingerprint Active · ${localCred?.deviceLabel || 'This Device'}`
                              : isRemoteActive
                              ? `Fingerprint Active on ${activeMember.fingerprintDevice || 'Another Device'}`
                              : 'Fingerprint Lock Not Configured'}
                          </span>
                        </p>
                      </div>
                    </div>

                    {supported && (
                      <div className="shrink-0">
                        {isLocallyActive ? (
                          <button
                            type="button"
                            onClick={handleRemoveMemberFingerprint}
                            disabled={biometricLoading}
                            className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            {biometricLoading ? 'Updating...' : 'Remove Fingerprint'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleEnableMemberFingerprint}
                            disabled={biometricLoading}
                            className="w-full sm:w-auto min-h-[44px] px-5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                          >
                            <Fingerprint size={15} />
                            <span>
                              {biometricLoading
                                ? 'Scanning...'
                                : isRemoteActive
                                ? 'Bind Fingerprint Here'
                                : 'Enable Fingerprint Lock'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {!supported && (
                    <p className="text-xs text-zinc-500 border-t border-zinc-800 pt-3">
                      Biometric fingerprint authentication is unavailable on this browser.
                    </p>
                  )}

                  {biometricFeedback && (
                    <div
                      className={`text-xs font-medium px-3.5 py-2.5 rounded-xl border ${
                        biometricFeedback.type === 'success'
                          ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                          : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
                      }`}
                    >
                      {biometricFeedback.text}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* Workspace Actions Grid */}
            <section className="space-y-3">
              <h4 className="text-xs font-semibold text-zinc-400 px-1">
                Available Services &amp; Actions
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('withdraw');
                  }}
                  className="w-full min-h-[84px] p-4 sm:p-5 bg-[#111216] hover:bg-[#181a20] border border-zinc-800 hover:border-zinc-700 rounded-2xl text-left flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-xl bg-[#09090b] border border-zinc-800 text-indigo-400 flex items-center justify-center shrink-0">
                      <Banknote size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h5 className="font-semibold text-white text-sm sm:text-base truncate">
                        Withdraw Request
                      </h5>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        Submit a payout request
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-zinc-600 group-hover:text-zinc-300 shrink-0 ml-2"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('seat_booking');
                  }}
                  className="w-full min-h-[84px] p-4 sm:p-5 bg-[#111216] hover:bg-[#181a20] border border-zinc-800 hover:border-zinc-700 rounded-2xl text-left flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-xl bg-[#09090b] border border-zinc-800 text-cyan-400 flex items-center justify-center shrink-0">
                      <Sparkles size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h5 className="font-semibold text-white text-sm sm:text-base truncate">
                        Seat Booking
                      </h5>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        Submit seat allocation form
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-zinc-600 group-hover:text-zinc-300 shrink-0 ml-2"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('sure_shot');
                  }}
                  className="w-full min-h-[84px] p-4 sm:p-5 bg-[#111216] hover:bg-[#181a20] border border-zinc-800 hover:border-zinc-700 rounded-2xl text-left flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-xl bg-[#09090b] border border-zinc-800 text-amber-400 flex items-center justify-center shrink-0">
                      <Zap size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h5 className="font-semibold text-white text-sm sm:text-base truncate">
                        Sure Shot Pre-Booking
                      </h5>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        6-hour reservation with 20-minute lock
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-zinc-600 group-hover:text-zinc-300 shrink-0 ml-2"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('history');
                  }}
                  className="w-full min-h-[84px] p-4 sm:p-5 bg-[#111216] hover:bg-[#181a20] border border-zinc-800 hover:border-zinc-700 rounded-2xl text-left flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-xl bg-[#09090b] border border-zinc-800 text-emerald-400 flex items-center justify-center shrink-0">
                      <HistoryIcon size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h5 className="font-semibold text-white text-sm sm:text-base truncate">
                        My History
                      </h5>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        View submitted requests and receipts
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-zinc-600 group-hover:text-zinc-300 shrink-0 ml-2"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('lead_name');
                  }}
                  className="w-full min-h-[84px] p-4 sm:p-5 bg-[#111216] hover:bg-[#181a20] border border-zinc-800 hover:border-zinc-700 rounded-2xl text-left flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-11 h-11 rounded-xl bg-[#09090b] border border-zinc-800 flex items-center justify-center shrink-0 ${
                        leadSubmissionEnabled ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {leadSubmissionEnabled ? <UserPlus size={20} /> : <Lock size={19} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h5 className="font-semibold text-white text-sm sm:text-base truncate">
                        Lead Name
                      </h5>
                      <p
                        className={`text-xs truncate mt-0.5 ${
                          leadSubmissionEnabled ? 'text-zinc-400' : 'text-rose-400/90'
                        }`}
                      >
                        {leadSubmissionEnabled
                          ? activeMember.defaultMeeting
                            ? `${formatMeetingLabel(activeMember.defaultMeeting)} · Up to 6 leads`
                            : 'Select meeting & submit up to 6 leads'
                          : 'Currently disabled by Admin'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-zinc-600 group-hover:text-zinc-300 shrink-0 ml-2"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('fake_disclaimer');
                  }}
                  className="w-full min-h-[84px] p-4 sm:p-5 bg-[#111216] hover:bg-[#181a20] border border-zinc-800 hover:border-zinc-700 rounded-2xl text-left flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-xl bg-[#09090b] border border-zinc-800 text-zinc-300 flex items-center justify-center shrink-0">
                      <FileText size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h5 className="font-semibold text-white text-sm sm:text-base truncate">
                          Demo Seat Receipt
                        </h5>
                        <span className="text-[11px] font-medium text-zinc-400">· Preview</span>
                      </div>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        Generate local PNG receipt previews
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-zinc-600 group-hover:text-zinc-300 shrink-0 ml-2"
                  />
                </button>
              </div>
            </section>
          </main>
        </div>
      )}

      {/* Full-Screen Active Workflow Views */}
      {activeModal === 'sure_shot' && activeMember && (
        <SureShotPreBookingModal
          member={activeMember}
          sender={user}
          history={history}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onSuccessSubmitted={(req) => {
            setLatestSureShot(req);
            setActiveModal('sure_shot_invoice');
          }}
          onOpenHistory={() => setActiveModal('history')}
        />
      )}
      {activeModal === 'sure_shot_invoice' && latestSureShot && (
        <SureShotInvoiceModal
          booking={latestSureShot}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onOpenHistory={() => setActiveModal('history')}
        />
      )}
      {activeModal === 'seat_booking' && activeMember && (
        <SeatBookingModal
          member={activeMember}
          sender={user}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onSuccessSubmitted={(req) => {
            setLatestBooking(req);
            setActiveModal('post_booking');
          }}
          onOpenHistory={() => setActiveModal('history')}
        />
      )}
      {activeModal === 'post_booking' && latestBooking && (
        <PostBookingSuccessModal
          booking={latestBooking}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onViewInvoice={() => setActiveModal('invoice')}
          onViewHistory={() => setActiveModal('history')}
        />
      )}
      {activeModal === 'invoice' && latestBooking && (
        <InvoiceReceiptModal
          booking={latestBooking}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'withdraw' && activeMember && (
        <WithdrawModal
          member={activeMember}
          sender={user}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onOpenHistory={() => setActiveModal('history')}
        />
      )}
      {activeModal === 'history' && (
        <HistoryModal
          user={user}
          activeMember={activeMember}
          history={history}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onSelectInvoice={(req) => {
            setLatestBooking(req);
            setActiveModal('invoice');
          }}
          onSelectSureShotInvoice={(req) => {
            setLatestSureShot(req);
            setActiveModal('sure_shot_invoice');
          }}
        />
      )}

      {/* Demo Receipt Views */}
      {activeModal === 'fake_disclaimer' && (
        <FakeBookingDisclaimerModal
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onSelectInvoice1={() => setActiveModal('fake_form_1')}
          onSelectInvoice2={() => setActiveModal('fake_form_2')}
        />
      )}
      {activeModal === 'fake_form_1' && (
        <FakeInvoice1FormModal
          defaultCounselor={activeMember?.name || user?.name || 'Unity Counselor'}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onBack={() => setActiveModal('fake_disclaimer')}
          onSubmit={(data) => {
            setFakeInvoice1Data(data);
            setActiveModal('fake_invoice_1');
          }}
        />
      )}
      {activeModal === 'fake_form_2' && (
        <FakeInvoice2FormModal
          defaultCounselor={activeMember?.name || user?.name || 'Unity Counselor'}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onBack={() => setActiveModal('fake_disclaimer')}
          onSubmit={(data) => {
            setFakeInvoice2Data(data);
            setActiveModal('fake_invoice_2');
          }}
        />
      )}
      {activeModal === 'fake_invoice_1' && fakeInvoice1Data && (
        <FakeInvoice1Modal
          data={fakeInvoice1Data}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onBackToOptions={() => setActiveModal('fake_disclaimer')}
        />
      )}
      {activeModal === 'fake_invoice_2' && fakeInvoice2Data && (
        <FakeInvoice2Modal
          data={fakeInvoice2Data}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onBackToOptions={() => setActiveModal('fake_disclaimer')}
        />
      )}
      {activeModal === 'lead_name' && activeMember && (
        <LeadNameModal
          member={activeMember}
          enabled={leadSubmissionEnabled}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
          onMeetingSaved={(meeting) => {
            setActiveMember((prev) =>
              prev ? { ...prev, defaultMeeting: meeting } : prev
            );
          }}
        />
      )}
      {activeModal === 'downloads' && (
        <AppDownloadsModal
          items={appDownloads}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
    </div>
  );
}
