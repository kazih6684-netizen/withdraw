import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  Delete,
  Download,
  ExternalLink,
  Fingerprint,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  db,
  doc,
  handleFirestoreError,
  limit,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from '../lib/firebase';
import { AppDownloadItem, FakeInvoice1Data, FakeInvoice2Data, PortalNotification, RequestData, TeamMember, UserProfile } from '../types';
import {
  getMemberLocalCredential,
  isBiometricSupported,
  registerBiometricCredential,
  removeLocalBiometricCredential,
} from '../utils/biometrics';
import { BRAND_WORDMARK_SRC, TRANSLATIONS } from '../constants';
import { FormalVerificationOverlay } from './FormalLoader';
import { MemberDesignBadge } from './MemberDesignBadge';
import { PWAInstallButton } from './PWAInstallModal';
import {
  InvoiceReceiptModal,
  PostBookingSuccessModal,
  SeatBookingModal,
  SureShotInvoiceModal,
  SureShotPreBookingModal,
  WithdrawInvoiceModal,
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
import {
  DemoReceiptServiceIcon,
  DownloadAppServiceIcon,
  HistoryServiceIcon,
  LeadNameServiceIcon,
  LogoMakerServiceIcon,
  MeetingTimeInvoiceServiceIcon,
  MemberPickingServiceIcon,
  OfferPortfolioServiceIcon,
  PaymentCheckerServiceIcon,
  PremiumWorkServiceIcon,
  RefundRequestServiceIcon,
  RulesServiceIcon,
  SeatBookingServiceIcon,
  SubAdminApplyServiceIcon,
  SureShotServiceIcon,
  WithdrawServiceIcon,
} from './ServiceIcons';
import { compressUploadedImage, getTimestampMs, sanitizeHttpUrl } from '../utils/helpers';
import { playKeypadTone } from '../utils/sound';
import { MeetingTimeInvoiceModal } from './MeetingTimeInvoiceModal';
import { NotificationsModal } from './NotificationsModal';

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
  paymentCheckerUrl = '',
  meetingTimeInvoiceUrl = '',
  premiumWorkUrl = '',
  rulesUrl = '',
  logoMakerUrl = '',
  offerPortfolioUrl = '',
  subAdminApplyUrl = '',
  refundRequestUrl = '',
  persistedMemberId = null,
  onActiveMemberChange,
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
  paymentCheckerUrl?: string;
  meetingTimeInvoiceUrl?: string;
  premiumWorkUrl?: string;
  rulesUrl?: string;
  logoMakerUrl?: string;
  offerPortfolioUrl?: string;
  subAdminApplyUrl?: string;
  refundRequestUrl?: string;
  persistedMemberId?: string | null;
  onActiveMemberChange?: (member: TeamMember | null) => void;
}) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [pinTargetMember, setPinTargetMember] = useState<TeamMember | null>(null);
  const [memberPinInput, setMemberPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [memberPinSuccess, setMemberPinSuccess] = useState(false);
  const [activeMember, setActiveMember] = useState<TeamMember | null>(null);
  const [showOptionModal, setShowOptionModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricFeedback, setBiometricFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [activeModal, setActiveModal] = useState<
    | 'none'
    | 'withdraw'
    | 'withdraw_invoice'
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
    | 'member_picking'
    | 'payment_checker'
    | 'meeting_time_invoice'
    | 'premium_work'
    | 'rules'
    | 'logo_maker'
    | 'offer_portfolio'
    | 'sub_admin_apply'
    | 'refund_request'
  >('none');

  const safePaymentCheckerUrl = sanitizeHttpUrl(paymentCheckerUrl);
  const safePremiumWorkUrl = sanitizeHttpUrl(premiumWorkUrl);
  const safeRulesUrl = sanitizeHttpUrl(rulesUrl);
  const safeLogoMakerUrl = sanitizeHttpUrl(logoMakerUrl);
  const safeOfferPortfolioUrl = sanitizeHttpUrl(offerPortfolioUrl);
  const safeSubAdminApplyUrl = sanitizeHttpUrl(subAdminApplyUrl);
  const safeRefundRequestUrl = sanitizeHttpUrl(refundRequestUrl);

  const [fakeInvoice1Data, setFakeInvoice1Data] = useState<FakeInvoice1Data | null>(null);
  const [fakeInvoice2Data, setFakeInvoice2Data] = useState<FakeInvoice2Data | null>(null);
  const [latestBooking, setLatestBooking] = useState<RequestData | null>(null);
  const [latestSureShot, setLatestSureShot] = useState<RequestData | null>(null);
  const [latestWithdraw, setLatestWithdraw] = useState<RequestData | null>(null);
  const [history, setHistory] = useState<RequestData[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [lastSeenNotificationMs, setLastSeenNotificationMs] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('unity_notifications_last_seen_ms');
      return saved ? Number(saved) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'leader' | 'trainer'>('leader');

  useEffect(() => {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setNotifications(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as PortalNotification))
        );
      },
      (error) => console.error('Failed to listen to notifications:', error)
    );
    return () => unsubscribe();
  }, []);

  const unreadNotificationCount = notifications.filter(
    (n) => getTimestampMs(n.createdAt) > lastSeenNotificationMs
  ).length;

  const handleOpenNotifications = () => {
    setShowNotificationsModal(true);
    const newestMs = notifications.reduce(
      (max, item) => Math.max(max, getTimestampMs(item.createdAt)),
      Date.now()
    );
    setLastSeenNotificationMs(newestMs);
    try {
      localStorage.setItem('unity_notifications_last_seen_ms', String(newestMs));
    } catch {
      // ignore storage errors
    }
  };

  // Expired Sure Shot auto-purge is handled strictly inside the Admin Console.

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
      if (
        latest &&
        (latest.name !== activeMember.name ||
          latest.pin !== activeMember.pin ||
          latest.role !== activeMember.role ||
          (latest.avatar || '') !== (activeMember.avatar || '') ||
          latest.fingerprintEnabled !== activeMember.fingerprintEnabled ||
          latest.defaultMeeting !== activeMember.defaultMeeting)
      ) {
        setActiveMember(latest);
        onActiveMemberChange?.(latest);
      }
    }
  }, [members, activeMember, onActiveMemberChange]);

  useEffect(() => {
    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(250));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const allReqs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setHistory(allReqs);
      },
      (error) => console.error('Failed to listen to requests:', error)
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
      playKeypadTone('success');
      setMemberPinSuccess(true);
      setTimeout(() => {
        setActiveMember(pinTargetMember);
        onActiveMemberChange?.(pinTargetMember);
        setPinTargetMember(null);
        setMemberPinSuccess(false);
        setShowOptionModal(true);
      }, 720);
    } else {
      playKeypadTone('error');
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
      if (memberPinInput.length > 0) playKeypadTone('delete');
      setMemberPinInput((prev) => prev.slice(0, -1));
      setPinError(false);
    } else if (val === 'clear') {
      if (memberPinInput.length > 0) playKeypadTone('clear');
      setMemberPinInput('');
      setPinError(false);
    } else if (memberPinInput.length < 8) {
      playKeypadTone('digit', val);
      const newPin = memberPinInput + val;
      setMemberPinInput(newPin);
      setPinError(false);

      const expectedPin = pinTargetMember.pin || '1234';
      if (newPin === expectedPin) {
        playKeypadTone('success');
        setMemberPinSuccess(true);
        setTimeout(() => {
          setActiveMember(pinTargetMember);
          onActiveMemberChange?.(pinTargetMember);
          setPinTargetMember(null);
          setMemberPinSuccess(false);
          setShowOptionModal(true);
        }, 720);
      } else if (newPin.length >= expectedPin.length) {
        playKeypadTone('error');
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
    <div className="flex-1 flex flex-col gap-3.5">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
        <div className="flex items-center min-w-0">
          <div className="relative w-[158px] sm:w-[196px] h-[40px] sm:h-[46px] px-2 py-0.5 rounded-xl bg-white/[0.04] backdrop-blur-md border border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_18px_rgba(6,182,212,0.1)] overflow-hidden flex items-center justify-center shrink-0">
            {/* Soft breathing ambient aura */}
            <span
              className="pointer-events-none absolute -inset-2 opacity-60 blur-lg animate-brand-aura"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(6,182,212,0.22) 0%, rgba(16,185,129,0.12) 55%, rgba(0,0,0,0) 80%)',
              }}
              aria-hidden="true"
            />
            {/* Top glass highlight hairline */}
            <span
              className="pointer-events-none absolute inset-x-2 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
              aria-hidden="true"
            />
            {/* Official Wordmark */}
            <img
              src={BRAND_WORDMARK_SRC}
              alt="Unity Earning E-Learning Platform"
              className="relative z-10 w-full h-full object-cover object-center mix-blend-lighten select-none pointer-events-none"
              draggable={false}
            />
            {/* Subtle micro-glitch echo */}
            <img
              src={BRAND_WORDMARK_SRC}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 w-full h-full object-cover object-center mix-blend-lighten animate-brand-glitch opacity-0 select-none px-2 py-0.5"
              style={{ filter: 'hue-rotate(16deg) brightness(1.18)' }}
              draggable={false}
            />
            {/* Smooth glassy reflection sweep */}
            <span
              className="pointer-events-none absolute inset-y-0 left-0 z-20 w-12 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-brand-glass"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isAdminSession && (
            <button
              type="button"
              onClick={onAdminClick}
              className="w-[34px] h-[34px] sm:w-auto sm:px-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-indigo-400 rounded-lg transition-colors flex items-center justify-center gap-1.5 text-[11.5px] font-medium shrink-0"
              title="Switch to Admin"
              aria-label="Switch to Admin"
            >
              <ShieldCheck size={14} />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenNotifications}
            className="relative w-[34px] h-[34px] bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors text-zinc-200 hover:text-white flex items-center justify-center shrink-0"
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell size={15} />
            {unreadNotificationCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-bold font-mono tabular-nums flex items-center justify-center ring-2 ring-[#09090b]"
                aria-label={`${unreadNotificationCount} unread notifications`}
              >
                {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
              </span>
            )}
          </button>
          <PWAInstallButton
            isInstalled={isPWAInstalled}
            onClick={onOpenPWAInstall}
            iconOnly
          />
          <button
            type="button"
            onClick={onLogout}
            className="w-[34px] h-[34px] sm:w-auto sm:px-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 text-[11.5px] font-medium shrink-0"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut size={14} />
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
            className="w-full min-h-[48px] bg-[#141720] border-[1.5px] border-zinc-600/65 focus:border-indigo-400 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-400 focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* Signed-in Active Account Bar */}
      {activeMember && (
        <div className="bg-[#121d1b] border-[1.5px] border-emerald-400/70 ring-1 ring-inset ring-emerald-400/15 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <MemberDesignBadge
              name={activeMember.name}
              role={activeMember.role}
              avatarUrl={activeMember.avatar}
              size="md"
            />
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredMembers.map((member, idx) => {
              const isSignedIn = activeMember?.id === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    if (isSignedIn) {
                      setBiometricFeedback(null);
                      setShowOptionModal(true);
                    } else {
                      handleMemberClick(member);
                    }
                  }}
                  className={`p-4 rounded-xl border-[1.5px] text-left flex items-center justify-between transition-all duration-150 group active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    isSignedIn
                      ? 'bg-[#121d1b] hover:bg-[#162522] border-emerald-400/80 ring-1 ring-inset ring-emerald-400/20 shadow-[0_2px_12px_rgba(16,185,129,0.14)]'
                      : 'bg-[#141720] hover:bg-[#1b202c] border-zinc-500/60 hover:border-indigo-400/85 ring-1 ring-inset ring-white/[0.04] shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <MemberDesignBadge
                      name={member.name}
                      role={member.role}
                      avatarUrl={member.avatar}
                      size="md"
                      colorIndex={idx}
                    />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm text-white truncate">{member.name}</h3>
                      <p className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5">
                        {member.fingerprintEnabled ? (
                          <>
                            <Fingerprint size={12} className="text-emerald-400 shrink-0" />
                            <span className="text-emerald-400/95">Fingerprint Added</span>
                          </>
                        ) : (
                          <span>PIN Access Required</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className={`transition-colors shrink-0 ml-2 ${
                      isSignedIn
                        ? 'text-emerald-400'
                        : 'text-zinc-400 group-hover:text-white'
                    }`}
                    size={18}
                  />
                </button>
              );
            })}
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
                avatarUrl={pinTargetMember.avatar}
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
        <div className="fixed inset-0 z-50 bg-[#EEF2F7] text-slate-900 flex flex-col overflow-y-auto">
          {/* Main Full-Screen Formal Portal Content */}
          <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 pt-2.5 pb-6 sm:pt-4 sm:pb-8 space-y-3">
            {/* Compact Top Profile Card — Exit Door sits directly above Avatar */}
            {(() => {
              const localCred = getMemberLocalCredential(activeMember.id);
              const isLocallyActive = Boolean(activeMember.fingerprintEnabled && localCred);
              const isRemoteActive = Boolean(activeMember.fingerprintEnabled && !localCred);
              const supported = isBiometricSupported();
              const fingerprintTitle = !supported
                ? 'Fingerprint unavailable on this browser'
                : biometricLoading
                ? 'Updating fingerprint...'
                : isLocallyActive
                ? 'Fingerprint active on this device — tap to remove'
                : isRemoteActive
                ? `Active on ${activeMember.fingerprintDevice || 'another device'} — tap to bind here`
                : 'Enable fingerprint lock on this device';

              return (
                <section className="bg-white border border-slate-200/90 border-t-[3px] border-t-[#0F2B5B] shadow-[0_2px_8px_rgba(15,23,42,0.06)] rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Avatar Column with Compact Door Exit Button directly above */}
                      <div className="flex flex-col items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowOptionModal(false)}
                          className="inline-flex items-center justify-center w-8 h-[22px] rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-200/90 text-slate-600 hover:text-[#0F2B5B] transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2B5B]"
                          title="Exit to member list"
                          aria-label="Exit to member list"
                        >
                          <LogOut size={12} className="scale-x-[-1]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowEditProfileModal(true)}
                          className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2B5B] hover:opacity-90 transition-opacity"
                          title="Edit profile photo and name"
                          aria-label="Edit profile photo"
                        >
                          <MemberDesignBadge
                            name={activeMember.name}
                            role={activeMember.role}
                            avatarUrl={activeMember.avatar}
                            size="lg"
                            ringClassName="ring-white"
                          />
                        </button>
                      </div>

                      {/* Identity Stack */}
                      <button
                        type="button"
                        onClick={() => setShowEditProfileModal(true)}
                        className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2B5B] rounded-lg py-0.5 self-end sm:self-center"
                        title="Edit profile photo and name"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#0F2B5B] leading-none truncate">
                          {activeMember.role === 'leader' ? 'Team Leader' : 'Team Trainer'}
                        </p>
                        <h3 className="text-[16px] sm:text-[18px] font-bold text-slate-950 truncate leading-tight mt-1">
                          {activeMember.name}
                        </h3>
                        <p
                          className={`text-[11px] font-medium mt-1 flex items-center gap-1.5 leading-none ${
                            isLocallyActive
                              ? 'text-emerald-700'
                              : isRemoteActive
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isLocallyActive
                                ? 'bg-emerald-500'
                                : isRemoteActive
                                ? 'bg-amber-500'
                                : 'bg-slate-400'
                            }`}
                          />
                          <span className="truncate">
                            {isLocallyActive
                              ? 'Fingerprint Active'
                              : isRemoteActive
                              ? 'Linked on Another Device'
                              : 'PIN Access Only'}
                          </span>
                        </p>
                      </button>
                    </div>

                    {/* Quick Action Controls */}
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 self-end sm:self-center pb-0.5 sm:pb-0">
                      <button
                        type="button"
                        onClick={
                          isLocallyActive
                            ? handleRemoveMemberFingerprint
                            : handleEnableMemberFingerprint
                        }
                        disabled={!supported || biometricLoading}
                        title={fingerprintTitle}
                        aria-label={fingerprintTitle}
                        className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                          isLocallyActive
                            ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                            : isRemoteActive
                            ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        {biometricLoading ? (
                          <Loader2 size={17} className="animate-spin" />
                        ) : (
                          <Fingerprint size={19} />
                        )}
                        {isLocallyActive && !biometricLoading && (
                          <span
                            className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowEditProfileModal(true)}
                        title="Edit Profile"
                        aria-label="Edit profile"
                        className="h-10 min-w-[40px] sm:h-11 px-2.5 sm:px-3.5 rounded-xl bg-[#0F2B5B] hover:bg-[#173d7c] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                      >
                        <Pencil size={14} />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                    </div>
                  </div>

                  {biometricFeedback && (
                    <div
                      className={`text-xs font-medium px-3 py-2 rounded-xl border ${
                        biometricFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}
                    >
                      {biometricFeedback.text}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* Services Icon Grid — Formal Corporate 4-Column Workspace */}
            <section className="bg-white rounded-2xl px-3 py-4 sm:p-6 text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.05)] border border-slate-200/90">
              <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-slate-100 px-1">
                <div>
                  <h4 className="text-[15px] sm:text-base font-bold tracking-tight text-[#0F2B5B]">
                    Services
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {activeMember.role === 'leader' ? 'Team Leader Workspace' : 'Team Trainer Workspace'}
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {activeMember.role === 'leader' ? '16 Tools' : '15 Tools'}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-x-1 gap-y-4 sm:gap-x-3 sm:gap-y-5">
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('seat_booking');
                  }}
                  className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <SeatBookingServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                    Seat Booking
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('sure_shot');
                  }}
                  className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <SureShotServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                    Sure Shot
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('withdraw');
                  }}
                  className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <WithdrawServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                    Withdraw Request
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('history');
                  }}
                  className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <HistoryServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                    My History
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('lead_name');
                  }}
                  className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <LeadNameServiceIcon
                    className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105"
                    disabled={!leadSubmissionEnabled}
                  />
                  <div className="text-center leading-[1.2] px-0.5">
                    <span className="block text-[10.5px] sm:text-[12px] font-medium text-slate-800">
                      Lead Name
                    </span>
                    {!leadSubmissionEnabled ? (
                      <span className="block text-[9.5px] font-medium text-rose-600 mt-0.5">
                        Disabled
                      </span>
                    ) : activeMember.defaultMeeting ? (
                      <span className="block text-[9.5px] text-slate-500 mt-0.5">
                        {formatMeetingLabel(activeMember.defaultMeeting)}
                      </span>
                    ) : null}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('fake_disclaimer');
                  }}
                  className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <DemoReceiptServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                    Demo Receipt
                  </span>
                </button>

                {activeMember.role === 'leader' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('member_picking');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <MemberPickingServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Member Picking
                    </span>
                  </button>
                )}

                {safePaymentCheckerUrl ? (
                  <a
                    href={safePaymentCheckerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <PaymentCheckerServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Payment Checker
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('payment_checker');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <PaymentCheckerServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Payment Checker
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('meeting_time_invoice');
                  }}
                  className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <MeetingTimeInvoiceServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                    Meeting Time Invoice
                  </span>
                </button>

                {safePremiumWorkUrl ? (
                  <a
                    href={safePremiumWorkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <PremiumWorkServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Premium Work
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('premium_work');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <PremiumWorkServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Premium Work
                    </span>
                  </button>
                )}

                {safeRulesUrl ? (
                  <a
                    href={safeRulesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <RulesServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Rules
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('rules');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <RulesServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Rules
                    </span>
                  </button>
                )}

                {safeLogoMakerUrl ? (
                  <a
                    href={safeLogoMakerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <LogoMakerServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Logo Maker
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('logo_maker');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <LogoMakerServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Logo Maker
                    </span>
                  </button>
                )}

                {safeOfferPortfolioUrl ? (
                  <a
                    href={safeOfferPortfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <OfferPortfolioServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Offer Portfolio
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('offer_portfolio');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <OfferPortfolioServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Offer Portfolio
                    </span>
                  </button>
                )}

                {safeSubAdminApplyUrl ? (
                  <a
                    href={safeSubAdminApplyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <SubAdminApplyServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Sub-Admin Apply
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('sub_admin_apply');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <SubAdminApplyServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Sub-Admin Apply
                    </span>
                  </button>
                )}

                {safeRefundRequestUrl ? (
                  <a
                    href={safeRefundRequestUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <RefundRequestServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Refund Request
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionModal(false);
                      setActiveModal('refund_request');
                    }}
                    className="group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                  >
                    <RefundRequestServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                      Refund Request
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowOptionModal(false);
                    setActiveModal('downloads');
                  }}
                  className="relative group flex flex-col items-center justify-start gap-2 px-0.5 py-1.5 rounded-xl hover:bg-slate-50/70 active:scale-[0.95] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[82px] sm:min-h-[94px]"
                >
                  <div className="relative">
                    <DownloadAppServiceIcon className="w-11 h-11 sm:w-12 sm:h-12 transition-transform duration-150 group-hover:scale-105" />
                    {downloadRedDot && (
                      <span
                        className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-slate-800 text-center leading-[1.2] px-0.5">
                    Download
                  </span>
                </button>
              </div>
            </section>

            <p className="text-[11px] text-center text-slate-400 font-medium pt-1">
              Unity Earning E-Learning Platform
            </p>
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
          appLogoUrl={appLogoUrl}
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
          appLogoUrl={appLogoUrl}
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
          onSuccessSubmitted={(req) => {
            setLatestWithdraw(req);
            setActiveModal('withdraw_invoice');
          }}
        />
      )}
      {activeModal === 'withdraw_invoice' && latestWithdraw && (
        <WithdrawInvoiceModal
          withdrawal={latestWithdraw}
          appLogoUrl={appLogoUrl}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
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
          onSelectWithdrawInvoice={(req) => {
            setLatestWithdraw(req);
            setActiveModal('withdraw_invoice');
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
          appLogoUrl={appLogoUrl}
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
          appLogoUrl={appLogoUrl}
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
      {activeModal === 'member_picking' && activeMember && activeMember.role === 'leader' && (
        <ServicePlaceholderScreen
          title="Member Picking"
          subtitle="Team Leader Service"
          icon={<MemberPickingServiceIcon className="w-16 h-16" />}
          heading="Member Picking"
          message="This option is enabled exclusively for Team Leader accounts. Additional workflow tools will be added here once configured."
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'payment_checker' && (
        <ServicePlaceholderScreen
          title="Payment Checker"
          subtitle="External Verification Link"
          icon={<PaymentCheckerServiceIcon className="w-16 h-16" />}
          heading="Payment Checker Link Not Set"
          message="No Payment Checker link has been added yet. Please ask the administrator to configure the URL from Admin Console → Links."
          actionUrl={safePaymentCheckerUrl}
          actionLabel="Open Payment Checker"
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'meeting_time_invoice' && activeMember && (
        <MeetingTimeInvoiceModal
          member={activeMember}
          appLogoUrl={appLogoUrl}
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      <NotificationsModal
        isOpen={showNotificationsModal}
        notifications={notifications}
        onClose={() => setShowNotificationsModal(false)}
      />
      {activeModal === 'premium_work' && (
        <ServicePlaceholderScreen
          title="Premium Work"
          subtitle="Portal Service"
          icon={<PremiumWorkServiceIcon className="w-16 h-16" />}
          heading="Premium Work Link Not Set"
          message="No Premium Work link has been added yet. Please ask the administrator to configure the URL from Admin Console → Links."
          actionUrl={safePremiumWorkUrl}
          actionLabel="Open Premium Work"
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'rules' && (
        <ServicePlaceholderScreen
          title="Rules"
          subtitle="Portal Guidelines"
          icon={<RulesServiceIcon className="w-16 h-16" />}
          heading="Rules Link Not Set"
          message="No Rules link has been added yet. Please ask the administrator to configure the URL from Admin Console → Links."
          actionUrl={safeRulesUrl}
          actionLabel="Open Rules"
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'logo_maker' && (
        <ServicePlaceholderScreen
          title="Logo Maker"
          subtitle="Creative Tool"
          icon={<LogoMakerServiceIcon className="w-16 h-16" />}
          heading="Logo Maker Link Not Set"
          message="No Logo Maker link has been added yet. Please ask the administrator to configure the URL from Admin Console → Links."
          actionUrl={safeLogoMakerUrl}
          actionLabel="Open Logo Maker"
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'offer_portfolio' && (
        <ServicePlaceholderScreen
          title="Offer Portfolio"
          subtitle="Offer Showcase"
          icon={<OfferPortfolioServiceIcon className="w-16 h-16" />}
          heading="Offer Portfolio Link Not Set"
          message="No Offer Portfolio link has been added yet. Please ask the administrator to configure the URL from Admin Console → Links."
          actionUrl={safeOfferPortfolioUrl}
          actionLabel="Open Offer Portfolio"
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'sub_admin_apply' && (
        <ServicePlaceholderScreen
          title="Sub-Admin Apply"
          subtitle="Role Application"
          icon={<SubAdminApplyServiceIcon className="w-16 h-16" />}
          heading="Sub-Admin Apply Link Not Set"
          message="No Sub-Admin Apply link has been added yet. Please ask the administrator to configure the URL from Admin Console → Links."
          actionUrl={safeSubAdminApplyUrl}
          actionLabel="Open Application Form"
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {activeModal === 'refund_request' && (
        <ServicePlaceholderScreen
          title="Refund Request"
          subtitle="Billing Support"
          icon={<RefundRequestServiceIcon className="w-16 h-16" />}
          heading="Refund Request Link Not Set"
          message="No Refund Request link has been added yet. Please ask the administrator to configure the URL from Admin Console → Links."
          actionUrl={safeRefundRequestUrl}
          actionLabel="Open Refund Request"
          onClose={() => {
            setActiveModal('none');
            setShowOptionModal(true);
          }}
        />
      )}
      {showEditProfileModal && activeMember && (
        <EditMemberProfileModal
          member={activeMember}
          onClose={() => setShowEditProfileModal(false)}
          onSaved={(updated) => {
            setActiveMember(updated);
            onActiveMemberChange?.(updated);
            setShowEditProfileModal(false);
          }}
        />
      )}
    </div>
  );
}

function EditMemberProfileModal({
  member,
  onClose,
  onSaved,
}: {
  member: TeamMember;
  onClose: () => void;
  onSaved: (updated: TeamMember) => void;
}) {
  const [name, setName] = useState(member.name);
  const [avatar, setAvatar] = useState(member.avatar || '');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }

    setError('');
    setProcessingPhoto(true);
    try {
      let compressed = await compressUploadedImage(file, 260, 260, 0.72);
      if (compressed.length > 185000) {
        compressed = await compressUploadedImage(file, 180, 180, 0.6);
      }
      if (compressed.length > 195000) {
        setError('Image is too large even after compression. Please pick a smaller photo.');
        return;
      }
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(compressed)) {
        setError('Unsupported image format. Please choose a JPG, PNG, or WebP image.');
        return;
      }
      setAvatar(compressed);
    } catch {
      setError('Could not process this photo. Please try another image.');
    } finally {
      setProcessingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (trimmedName.length > 100) {
      setError('Name must be 100 characters or fewer.');
      return;
    }
    if (avatar && avatar.length > 195000) {
      setError('Profile picture exceeds the allowed size. Please choose a smaller image.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(db, 'teamMembers', member.id), {
        name: trimmedName,
        avatar: avatar || '',
        updatedAt: serverTimestamp(),
      });
      onSaved({
        ...member,
        name: trimmedName,
        avatar: avatar || '',
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to save profile changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        onClick={() => !saving && onClose()}
        className="fixed inset-0 bg-slate-900/50"
        aria-hidden="true"
      />
      <div className="relative w-full max-w-sm bg-white border border-slate-200 shadow-2xl rounded-2xl p-5 sm:p-6 z-10 animate-modal-in space-y-5 text-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-950">Edit Profile</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Visible to all members across the portal
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors flex items-center justify-center"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Avatar Upload Section */}
          <div className="flex flex-col items-center gap-3 py-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processingPhoto || saving}
              className="relative group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-full"
              title="Change profile picture"
            >
              <MemberDesignBadge
                name={name.trim() || member.name}
                role={member.role}
                avatarUrl={avatar}
                size="2xl"
                ringClassName="ring-white"
              />
              <span className="absolute inset-0 rounded-full bg-slate-900/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                {processingPhoto ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : (
                  <Camera size={20} />
                )}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoSelect}
              className="hidden"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={processingPhoto || saving}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[36px] px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {processingPhoto ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Camera size={14} />
                )}
                <span>{avatar ? 'Change Photo' : 'Add Photo'}</span>
              </button>

              {avatar && (
                <button
                  type="button"
                  disabled={processingPhoto || saving}
                  onClick={() => {
                    setAvatar('');
                    setError('');
                  }}
                  className="min-h-[36px] px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          {/* Name Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-member-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Display Name
            </label>
            <input
              id="edit-member-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your name"
              className="w-full min-h-[46px] bg-slate-50 border border-slate-200 focus:border-[#0F2B5B] focus:bg-white rounded-xl px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none transition-colors"
            />
          </div>

          {error && (
            <div className="text-xs font-medium px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || processingPhoto || !name.trim()}
              className="min-h-[44px] px-4 py-2.5 bg-[#0F2B5B] hover:bg-[#173d7c] text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ServicePlaceholderScreen({
  title,
  subtitle,
  icon,
  heading,
  message,
  actionUrl,
  actionLabel,
  onClose,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  heading: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-[#F4F6FA] text-slate-900 flex flex-col overflow-y-auto animate-modal-in">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200/80 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-950 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 truncate">{subtitle}</p>
              <h2 className="text-sm sm:text-base font-bold text-slate-950 truncate">{title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-950 rounded-xl transition-colors flex items-center justify-center"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-10 flex items-center justify-center">
        <div className="w-full bg-white text-slate-900 rounded-3xl p-7 border border-slate-200/80 text-center space-y-4 shadow-sm">
          <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto">
            {icon}
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-slate-950">{heading}</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{message}</p>
          </div>
          <div className="space-y-2.5 pt-2">
            {actionUrl && actionLabel && (
              <a
                href={actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] px-4 py-2.5 bg-[#0F2B5B] hover:bg-[#173d7c] text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <span>{actionLabel}</span>
                <ExternalLink size={14} />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition-colors"
            >
              Back to Services
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

