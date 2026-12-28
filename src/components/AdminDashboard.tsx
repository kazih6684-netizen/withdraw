import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  Fingerprint,
  KeyRound,
  Link2,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
  TrendingUp,
  Upload,
  User as UserIcon,
  Users,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  addDoc,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  handleFirestoreError,
  limit,
  logFirestoreError,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from '../lib/firebase';
import { AppDownloadItem, RequestData, TeamMember, UserProfile } from '../types';
import { TRANSLATIONS } from '../constants';
import { MemberDesignBadge } from './MemberDesignBadge';
import { CountdownTimer, StatusBadge } from './SharedUI';
import {
  compressAndConvertToBase64,
  formatBDT,
  getLocalDateKey,
  getTimestampMs,
  sanitizeHttpUrl,
} from '../utils/helpers';
import { clearAllLeads, LeadsView } from './LeadsView';
import { AdminDownloadsCard } from './AppDownloadsModal';
import { ClearDataModal } from './ClearDataModal';
import { clearRequestsByScope, clearTeamMembersByRole } from '../utils/adminDataActions';
import {
  getAdminLocalCredential,
  isBiometricSupported,
  registerBiometricCredential,
  removeLocalBiometricCredential,
} from '../utils/biometrics';
import { generatePinSalt, hashAdminPin, safeFetchJson } from '../utils/adminPin';
import { AdminNotificationsView } from './NotificationsModal';
import {
  LogoMakerServiceIcon,
  MeetingTimeInvoiceServiceIcon,
  OfferPortfolioServiceIcon,
  PaymentCheckerServiceIcon,
  PremiumWorkServiceIcon,
  RefundRequestServiceIcon,
  RulesServiceIcon,
  SubAdminApplyServiceIcon,
} from './ServiceIcons';

// --- Admin Dashboard ---

export function AdminDashboard({
  onLogout,
  requests = [],
  onUserView,
  appLogoUrl,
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
  onAdminPinUpdated,
}: {
  user: UserProfile;
  onLogout: () => void;
  requests?: RequestData[];
  onUserView: () => void;
  appLogoUrl?: string;
  isPWAInstalled: boolean;
  onOpenPWAInstall: () => void;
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
  onAdminPinUpdated?: (newHash: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<
    | 'seat_booking'
    | 'sure_shot'
    | 'withdraw'
    | 'leads'
    | 'members'
    | 'links'
    | 'notifications'
    | 'settings'
  >('seat_booking');
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [showAddMember, setShowAddMember] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberTab, setMemberTab] = useState<'leader' | 'trainer'>('leader');
  const [fingerprintFilter, setFingerprintFilter] = useState<'all' | 'fingerprint'>('all');
  const [revokingFingerprintId, setRevokingFingerprintId] = useState<string | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<TeamMember | null>(null);
  const [deletingMember, setDeletingMember] = useState(false);
  const [showClearMembersModal, setShowClearMembersModal] = useState(false);
  const [clearingMembers, setClearingMembers] = useState(false);
  const [membersFeedback, setMembersFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'teamMembers'),
      (snapshot) => {
        setMembers(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)));
      },
      (error) => logFirestoreError(error, OperationType.LIST, 'teamMembers')
    );
    return () => unsubscribe();
  }, []);

  const pendingSeatCount = requests.filter(
    (r) => r.type === 'seat_booking' && r.status === 'pending'
  ).length;
  const pendingSureShotCount = requests.filter(
    (r) => r.type === 'sure_shot' && r.status === 'pending'
  ).length;
  const pendingWithdrawCount = requests.filter(
    (r) => (r.type || 'withdraw') === 'withdraw' && r.status === 'pending'
  ).length;

  const navTabs: {
    id: typeof activeTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeTone?: string;
  }[] = [
    {
      id: 'seat_booking',
      label: 'Seat Book',
      icon: <Calendar size={14} className="shrink-0" />,
      badge: pendingSeatCount,
      badgeTone: 'bg-indigo-500 text-white',
    },
    {
      id: 'sure_shot',
      label: 'Sure Shot',
      icon: <Zap size={14} className="shrink-0" />,
      badge: pendingSureShotCount,
      badgeTone: 'bg-amber-500 text-zinc-950',
    },
    {
      id: 'withdraw',
      label: 'Withdraw',
      icon: <Wallet size={14} className="shrink-0" />,
      badge: pendingWithdrawCount,
      badgeTone: 'bg-emerald-500 text-zinc-950',
    },
    {
      id: 'leads',
      label: 'Leads',
      icon: <ClipboardList size={14} className="shrink-0" />,
    },
    {
      id: 'members',
      label: 'Members',
      icon: <Users size={14} className="shrink-0" />,
    },
    {
      id: 'links',
      label: 'Links',
      icon: <Link2 size={14} className="shrink-0" />,
    },
    {
      id: 'notifications',
      label: 'Notify',
      icon: <Bell size={14} className="shrink-0" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings size={14} className="shrink-0" />,
    },
  ];

  return (
    <div className="flex-1 flex flex-col gap-3.5">
      {/* Header */}
      <header className="flex items-center justify-between gap-2.5 pb-2 border-b border-zinc-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-400 flex items-center justify-center overflow-hidden shrink-0">
            {appLogoUrl ? (
              <img src={appLogoUrl} alt="Admin" className="w-full h-full object-cover" />
            ) : (
              <ShieldCheck size={16} />
            )}
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white truncate leading-tight">
            Admin
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUserView}
            className="min-h-[34px] px-2.5 py-1.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors text-emerald-400 flex items-center gap-1.5 text-xs font-medium"
            title="Switch to User Portal"
          >
            <UserIcon size={14} />
            <span className="hidden sm:inline">User View</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[34px] px-2.5 py-1.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors text-zinc-300 hover:text-white flex items-center gap-1.5 text-xs font-medium"
            title="Sign Out"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Compact Slim Navigation Tabs */}
      <nav
        className="grid grid-cols-4 sm:grid-cols-8 bg-[#111216] p-1 rounded-xl border border-zinc-800/90 gap-1"
        aria-label="Admin sections"
      >
        {navTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[34px] px-1.5 sm:px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                isActive
                  ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span
                  className={`min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] font-bold font-mono tabular-nums inline-flex items-center justify-center ${
                    isActive ? 'bg-zinc-950 text-white' : tab.badgeTone || 'bg-zinc-700 text-white'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Workspace */}
      <div className="flex-1">
        {activeTab === 'seat_booking' && <AdminRequestsView requestType="seat_booking" />}
        {activeTab === 'sure_shot' && <AdminSureShotView />}
        {activeTab === 'withdraw' && <AdminRequestsView requestType="withdraw" />}
        {activeTab === 'leads' && (
          <LeadsView mode="admin" leadSubmissionEnabled={leadSubmissionEnabled} />
        )}

        {activeTab === 'members' && (() => {
          const roleMembers = members.filter((m) => m.role === memberTab);
          const roleFingerprintCount = roleMembers.filter((m) => m.fingerprintEnabled).length;
          const totalFingerprintCount = members.filter((m) => m.fingerprintEnabled).length;
          const displayedMembers =
            fingerprintFilter === 'fingerprint'
              ? roleMembers.filter((m) => m.fingerprintEnabled)
              : roleMembers;

          const handleRevokeMemberFingerprint = async (member: TeamMember) => {
            if (revokingFingerprintId) return;
            setRevokingFingerprintId(member.id);
            try {
              removeLocalBiometricCredential('member', member.id);
              await updateDoc(doc(db, 'teamMembers', member.id), {
                fingerprintEnabled: false,
                fingerprintCredentialId: '',
                fingerprintDevice: '',
                fingerprintSetupAt: null,
              });
            } catch (error) {
              handleFirestoreError(error, OperationType.UPDATE, `teamMembers/${member.id}`);
            } finally {
              setRevokingFingerprintId(null);
            }
          };

          const handleClearMembers = async (role?: 'leader' | 'trainer') => {
            if (clearingMembers) return;
            setClearingMembers(true);
            setMembersFeedback(null);
            try {
              const count = await clearTeamMembersByRole(role);
              setShowClearMembersModal(false);
              setMembersFeedback({
                type: 'success',
                text: role
                  ? `Cleared ${count} ${role === 'leader' ? 'Team Leader' : 'Team Trainer'}${count === 1 ? '' : 's'}.`
                  : `Cleared all ${count} team member${count === 1 ? '' : 's'}.`,
              });
            } catch (err) {
              logFirestoreError(err, OperationType.DELETE, 'teamMembers');
              setMembersFeedback({
                type: 'error',
                text: 'Failed to clear team members. Please try again.',
              });
            } finally {
              setClearingMembers(false);
            }
          };

          return (
            <div className="space-y-4">
              {/* Top Section Header with Clear All Data */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-zinc-800/80">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white">Team Directory</h3>
                  <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
                    {members.length} total · {members.filter((m) => m.role === 'leader').length} Leaders ·{' '}
                    {members.filter((m) => m.role === 'trainer').length} Trainers
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={members.length === 0 || clearingMembers}
                    onClick={() => {
                      setMembersFeedback(null);
                      setShowClearMembersModal(true);
                    }}
                    className="min-h-[40px] px-3.5 py-2 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/25 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                    <span>Clear All Data</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddMember(true)}
                    className="min-h-[40px] px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Plus size={15} />
                    <span>{TRANSLATIONS.ADD_MEMBER}</span>
                  </button>
                </div>
              </div>

              {membersFeedback && (
                <div
                  className={`text-xs font-medium px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    membersFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {membersFeedback.type === 'success' ? (
                      <CheckCircle2 size={15} className="shrink-0" />
                    ) : (
                      <AlertTriangle size={15} className="shrink-0" />
                    )}
                    <span>{membersFeedback.text}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMembersFeedback(null)}
                    className="p-0.5 text-current opacity-80 hover:opacity-100"
                    aria-label="Dismiss message"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="grid grid-cols-2 bg-[#111216] p-1 rounded-xl border border-zinc-800 sm:w-80 gap-1">
                  <button
                    type="button"
                    onClick={() => setMemberTab('leader')}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      memberTab === 'leader'
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {TRANSLATIONS.TEAM_LEADER}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemberTab('trainer')}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      memberTab === 'trainer'
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {TRANSLATIONS.TEAM_TRAINER}
                  </button>
                </div>
              </div>

              <ClearDataModal
                isOpen={showClearMembersModal}
                title="Clear Team Members"
                description="Permanently delete team member profiles and clear any biometric credentials stored on this device. This cannot be undone."
                loading={clearingMembers}
                onClose={() => setShowClearMembersModal(false)}
                secondaryAction={{
                  id: 'clear-role',
                  label: `Clear ${memberTab === 'leader' ? 'Team Leaders' : 'Team Trainers'} Only`,
                  description: `Remove all ${memberTab} accounts while keeping other roles`,
                  count: roleMembers.length,
                  onConfirm: () => void handleClearMembers(memberTab),
                }}
                primaryAction={{
                  id: 'clear-all-members',
                  label: 'Clear All Team Members',
                  description: 'Remove every leader and trainer profile from the directory',
                  count: members.length,
                  onConfirm: () => void handleClearMembers(undefined),
                }}
              />

              {/* Biometric Registry Audit Bar */}
              <div className="bg-[#111216] p-3.5 rounded-xl border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0">
                    <Fingerprint size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      Fingerprint Registry ·{' '}
                      <span className="font-mono tabular-nums text-emerald-400">
                        {totalFingerprintCount} / {members.length} IDs Enrolled
                      </span>
                    </p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {roleFingerprintCount} {memberTab === 'leader' ? 'Team Leaders' : 'Team Trainers'} have added biometric lock
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 bg-[#09090b] p-1 rounded-xl border border-zinc-800 gap-1 shrink-0 sm:w-64">
                  <button
                    type="button"
                    onClick={() => setFingerprintFilter('all')}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      fingerprintFilter === 'all'
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    All ({roleMembers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFingerprintFilter('fingerprint')}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 ${
                      fingerprintFilter === 'fingerprint'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Fingerprint size={12} />
                    <span>Added ({roleFingerprintCount})</span>
                  </button>
                </div>
              </div>

              {displayedMembers.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayedMembers.map((member, idx) => {
                    const setupDate = member.fingerprintSetupAt?.toDate
                      ? member.fingerprintSetupAt.toDate().toLocaleDateString('en-US', {
                          day: 'numeric',
                          month: 'short',
                        })
                      : null;

                    return (
                      <div
                        key={member.id}
                        className="bg-[#111216] p-4 rounded-xl border border-zinc-800 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <MemberDesignBadge
                            name={member.name}
                            role={member.role}
                            avatarUrl={member.avatar}
                            size="md"
                            colorIndex={idx}
                          />
                          <div className="min-w-0 flex-1">
                            <h3 className="font-semibold text-sm text-white truncate">
                              {member.name}
                            </h3>
                            <p className="text-xs text-zinc-400 font-mono tabular-nums mt-0.5">
                              PIN: {member.pin || '1234'}
                            </p>
                            {member.fingerprintEnabled ? (
                              <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1 truncate">
                                <Fingerprint size={12} className="shrink-0" />
                                <span className="truncate">
                                  {member.fingerprintDevice || 'Fingerprint Active'}
                                  {setupDate ? ` · ${setupDate}` : ''}
                                </span>
                              </p>
                            ) : (
                              <p className="text-[11px] text-zinc-500 mt-1">No Fingerprint Set</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          {member.fingerprintEnabled && (
                            <button
                              type="button"
                              onClick={() => handleRevokeMemberFingerprint(member)}
                              disabled={revokingFingerprintId === member.id}
                              className="p-2 rounded-lg bg-amber-500/10 text-amber-300 hover:bg-amber-600 hover:text-white border border-amber-500/20 transition-colors disabled:opacity-50"
                              title="Revoke Fingerprint Access"
                            >
                              <ShieldOff size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingMember(member)}
                            className="p-2 rounded-lg bg-[#181a20] text-zinc-400 hover:bg-zinc-800 hover:text-white border border-zinc-800 transition-colors"
                            title="Edit Member"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMemberToDelete(member);
                            }}
                            className="p-2 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-600 hover:text-white border border-rose-500/20 transition-colors"
                            title="Delete Member"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-14 bg-[#111216] rounded-xl border border-zinc-800 text-zinc-500 space-y-2">
                  <Users size={32} className="mx-auto opacity-30" />
                  <p className="text-sm font-medium text-zinc-300">
                    {fingerprintFilter === 'fingerprint'
                      ? `No ${memberTab}s with fingerprint added`
                      : `No ${memberTab}s added yet`}
                  </p>
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === 'links' && (
          <AdminServiceLinksView
            paymentCheckerUrl={paymentCheckerUrl}
            meetingTimeInvoiceUrl={meetingTimeInvoiceUrl}
            premiumWorkUrl={premiumWorkUrl}
            rulesUrl={rulesUrl}
            logoMakerUrl={logoMakerUrl}
            offerPortfolioUrl={offerPortfolioUrl}
            subAdminApplyUrl={subAdminApplyUrl}
            refundRequestUrl={refundRequestUrl}
          />
        )}

        {activeTab === 'notifications' && <AdminNotificationsView />}

        {activeTab === 'settings' && (
          <AdminSettingsView
            requests={requests}
            initialLogoUrl={appLogoUrl}
            appDownloads={appDownloads}
            downloadRedDot={downloadRedDot}
            leadSubmissionEnabled={leadSubmissionEnabled}
            onAdminPinUpdated={onAdminPinUpdated}
          />
        )}
      </div>

      {/* Modals */}
      {showAddMember && (
        <AddMemberModal role={memberTab} onClose={() => setShowAddMember(false)} />
      )}
      {editingMember && (
        <EditMemberModal member={editingMember} onClose={() => setEditingMember(null)} />
      )}
      {memberToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => !deletingMember && setMemberToDelete(null)}
            className="fixed inset-0 bg-black/80"
            aria-hidden="true"
          />
          <div className="relative bg-[#111216] border border-zinc-800 rounded-2xl p-6 max-w-sm w-full space-y-4 z-10 animate-modal-in">
            <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 size={20} />
            </div>
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-bold text-white">Remove Team Member</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Are you sure you want to permanently remove{' '}
                <span className="text-white font-semibold">{memberToDelete.name}</span> (
                {memberToDelete.role === 'leader' ? 'Team Leader' : 'Team Trainer'})?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={deletingMember}
                onClick={() => setMemberToDelete(null)}
                className="min-h-[42px] py-2 rounded-xl bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-medium text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingMember}
                onClick={async () => {
                  setDeletingMember(true);
                  try {
                    removeLocalBiometricCredential('member', memberToDelete.id);
                    await deleteDoc(doc(db, 'teamMembers', memberToDelete.id));
                    setMemberToDelete(null);
                  } catch (err) {
                    logFirestoreError(err, OperationType.DELETE, `teamMembers/${memberToDelete.id}`);
                    setMembersFeedback({
                      type: 'error',
                      text: 'Failed to delete team member. Please try again.',
                    });
                  } finally {
                    setDeletingMember(false);
                  }
                }}
                className="min-h-[42px] py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                {deletingMember ? (
                  <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Delete Member</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Admin Image Viewer Modal ---

function AdminImageViewerModal({
  data,
  onClose,
}: {
  data: { req: RequestData; images: string[] };
  onClose: () => void;
}) {
  const candidateName = data.req.senderName || data.req.recipientName || 'Applicant';
  const phoneNumber = data.req.whatsappNumber || data.req.senderNumber || '';
  const refId = data.req.refId || 'N/A';
  const dateObj = data.req.createdAt?.toDate ? data.req.createdAt.toDate() : null;
  const formattedDate = dateObj
    ? dateObj.toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Recently';

  const downloadSingleImage = (imgSrc: string, index: number) => {
    try {
      const link = document.createElement('a');
      link.href = imgSrc;
      link.download = `Attachment_${refId.replace(/[^a-zA-Z0-9_-]/g, '')}_${index + 1}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error('Download error:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div onClick={onClose} className="fixed inset-0 bg-black/85" aria-hidden="true" />

      <div className="relative w-full max-w-lg bg-[#111216] border border-zinc-800 rounded-2xl p-4 sm:p-5 my-auto z-10 flex flex-col gap-3.5 max-h-[90vh] overflow-hidden animate-modal-in">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-800 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-zinc-400">
              Attachments · <span className="font-mono text-zinc-300">{refId}</span> ·{' '}
              <span className="font-mono tabular-nums text-emerald-400">
                {data.images.length} file(s)
              </span>
            </p>
            <h3 className="text-base font-bold text-white mt-0.5 truncate">{candidateName}</h3>
            <div className="flex items-center gap-3 text-xs text-zinc-400 mt-0.5 flex-wrap">
              {phoneNumber && (
                <span className="font-mono tabular-nums text-emerald-400 flex items-center gap-1">
                  <Smartphone size={12} /> {phoneNumber}
                </span>
              )}
              <span className="flex items-center gap-1 text-zinc-500">
                <Clock size={11} /> {formattedDate}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-lg bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 transition-colors shrink-0"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto pr-1 space-y-3.5 max-h-[64vh] custom-scrollbar">
          {data.images.map((img, idx) => (
            <div
              key={idx}
              className="bg-[#09090b] border border-zinc-800 rounded-xl p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-300 font-mono tabular-nums">
                  Image {idx + 1} of {data.images.length}
                </span>
                <button
                  type="button"
                  onClick={() => downloadSingleImage(img, idx)}
                  className="px-2.5 py-1 bg-[#181a20] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  <Download size={12} />
                  <span>Download</span>
                </button>
              </div>

              <div className="rounded-lg overflow-hidden bg-black border border-zinc-800/80 flex items-center justify-center min-h-[160px]">
                <img
                  src={img}
                  alt={`Candidate attachment ${idx + 1}`}
                  className="w-full max-h-[460px] object-contain"
                  loading="lazy"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-zinc-800 shrink-0 flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-500">Scroll vertically to inspect all images</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] py-2 px-5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Admin Sure Shot Pre-Booking Management View ---

function AdminSureShotView() {
  const [requests, setRequests] = useState<RequestData[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'confirmed' | 'rejected'>('pending');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearingData, setClearingData] = useState(false);
  const [viewingImagesData, setViewingImagesData] = useState<{
    req: RequestData;
    images: string[];
  } | null>(null);
  const purgingRef = useRef(false);

  useEffect(() => {
    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(250));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const all = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setRequests(all.filter((r) => r.type === 'sure_shot'));
      },
      (error) => logFirestoreError(error, OperationType.LIST, 'requests')
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const autoPurge = async () => {
      if (purgingRef.current) return;
      purgingRef.current = true;
      try {
        const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
        const now = Date.now();
        for (const req of requests) {
          if (!req.createdAt) continue;
          const createdMs = getTimestampMs(req.createdAt);
          if (now - createdMs >= SIX_HOURS_MS) {
            try {
              await deleteDoc(doc(db, 'requests', req.id));
            } catch (e) {
              console.error('Failed to purge expired sure shot:', e);
            }
          }
        }
      } finally {
        purgingRef.current = false;
      }
    };
    void autoPurge();
    const interval = setInterval(() => void autoPurge(), 20000);
    return () => clearInterval(interval);
  }, [requests]);

  const handleUpdateStatus = async (id: string, newStatus: 'confirmed' | 'rejected') => {
    if (loadingId) return;
    setLoadingId(id);
    setActionFeedback(null);
    try {
      await updateDoc(doc(db, 'requests', id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err: any) {
      logFirestoreError(err, OperationType.UPDATE, `requests/${id}`);
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Failed to update status.',
      });
    } finally {
      setLoadingId(null);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    setActionFeedback(null);
    try {
      await deleteDoc(doc(db, 'requests', id));
    } catch (err: any) {
      logFirestoreError(err, OperationType.DELETE, `requests/${id}`);
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Failed to delete request.',
      });
    }
  };

  const handleClearSureShot = async (status?: string) => {
    if (clearingData) return;
    setClearingData(true);
    setActionFeedback(null);
    try {
      const deletedCount = await clearRequestsByScope({
        type: 'sure_shot',
        status,
      });
      setShowClearModal(false);
      setActionFeedback({
        type: 'success',
        text: status
          ? `Cleared ${deletedCount} ${status} Sure Shot pre-booking${deletedCount === 1 ? '' : 's'}.`
          : `Cleared all ${deletedCount} Sure Shot pre-booking${deletedCount === 1 ? '' : 's'}.`,
      });
    } catch (err: any) {
      logFirestoreError(err, OperationType.DELETE, 'requests');
      setActionFeedback({
        type: 'error',
        text: 'Failed to clear Sure Shot pre-bookings. Please try again.',
      });
    } finally {
      setClearingData(false);
    }
  };

  const dateFiltered = selectedDate
    ? requests.filter((req) => {
        if (!req.createdAt?.toDate) return false;
        return getLocalDateKey(req.createdAt.toDate()) === selectedDate;
      })
    : requests;

  const qLower = searchQuery.trim().toLowerCase();
  const statusFiltered = dateFiltered.filter((r) => r.status === statusFilter);
  const finalFiltered = qLower
    ? statusFiltered.filter((r) =>
        [r.senderName, r.recipientName, r.refId, r.whatsappNumber, r.senderNumber, r.studentId]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(qLower))
      )
    : statusFiltered;

  const totalCurrentStatusCount = requests.filter((r) => r.status === statusFilter).length;

  return (
    <div className="space-y-4">
      {/* Top Section Header with Clear All Data */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-zinc-800/80">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white">Sure Shot Pre-Bookings</h3>
          <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
            {requests.filter((r) => r.status === 'pending').length} pending ·{' '}
            {requests.filter((r) => r.status === 'confirmed').length} confirmed ·{' '}
            {requests.filter((r) => r.status === 'rejected').length} rejected
          </p>
        </div>

        <button
          type="button"
          disabled={clearingData || requests.length === 0}
          onClick={() => {
            setActionFeedback(null);
            setShowClearModal(true);
          }}
          className="min-h-[40px] px-3.5 py-2 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/25 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          <Trash2 size={14} />
          <span>Clear All Data</span>
        </button>
      </div>

      {/* Filter Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-5">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            size={15}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, phone, or booking ID..."
            className="w-full min-h-[42px] bg-[#111216] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 pl-9 pr-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="md:col-span-3 bg-[#111216] px-3 py-1.5 rounded-xl border border-zinc-800 flex items-center gap-2 min-h-[42px]">
          <Calendar size={15} className="text-zinc-400 shrink-0" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="flex-1 min-w-0 bg-[#09090b] border border-zinc-800 rounded-lg py-1 px-2 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="text-xs text-zinc-400 hover:text-white whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        <div className="md:col-span-4 grid grid-cols-3 bg-[#111216] p-1 rounded-xl border border-zinc-800 gap-1">
          {(['pending', 'confirmed', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[34px] px-1 rounded-lg capitalize text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                statusFilter === st
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {st} ({dateFiltered.filter((r) => r.status === st).length})
            </button>
          ))}
        </div>
      </div>

      {actionFeedback && (
        <div
          className={`text-xs font-medium py-2.5 px-3.5 rounded-xl border flex items-center justify-between gap-2 ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 size={14} className="shrink-0" />
            ) : (
              <AlertTriangle size={14} className="shrink-0" />
            )}
            <span>{actionFeedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="p-0.5 text-current opacity-80 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <ClearDataModal
        isOpen={showClearModal}
        title="Clear Sure Shot Pre-Bookings"
        description="Choose whether to clear only the currently selected status tab or permanently delete all Sure Shot pre-booking records across every date."
        loading={clearingData}
        onClose={() => setShowClearModal(false)}
        secondaryAction={{
          id: 'clear-sureshot-status',
          label: `Clear ${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Only`,
          description: `Delete all Sure Shot records marked as ${statusFilter}`,
          count: totalCurrentStatusCount,
          onConfirm: () => void handleClearSureShot(statusFilter),
        }}
        primaryAction={{
          id: 'clear-sureshot-all',
          label: 'Clear All Sure Shot Data',
          description: 'Delete pending, confirmed, and rejected Sure Shot records',
          count: requests.length,
          onConfirm: () => void handleClearSureShot(undefined),
        }}
      />

      {/* List */}
      {finalFiltered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {finalFiltered.map((req) => {
            const dateObj = req.createdAt?.toDate ? req.createdAt.toDate() : null;
            const formattedDate = dateObj
              ? dateObj.toLocaleDateString('en-US', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Today';
            const formattedTime = dateObj
              ? dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
              : '';
            const candidateName = req.senderName || req.recipientName || 'Sure Shot Candidate';
            const assignedLeader =
              req.senderName && req.recipientName && req.senderName !== req.recipientName
                ? req.recipientName
                : null;

            return (
              <div
                key={req.id}
                className="bg-[#111216] p-4 rounded-xl border border-zinc-800 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800/80 flex-wrap">
                    <span className="text-xs font-medium text-zinc-400">
                      #{req.bookingSequence || 1} ·{' '}
                      <span className="font-mono text-zinc-300">{req.refId}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <CountdownTimer
                        createdAt={req.createdAt}
                        expiresAt={req.expiresAt}
                        variant="admin"
                      />
                      <StatusBadge status={req.status} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="font-semibold text-white text-base leading-snug break-words">
                      {candidateName}
                    </h4>

                    {req.studentId && (
                      <p className="text-xs text-zinc-400 font-mono">
                        Student ID: <span className="text-zinc-200">{req.studentId}</span>
                      </p>
                    )}

                    {assignedLeader && (
                      <p className="text-xs text-zinc-400">
                        Counselor: <span className="text-zinc-200">{assignedLeader}</span>
                      </p>
                    )}

                    {(req.whatsappNumber || req.senderNumber) && (
                      <p className="text-xs text-emerald-400 font-mono tabular-nums flex items-center gap-1.5">
                        <Smartphone size={13} />
                        <span>{req.whatsappNumber || req.senderNumber}</span>
                      </p>
                    )}

                    <p className="text-xs text-zinc-500 font-mono flex items-center gap-1.5 pt-0.5">
                      <Calendar size={12} />
                      <span>{formattedDate}</span>
                      {formattedTime && (
                        <>
                          <span>·</span>
                          <span>{formattedTime}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800/80">
                  <div className="flex items-center gap-2 flex-wrap">
                    {req.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(req.id, 'confirmed')}
                          disabled={loadingId === req.id}
                          className="min-h-[36px] px-3 py-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          <CheckCircle2 size={14} /> Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(req.id, 'rejected')}
                          disabled={loadingId === req.id}
                          className="min-h-[36px] px-3 py-1.5 bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </>
                    )}
                    {req.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(req.id, 'rejected')}
                        disabled={loadingId === req.id}
                        className="min-h-[36px] px-3 py-1.5 bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <XCircle size={14} /> Reject
                      </button>
                    )}
                    {req.status === 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(req.id, 'confirmed')}
                        disabled={loadingId === req.id}
                        className="min-h-[36px] px-3 py-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <CheckCircle2 size={14} /> Re-Confirm
                      </button>
                    )}

                    {req.images && req.images.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setViewingImagesData({ req, images: req.images! })}
                        className="min-h-[36px] px-3 py-1.5 bg-[#181a20] hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                        title="View uploaded attachments"
                      >
                        <Eye size={14} />
                        <span>View ({req.images.length})</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteRequest(req.id)}
                    className="p-2 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                    title="Delete Request"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 bg-[#111216] border border-zinc-800 rounded-xl text-zinc-500 space-y-2">
          <Zap size={32} className="mx-auto opacity-30" />
          <p className="text-sm font-medium text-zinc-300">No Sure Shot Pre-Bookings Found</p>
        </div>
      )}

      {viewingImagesData && (
        <AdminImageViewerModal
          data={viewingImagesData}
          onClose={() => setViewingImagesData(null)}
        />
      )}
    </div>
  );
}

// --- Admin Seat Booking & Withdrawal Requests View ---

function AdminRequestsView({ requestType }: { requestType: 'seat_booking' | 'withdraw' }) {
  const [requests, setRequests] = useState<RequestData[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<
    'pending' | 'accepted' | 'confirmed' | 'rejected'
  >('pending');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearingData, setClearingData] = useState(false);
  const [viewingImagesData, setViewingImagesData] = useState<{
    req: RequestData;
    images: string[];
  } | null>(null);

  const sectionLabel = requestType === 'seat_booking' ? 'Seat Booking' : 'Withdrawal';

  useEffect(() => {
    setSearchQuery('');
    setSelectedDate('');
    setActionFeedback(null);
  }, [requestType]);

  useEffect(() => {
    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(250));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const all = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setRequests(all.filter((r) => (r.type || 'withdraw') === requestType));
      },
      (error) => logFirestoreError(error, OperationType.LIST, 'requests')
    );
    return () => unsubscribe();
  }, [requestType]);

  const handleUpdateStatus = async (
    id: string,
    newStatus: 'accepted' | 'confirmed' | 'rejected'
  ) => {
    if (loadingId) return;
    setLoadingId(id);
    setActionFeedback(null);
    try {
      await updateDoc(doc(db, 'requests', id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err: any) {
      logFirestoreError(err, OperationType.UPDATE, `requests/${id}`);
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Failed to update request status.',
      });
    } finally {
      setLoadingId(null);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    setActionFeedback(null);
    try {
      await deleteDoc(doc(db, 'requests', id));
    } catch (err: any) {
      logFirestoreError(err, OperationType.DELETE, `requests/${id}`);
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Failed to delete request.',
      });
    }
  };

  const handleClearSectionData = async (status?: string) => {
    if (clearingData) return;
    setClearingData(true);
    setActionFeedback(null);
    try {
      const deletedCount = await clearRequestsByScope({
        type: requestType,
        status,
      });
      setShowClearModal(false);
      setActionFeedback({
        type: 'success',
        text: status
          ? `Cleared ${deletedCount} ${status} ${sectionLabel.toLowerCase()} record${deletedCount === 1 ? '' : 's'}.`
          : `Cleared all ${deletedCount} ${sectionLabel.toLowerCase()} record${deletedCount === 1 ? '' : 's'}.`,
      });
    } catch (err: any) {
      logFirestoreError(err, OperationType.DELETE, 'requests');
      setActionFeedback({
        type: 'error',
        text: `Failed to clear ${sectionLabel.toLowerCase()} records. Please try again.`,
      });
    } finally {
      setClearingData(false);
    }
  };

  const dateFiltered = selectedDate
    ? requests.filter((req) => {
        if (!req.createdAt?.toDate) return false;
        return getLocalDateKey(req.createdAt.toDate()) === selectedDate;
      })
    : requests;

  const qLower = searchQuery.trim().toLowerCase();
  const statusFiltered = dateFiltered.filter((r) => r.status === statusFilter);
  const finalFiltered = qLower
    ? statusFiltered.filter((r) =>
        [r.senderName, r.recipientName, r.refId, r.senderNumber, r.whatsappNumber, r.trxDigit]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(qLower))
      )
    : statusFiltered;

  const totalCurrentStatusCount = requests.filter((r) => r.status === statusFilter).length;

  return (
    <div className="space-y-4">
      {/* Top Section Header with Clear All Data */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-zinc-800/80">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white">{sectionLabel} Requests</h3>
          <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
            {requests.filter((r) => r.status === 'pending').length} pending ·{' '}
            {requests.filter((r) => r.status === 'accepted').length} accepted ·{' '}
            {requests.filter((r) => r.status === 'confirmed').length} confirmed ·{' '}
            {requests.filter((r) => r.status === 'rejected').length} rejected
          </p>
        </div>

        <button
          type="button"
          disabled={clearingData || requests.length === 0}
          onClick={() => {
            setActionFeedback(null);
            setShowClearModal(true);
          }}
          className="min-h-[40px] px-3.5 py-2 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/25 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          <Trash2 size={14} />
          <span>Clear All Data</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-5">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            size={15}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, phone, ref ID, or Trx ID..."
            className="w-full min-h-[42px] bg-[#111216] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 pl-9 pr-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="md:col-span-3 bg-[#111216] px-3 py-1.5 rounded-xl border border-zinc-800 flex items-center gap-2 min-h-[42px]">
          <Calendar size={15} className="text-zinc-400 shrink-0" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="flex-1 min-w-0 bg-[#09090b] border border-zinc-800 rounded-lg py-1 px-2 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="text-xs text-zinc-400 hover:text-white whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        <div className="md:col-span-4 grid grid-cols-4 bg-[#111216] p-1 rounded-xl border border-zinc-800 gap-1">
          {(['pending', 'accepted', 'confirmed', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[34px] px-1 rounded-lg capitalize text-[11px] font-semibold transition-colors whitespace-nowrap truncate tabular-nums ${
                statusFilter === st
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {st} ({dateFiltered.filter((r) => r.status === st).length})
            </button>
          ))}
        </div>
      </div>

      {actionFeedback && (
        <div
          className={`text-xs font-medium py-2.5 px-3.5 rounded-xl border flex items-center justify-between gap-2 ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 size={14} className="shrink-0" />
            ) : (
              <AlertTriangle size={14} className="shrink-0" />
            )}
            <span>{actionFeedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="p-0.5 text-current opacity-80 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <ClearDataModal
        isOpen={showClearModal}
        title={`Clear ${sectionLabel} Data`}
        description={`Choose whether to delete only ${statusFilter} ${sectionLabel.toLowerCase()} records or permanently clear every ${sectionLabel.toLowerCase()} entry.`}
        loading={clearingData}
        onClose={() => setShowClearModal(false)}
        secondaryAction={{
          id: 'clear-status',
          label: `Clear ${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Only`,
          description: `Delete all ${sectionLabel.toLowerCase()} requests marked as ${statusFilter}`,
          count: totalCurrentStatusCount,
          onConfirm: () => void handleClearSectionData(statusFilter),
        }}
        primaryAction={{
          id: 'clear-all-section',
          label: `Clear All ${sectionLabel} Data`,
          description: `Delete pending, accepted, confirmed, and rejected ${sectionLabel.toLowerCase()} records`,
          count: requests.length,
          onConfirm: () => void handleClearSectionData(undefined),
        }}
      />

      {finalFiltered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {finalFiltered.map((req) => {
            const dateObj = req.createdAt?.toDate ? req.createdAt.toDate() : null;
            const formattedDate = dateObj
              ? dateObj.toLocaleDateString('en-US', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Today';
            const formattedTime = dateObj
              ? dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
              : '';
            const candidateName = req.senderName || req.recipientName || 'Applicant';
            const assignedRecipient =
              req.senderName && req.recipientName && req.senderName !== req.recipientName
                ? req.recipientName
                : null;

            return (
              <div
                key={req.id}
                className="bg-[#111216] p-4 rounded-xl border border-zinc-800 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800/80 flex-wrap">
                    <span className="text-xs font-medium text-zinc-400 truncate">
                      {req.type === 'seat_booking' ? 'Seat Booking' : 'Withdrawal'}
                      {req.paymentMethod ? ` · ${req.paymentMethod}` : ''}
                      {req.refId ? ` · ${req.refId}` : ''}
                    </span>
                    <StatusBadge status={req.status} />
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <h4 className="font-semibold text-white text-base leading-snug break-words">
                        {candidateName}
                      </h4>
                      {assignedRecipient && (
                        <p className="text-xs text-zinc-400 truncate">
                          Assigned: <span className="text-zinc-200">{assignedRecipient}</span>
                        </p>
                      )}
                      {(req.senderNumber || req.whatsappNumber) && (
                        <p className="text-xs text-emerald-400 font-mono tabular-nums flex items-center gap-1.5">
                          <Smartphone size={13} />
                          <span>{req.senderNumber || req.whatsappNumber}</span>
                        </p>
                      )}
                      <p className="text-xs text-zinc-500 font-mono flex items-center gap-1.5 pt-0.5">
                        <Calendar size={12} />
                        <span>{formattedDate}</span>
                        {formattedTime && (
                          <>
                            <span>·</span>
                            <span>{formattedTime}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Amount
                      </p>
                      <p className="font-mono tabular-nums font-bold text-base text-emerald-400">
                        {formatBDT(req.amount)}
                      </p>
                    </div>
                  </div>

                  {req.trxDigit && (
                    <div className="pt-2 border-t border-zinc-800/80 flex justify-between items-center text-xs">
                      <span className="text-zinc-500">Transaction ID</span>
                      <span className="font-mono text-zinc-200">{req.trxDigit}</span>
                    </div>
                  )}

                  {req.note && (
                    <p className="text-xs text-zinc-400 italic pt-2 border-t border-zinc-800/80">
                      “{req.note}”
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800/80">
                  <div className="flex items-center gap-2 flex-wrap">
                    {req.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(req.id, 'accepted')}
                        disabled={loadingId === req.id}
                        className="min-h-[36px] px-3 py-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <Check size={14} /> Accept
                      </button>
                    )}
                    {req.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(req.id, 'confirmed')}
                        disabled={loadingId === req.id}
                        className="min-h-[36px] px-3 py-1.5 bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <CheckCircle2 size={14} /> Confirm
                      </button>
                    )}
                    {req.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(req.id, 'rejected')}
                        disabled={loadingId === req.id}
                        className="min-h-[36px] px-3 py-1.5 bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-600 hover:text-white rounded-lg text-xs font-semibold transition-colors"
                      >
                        Reject
                      </button>
                    )}
                    {req.status === 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(req.id, 'confirmed')}
                        disabled={loadingId === req.id}
                        className="min-h-[36px] px-3 py-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <CheckCircle2 size={14} /> Re-Confirm
                      </button>
                    )}

                    {req.images && req.images.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setViewingImagesData({ req, images: req.images! })}
                        className="min-h-[36px] px-3 py-1.5 bg-[#181a20] hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <Eye size={14} />
                        <span>View ({req.images.length})</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteRequest(req.id)}
                    className="p-2 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                    title="Delete Request"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 bg-[#111216] border border-zinc-800 rounded-xl text-zinc-500 text-sm">
          No {requestType === 'seat_booking' ? 'Seat Booking' : 'Withdrawal'} requests found.
        </div>
      )}

      {viewingImagesData && (
        <AdminImageViewerModal
          data={viewingImagesData}
          onClose={() => setViewingImagesData(null)}
        />
      )}
    </div>
  );
}

// --- Admin Settings View ---

function AdminSettingsView({
  requests,
  initialLogoUrl,
  appDownloads,
  downloadRedDot,
  leadSubmissionEnabled,
  onAdminPinUpdated,
}: {
  requests?: RequestData[];
  initialLogoUrl?: string;
  appDownloads: AppDownloadItem[];
  downloadRedDot: boolean;
  leadSubmissionEnabled: boolean;
  onAdminPinUpdated?: (newHash: string) => void;
}) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [pinSuccess, setPinSuccess] = useState(false);
  const [pinError, setPinError] = useState('');

  const [stlPin, setStlPin] = useState('5678');
  const [stlLoading, setStlLoading] = useState(false);
  const [stlSuccess, setStlSuccess] = useState(false);
  const [stlError, setStlError] = useState('');

  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showGlobalClearModal, setShowGlobalClearModal] = useState(false);
  const [clearHistoryStatus, setClearHistoryStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [clearingLeads, setClearingLeads] = useState(false);
  const [confirmClearLeads, setConfirmClearLeads] = useState(false);
  const [clearLeadsStatus, setClearLeadsStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [togglingLeadOption, setTogglingLeadOption] = useState(false);
  const [leadOptionStatus, setLeadOptionStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [currentLogoUrl, setCurrentLogoUrl] = useState<string>(initialLogoUrl || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoStatus, setLogoStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [adminFingerprintEnabled, setAdminFingerprintEnabled] = useState(false);
  const [adminFingerprintDevice, setAdminFingerprintDevice] = useState('');
  const [adminFingerprintLoading, setAdminFingerprintLoading] = useState(false);
  const [adminFingerprintStatus, setAdminFingerprintStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [settingsGroup, setSettingsGroup] = useState<'all' | 'security' | 'portal' | 'cleanup'>(
    'all'
  );
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminPinSaving, setAdminPinSaving] = useState(false);
  const [adminPinSaved, setAdminPinSaved] = useState(false);
  const [adminPinError, setAdminPinError] = useState('');
  const [hasCustomAdminPin, setHasCustomAdminPin] = useState(false);
  const [customAdminPinLen, setCustomAdminPinLen] = useState<number | null>(null);
  const [adminSecretStatus, setAdminSecretStatus] = useState<'loading' | 'env' | 'unconfigured'>(
    'loading'
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void safeFetchJson<{ configured?: boolean; source?: string }>('/api/auth/admin-status', {
      cache: 'no-store',
    }).then((result) => {
      if (!active) return;
      if (result.reachable && result.data?.configured && result.data.source === 'env') {
        setAdminSecretStatus('env');
      } else {
        setAdminSecretStatus('unconfigured');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'config'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.userPin) setPin(data.userPin);
          if (data.stlPin) setStlPin(data.stlPin);
          if (data.adminPinHash && data.adminPinSalt) {
            setHasCustomAdminPin(true);
            setCustomAdminPinLen(
              typeof data.adminPinLength === 'number' ? data.adminPinLength : 6
            );
          }
          if (data.logoUrl !== undefined) setCurrentLogoUrl(data.logoUrl);
          if (data.adminFingerprintEnabled !== undefined) {
            setAdminFingerprintEnabled(Boolean(data.adminFingerprintEnabled));
          }
          if (data.adminFingerprintDevice) {
            setAdminFingerprintDevice(data.adminFingerprintDevice);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchConfig();
  }, []);

  const handleEnableAdminFingerprint = async () => {
    if (adminFingerprintLoading) return;
    setAdminFingerprintLoading(true);
    setAdminFingerprintStatus(null);
    try {
      const cred = await registerBiometricCredential({
        targetType: 'admin',
        memberName: 'Admin Console',
        memberRole: 'admin',
      });
      await setDoc(
        doc(db, 'settings', 'config'),
        {
          adminFingerprintEnabled: true,
          adminFingerprintCredentialId: cred.credentialId,
          adminFingerprintDevice: cred.deviceLabel,
          adminFingerprintSetupAt: serverTimestamp(),
        },
        { merge: true }
      );
      setAdminFingerprintEnabled(true);
      setAdminFingerprintDevice(cred.deviceLabel);
      setAdminFingerprintStatus({
        type: 'success',
        text: 'Admin Fingerprint Lock enabled on this device.',
      });
    } catch (err: any) {
      setAdminFingerprintStatus({
        type: 'error',
        text: err?.message || 'Failed to enable Admin Fingerprint Lock.',
      });
    } finally {
      setAdminFingerprintLoading(false);
    }
  };

  const handleDisableAdminFingerprint = async () => {
    if (adminFingerprintLoading) return;
    setAdminFingerprintLoading(true);
    setAdminFingerprintStatus(null);
    try {
      removeLocalBiometricCredential('admin');
      await setDoc(
        doc(db, 'settings', 'config'),
        {
          adminFingerprintEnabled: false,
          adminFingerprintCredentialId: '',
          adminFingerprintDevice: '',
          adminFingerprintSetupAt: null,
        },
        { merge: true }
      );
      setAdminFingerprintEnabled(false);
      setAdminFingerprintDevice('');
      setAdminFingerprintStatus({
        type: 'success',
        text: 'Admin Fingerprint Lock disabled.',
      });
    } catch (err: any) {
      setAdminFingerprintStatus({
        type: 'error',
        text: err?.message || 'Failed to disable Admin Fingerprint Lock.',
      });
    } finally {
      setAdminFingerprintLoading(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLogoStatus({ type: 'error', text: 'Please select a valid image file.' });
      return;
    }

    setUploadingLogo(true);
    setLogoStatus(null);
    try {
      const base64Image = await compressAndConvertToBase64(file, 400, 400);
      await setDoc(doc(db, 'settings', 'config'), { logoUrl: base64Image }, { merge: true });
      setCurrentLogoUrl(base64Image);
      setLogoStatus({ type: 'success', text: 'Portal logo updated across all sessions.' });
      setTimeout(() => setLogoStatus(null), 3000);
    } catch (err) {
      console.error('Error uploading logo:', err);
      setLogoStatus({ type: 'error', text: 'Failed to update logo. Please try again.' });
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setUploadingLogo(true);
    setLogoStatus(null);
    try {
      await setDoc(doc(db, 'settings', 'config'), { logoUrl: '' }, { merge: true });
      setCurrentLogoUrl('');
      setLogoStatus({ type: 'success', text: 'Default portal icon restored.' });
      setTimeout(() => setLogoStatus(null), 3000);
    } catch (err) {
      console.error(err);
      setLogoStatus({ type: 'error', text: 'Failed to reset logo.' });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setLoading(true);
    setPinError('');
    try {
      await setDoc(doc(db, 'settings', 'config'), { userPin: pin }, { merge: true });
      setPinSuccess(true);
      setTimeout(() => setPinSuccess(false), 2500);
    } catch (err: any) {
      console.error(err);
      setPinError(err?.message || 'Failed to update global PIN.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = adminPinInput.replace(/\D/g, '').slice(0, 8);
    if (cleaned.length < 4 || cleaned.length > 8) {
      setAdminPinError('Admin PIN must be between 4 and 8 digits.');
      return;
    }
    setAdminPinSaving(true);
    setAdminPinError('');
    setAdminPinSaved(false);
    try {
      const salt = generatePinSalt();
      const hash = await hashAdminPin(cleaned, salt);
      await setDoc(
        doc(db, 'settings', 'config'),
        {
          adminPinHash: hash,
          adminPinSalt: salt,
          adminPinLength: cleaned.length,
        },
        { merge: true }
      );
      setHasCustomAdminPin(true);
      setCustomAdminPinLen(cleaned.length);
      onAdminPinUpdated?.(hash);
      setAdminPinInput('');
      setAdminPinSaved(true);
      setTimeout(() => setAdminPinSaved(false), 3000);
    } catch (err: any) {
      console.error(err);
      setAdminPinError(err?.message || 'Failed to save Admin PIN.');
    } finally {
      setAdminPinSaving(false);
    }
  };

  const handleSaveStlPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = stlPin.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4) {
      setStlError('STL PIN must be exactly 4 digits.');
      return;
    }
    setStlLoading(true);
    setStlError('');
    try {
      await setDoc(doc(db, 'settings', 'config'), { stlPin: cleaned }, { merge: true });
      setStlPin(cleaned);
      setStlSuccess(true);
      setTimeout(() => setStlSuccess(false), 2500);
    } catch (err: any) {
      console.error(err);
      setStlError(err?.message || 'Failed to update STL PIN.');
    } finally {
      setStlLoading(false);
    }
  };

  const handleClearAllHistory = async () => {
    setClearing(true);
    setClearHistoryStatus(null);
    try {
      const deletedCount = await clearRequestsByScope({});
      setConfirmClear(false);
      setShowGlobalClearModal(false);
      setClearHistoryStatus({
        type: 'success',
        text: `Cleared all ${deletedCount} request record${deletedCount === 1 ? '' : 's'} across every category.`,
      });
    } catch (err) {
      logFirestoreError(err, OperationType.DELETE, 'requests');
      setClearHistoryStatus({
        type: 'error',
        text: 'Failed to clear request history. Please try again.',
      });
    } finally {
      setClearing(false);
    }
  };

  const handleClearAllLeadsSettings = async () => {
    setClearingLeads(true);
    setClearLeadsStatus(null);
    try {
      const deletedCount = await clearAllLeads();
      setConfirmClearLeads(false);
      setClearLeadsStatus({
        type: 'success',
        text: `Cleared all ${deletedCount} ${deletedCount === 1 ? 'lead' : 'leads'} across all dates.`,
      });
    } catch (err) {
      console.error(err);
      setClearLeadsStatus({
        type: 'error',
        text: 'Failed to clear lead names. Please try again.',
      });
    } finally {
      setClearingLeads(false);
    }
  };

  const handleToggleLeadOptionSettings = async () => {
    if (togglingLeadOption) return;
    setTogglingLeadOption(true);
    setLeadOptionStatus(null);
    const nextValue = !leadSubmissionEnabled;
    try {
      await setDoc(
        doc(db, 'settings', 'config'),
        { leadSubmissionEnabled: nextValue },
        { merge: true }
      );
      setLeadOptionStatus({
        type: 'success',
        text: nextValue
          ? 'Lead Name submission turned ON.'
          : 'Lead Name submission turned OFF for all members.',
      });
    } catch (err) {
      console.error(err);
      setLeadOptionStatus({
        type: 'error',
        text: 'Failed to update Lead Name option. Please try again.',
      });
    } finally {
      setTogglingLeadOption(false);
    }
  };

  const showSecurity = settingsGroup === 'all' || settingsGroup === 'security';
  const showPortal = settingsGroup === 'all' || settingsGroup === 'portal';
  const showCleanup = settingsGroup === 'all' || settingsGroup === 'cleanup';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Top Section Header with Sub-Category Filter & Clear All Data */}
      <div className="lg:col-span-2 flex flex-col gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-semibold text-white">Portal Settings &amp; Controls</h3>
            <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
              Manage access PINs, branding, downloads, and bulk record cleanup
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setClearHistoryStatus(null);
              setClearLeadsStatus(null);
              setShowGlobalClearModal(true);
            }}
            disabled={clearing || clearingLeads}
            className="min-h-[40px] px-3.5 py-2 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/25 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            <Trash2 size={14} />
            <span>Clear All Data</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 bg-[#111216] p-1 rounded-xl border border-zinc-800 gap-1"
          role="tablist"
          aria-label="Settings categories"
        >
          {(
            [
              { id: 'all', label: 'All Settings' },
              { id: 'security', label: 'Security & PINs' },
              { id: 'portal', label: 'Portal & App' },
              { id: 'cleanup', label: 'Data Cleanup' },
            ] as const
          ).map((grp) => (
            <button
              key={grp.id}
              type="button"
              role="tab"
              aria-selected={settingsGroup === grp.id}
              onClick={() => setSettingsGroup(grp.id)}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                settingsGroup === grp.id
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {grp.label}
            </button>
          ))}
        </div>
      </div>

      <ClearDataModal
        isOpen={showGlobalClearModal}
        title="Clear Portal Data"
        description="Choose which operational dataset you want to permanently clear from Firestore. Settings, PINs, and brand logo remain intact."
        loading={clearing || clearingLeads}
        onClose={() => setShowGlobalClearModal(false)}
        secondaryAction={{
          id: 'clear-all-leads-top',
          label: 'Clear All Lead Names',
          description: 'Remove submitted lead names across every date',
          onConfirm: async () => {
            await handleClearAllLeadsSettings();
            setShowGlobalClearModal(false);
          },
        }}
        primaryAction={{
          id: 'clear-all-requests-top',
          label: 'Clear All Request History',
          description: 'Delete all seat booking, sure shot, and withdrawal records',
          onConfirm: () => void handleClearAllHistory(),
        }}
      />

      {clearHistoryStatus && (
        <div
          className={`lg:col-span-2 text-xs font-medium px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
            clearHistoryStatus.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {clearHistoryStatus.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0" />
            ) : (
              <AlertTriangle size={15} className="shrink-0" />
            )}
            <span>{clearHistoryStatus.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setClearHistoryStatus(null)}
            className="p-0.5 text-current opacity-80 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* === GROUP: Portal & App === */}
      {showPortal && (
        <>
          <div className="lg:col-span-2 flex items-center gap-2 pt-1">
            <span className="w-1.5 h-4 rounded-full bg-indigo-500" aria-hidden="true" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Portal Controls &amp; Branding
            </h4>
          </div>

          {/* Lead Name Submission ON / OFF */}
          <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-3 lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-white">
                  Lead Name Option: {leadSubmissionEnabled ? 'ON' : 'OFF'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Turn off to lock the Lead Name option for all Team Leaders and Trainers. When disabled, clicking it displays &ldquo;Currently this option is disabled&rdquo;.
                </p>
              </div>
              <button
                type="button"
                disabled={togglingLeadOption}
                onClick={handleToggleLeadOptionSettings}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl border text-xs font-semibold transition-colors shrink-0 disabled:opacity-50 ${
                  leadSubmissionEnabled
                    ? 'bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border-rose-500/30'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500/40'
                }`}
              >
                {togglingLeadOption
                  ? 'Updating...'
                  : leadSubmissionEnabled
                  ? 'Turn OFF Lead Name'
                  : 'Turn ON Lead Name'}
              </button>
            </div>

            {leadOptionStatus && (
              <div
                className={`text-xs font-medium p-2.5 rounded-lg border flex items-center gap-2 ${
                  leadOptionStatus.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {leadOptionStatus.type === 'success' ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertTriangle size={15} />
                )}
                <span>{leadOptionStatus.text}</span>
              </div>
            )}
          </div>

          {/* App Downloads & Red Dot Notification */}
          <AdminDownloadsCard items={appDownloads} redDotEnabled={downloadRedDot} />

          {/* App Logo Customization */}
          <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-4">
            <div>
              <h3 className="font-bold text-base text-white">Portal Brand Logo</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Upload a circular logo displayed inside Admin Console and install prompts.
              </p>
            </div>

            <div className="flex items-center gap-4 bg-[#09090b] p-4 rounded-xl border border-zinc-800">
              <div className="w-16 h-16 rounded-full bg-[#111216] border border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                {currentLogoUrl ? (
                  <img src={currentLogoUrl} alt="App Logo" className="w-full h-full object-cover rounded-full" />
                ) : (
                  <TrendingUp size={28} className="text-zinc-300" />
                )}
              </div>

              <div className="flex-1 space-y-2.5 min-w-0">
                <p className="text-xs font-semibold text-white">
                  {currentLogoUrl ? 'Custom Logo Active' : 'Default Icon Active'}
                </p>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleLogoUpload}
                  accept="image/*"
                  className="hidden"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingLogo}
                    className="min-h-[38px] px-3.5 py-2 bg-white hover:bg-zinc-200 text-zinc-950 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {uploadingLogo ? (
                      <span className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Upload size={14} />
                    )}
                    <span>Upload Image</span>
                  </button>

                  {currentLogoUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      disabled={uploadingLogo}
                      className="min-h-[38px] px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                    >
                      <RotateCcw size={13} />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {logoStatus && (
              <div
                className={`text-xs font-medium p-2.5 rounded-lg border flex items-center gap-2 ${
                  logoStatus.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {logoStatus.type === 'success' ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertTriangle size={15} />
                )}
                <span>{logoStatus.text}</span>
              </div>
            )}
          </div>
        </>
      )}

      {/* === GROUP: Security & PINs === */}
      {showSecurity && (
        <>
          <div className="lg:col-span-2 flex items-center gap-2 pt-1">
            <span className="w-1.5 h-4 rounded-full bg-sky-500" aria-hidden="true" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Access Passcodes &amp; Security
            </h4>
          </div>

          {/* Admin Login PIN (4-8 digits, stored securely as salted hash in Firestore) */}
          <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-4 lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    hasCustomAdminPin || adminSecretStatus === 'env'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                  }`}
                >
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Admin Login PIN (4–8 Digits)</h3>
                  <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                    Set or update your Admin login PIN directly here. It is stored encrypted and works immediately on both phone and computer.
                  </p>
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border shrink-0 self-start sm:self-center whitespace-nowrap ${
                  hasCustomAdminPin
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                    : adminSecretStatus === 'env'
                    ? 'bg-sky-500/10 border-sky-500/25 text-sky-300'
                    : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                }`}
              >
                {hasCustomAdminPin
                  ? `Active (${customAdminPinLen || 6} digits)`
                  : adminSecretStatus === 'env'
                  ? 'Secret Active'
                  : 'Not Set Yet'}
              </span>
            </div>

            <form onSubmit={handleSaveAdminPin} className="flex flex-col sm:flex-row gap-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={adminPinInput}
                onChange={(e) => {
                  setAdminPinError('');
                  setAdminPinInput(e.target.value.replace(/\D/g, '').slice(0, 8));
                }}
                placeholder="Enter new 4–8 digit Admin PIN"
                className="flex-1 min-h-[48px] bg-[#09090b] border border-zinc-800 focus:border-sky-500 rounded-xl py-3 px-4 text-lg tracking-widest font-mono tabular-nums text-white placeholder:text-sm placeholder:tracking-normal placeholder:font-sans placeholder:text-zinc-500 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={adminPinSaving || adminPinInput.length < 4}
                className="sm:w-52 min-h-[48px] py-2.5 px-5 bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-50 transition-colors rounded-xl font-semibold flex items-center justify-center gap-2 text-xs uppercase tracking-wider shrink-0"
              >
                {adminPinSaving ? (
                  'Saving...'
                ) : adminPinSaved ? (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Admin PIN Saved</span>
                  </>
                ) : (
                  'Save Admin PIN'
                )}
              </button>
            </form>
            {adminPinError && <p className="text-xs text-rose-400">{adminPinError}</p>}
          </div>

          {/* Global User Login PIN */}
          <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-4">
            <div>
              <h3 className="font-bold text-base text-white">Global User Access PIN</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Set the passcode required to access the User Portal on the login screen.
              </p>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <input
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="e.g. 1234"
                className="w-full min-h-[48px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-3 px-4 text-lg tracking-widest font-mono tabular-nums text-white focus:outline-none transition-colors"
              />
              {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
              <button
                type="submit"
                disabled={loading || !pin.trim()}
                className="w-full min-h-[44px] py-2.5 bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 transition-colors rounded-xl font-semibold flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
              >
                {loading ? (
                  'Saving...'
                ) : pinSuccess ? (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Saved</span>
                  </>
                ) : (
                  'Save Access PIN'
                )}
              </button>
            </form>
          </div>

          {/* STL Access PIN (4-Digit) */}
          <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-4">
            <div>
              <h3 className="font-bold text-base text-white">STL Portal Access PIN (4-Digit)</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Set the 4-digit passcode used in the middle STL tab on the login screen.
              </p>
            </div>
            <form onSubmit={handleSaveStlPin} className="space-y-3.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={stlPin}
                onChange={(e) => {
                  setStlError('');
                  setStlPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
                placeholder="e.g. 5678"
                className="w-full min-h-[48px] bg-[#09090b] border border-zinc-800 focus:border-emerald-500 rounded-xl py-3 px-4 text-lg tracking-widest font-mono tabular-nums text-white focus:outline-none transition-colors"
              />
              {stlError && <p className="text-xs text-rose-400">{stlError}</p>}
              <button
                type="submit"
                disabled={stlLoading || stlPin.length !== 4}
                className="w-full min-h-[44px] py-2.5 px-5 bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors rounded-xl font-semibold flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
              >
                {stlLoading ? (
                  'Saving...'
                ) : stlSuccess ? (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Saved</span>
                  </>
                ) : (
                  'Save STL PIN'
                )}
              </button>
            </form>
          </div>

          {/* Admin Fingerprint Lock */}
          <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-4 lg:col-span-2">
        {(() => {
          const localAdminCred = getAdminLocalCredential();
          const isLocalActive = Boolean(adminFingerprintEnabled && localAdminCred);
          const isRemoteActive = Boolean(adminFingerprintEnabled && !localAdminCred);
          const supported = isBiometricSupported();

          return (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isLocalActive
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : 'bg-[#09090b] border-zinc-800 text-indigo-400'
                    }`}
                  >
                    <Fingerprint size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-white">Admin Fingerprint Lock</h3>
                    <p className="text-xs text-zinc-400 mt-1">
                      {isLocalActive
                        ? `Active on ${localAdminCred?.deviceLabel || 'this device'}. Tap the fingerprint icon under Admin Access to unlock directly.`
                        : isRemoteActive
                        ? `Registered on ${adminFingerprintDevice || 'another device'}. Bind this device to unlock Admin Console with fingerprint.`
                        : 'Set up biometric authentication to sign in directly to Admin Console without entering the 6-digit passcode.'}
                    </p>
                  </div>
                </div>

                {supported && (
                  <div className="flex items-center gap-2 shrink-0">
                    {isLocalActive ? (
                      <button
                        type="button"
                        onClick={handleDisableAdminFingerprint}
                        disabled={adminFingerprintLoading}
                        className="min-h-[42px] px-4 py-2 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
                      >
                        <ShieldOff size={15} />
                        <span>{adminFingerprintLoading ? 'Removing...' : 'Disable Fingerprint'}</span>
                      </button>
                    ) : (
                      <>
                        {isRemoteActive && (
                          <button
                            type="button"
                            onClick={handleDisableAdminFingerprint}
                            disabled={adminFingerprintLoading}
                            className="min-h-[42px] px-3.5 py-2 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                          >
                            Reset
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleEnableAdminFingerprint}
                          disabled={adminFingerprintLoading}
                          className="min-h-[42px] px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
                        >
                          <Fingerprint size={15} />
                          <span>
                            {adminFingerprintLoading
                              ? 'Scanning...'
                              : isRemoteActive
                              ? 'Bind This Device'
                              : 'Enable Admin Fingerprint'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {!supported && (
                <p className="text-xs text-zinc-500">
                  Biometric hardware authentication is not supported in this browser environment.
                </p>
              )}

              {adminFingerprintStatus && (
                <div
                  className={`text-xs font-medium p-2.5 rounded-lg border flex items-center gap-2 ${
                    adminFingerprintStatus.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  }`}
                >
                  {adminFingerprintStatus.type === 'success' ? (
                    <CheckCircle2 size={15} />
                  ) : (
                    <AlertTriangle size={15} />
                  )}
                  <span>{adminFingerprintStatus.text}</span>
                </div>
              )}
            </>
          );
        })()}
      </div>
        </>
      )}

      {/* === GROUP: Data Cleanup === */}
      {showCleanup && (
        <>
          <div className="lg:col-span-2 flex items-center gap-2 pt-1">
            <span className="w-1.5 h-4 rounded-full bg-rose-500" aria-hidden="true" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-300">
              Data Cleanup Zone
            </h4>
          </div>

      {/* Clear All History */}
      <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-rose-500/25 space-y-4 lg:col-span-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-base text-rose-400">Clear All Request History</h3>
            <p className="text-xs text-zinc-400 mt-1">
              Permanently delete all seat booking, sure shot, and withdrawal records from Firestore.
            </p>
          </div>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => {
                setClearHistoryStatus(null);
                setConfirmClear(true);
              }}
              disabled={clearing}
              className="min-h-[44px] px-4 py-2.5 bg-rose-500/10 text-rose-400 hover:bg-rose-600 hover:text-white border border-rose-500/30 disabled:opacity-40 transition-colors rounded-xl font-semibold text-xs flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
            >
              <Trash2 size={15} />
              <span>Clear All History</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={clearing}
                onClick={() => setConfirmClear(false)}
                className="min-h-[40px] px-3.5 py-2 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearAllHistory}
                className="min-h-[40px] px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Trash2 size={14} />
                <span>{clearing ? 'Clearing...' : 'Confirm Delete All'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Clear All Lead Names */}
      <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-rose-500/25 space-y-4 lg:col-span-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-base text-rose-400">Clear All Lead Names</h3>
            <p className="text-xs text-zinc-400 mt-1">
              Permanently delete all submitted lead names across every date from Admin, STL, and member Lead History.
            </p>
          </div>

          {!confirmClearLeads ? (
            <button
              type="button"
              onClick={() => {
                setClearLeadsStatus(null);
                setConfirmClearLeads(true);
              }}
              disabled={clearingLeads}
              className="min-h-[44px] px-4 py-2.5 bg-rose-500/10 text-rose-400 hover:bg-rose-600 hover:text-white border border-rose-500/30 disabled:opacity-40 transition-colors rounded-xl font-semibold text-xs flex items-center justify-center gap-2 shrink-0"
            >
              <Trash2 size={15} />
              <span>Clear All Leads</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={clearingLeads}
                onClick={() => setConfirmClearLeads(false)}
                className="min-h-[40px] px-3.5 py-2 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingLeads}
                onClick={handleClearAllLeadsSettings}
                className="min-h-[40px] px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 size={14} />
                <span>{clearingLeads ? 'Clearing...' : 'Confirm Delete All'}</span>
              </button>
            </div>
          )}
        </div>

        {clearLeadsStatus && (
          <div
            className={`text-xs font-medium p-2.5 rounded-lg border flex items-center gap-2 ${
              clearLeadsStatus.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {clearLeadsStatus.type === 'success' ? (
              <CheckCircle2 size={15} />
            ) : (
              <AlertTriangle size={15} />
            )}
            <span>{clearLeadsStatus.text}</span>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}

// --- Add & Edit Member Modals ---

function AddMemberModal({ role, onClose }: { role: 'leader' | 'trainer'; onClose: () => void }) {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('1234');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'teamMembers'), {
        name: name.trim(),
        role,
        pin: pin.trim() || '1234',
        createdAt: serverTimestamp(),
      });
      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'teamMembers');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div onClick={onClose} className="fixed inset-0 bg-black/80" aria-hidden="true" />
      <div className="relative w-full max-w-sm bg-[#111216] rounded-2xl p-6 border border-zinc-800 z-10 animate-modal-in">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-white">
            Add {role === 'leader' ? 'Team Leader' : 'Team Trainer'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">{TRANSLATIONS.NAME}</label>
            <input
              placeholder="Full name"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">Account PIN (Default: 1234)</label>
            <input
              placeholder="e.g. 1234"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm font-mono tabular-nums text-white placeholder:text-zinc-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full min-h-[44px] py-2.5 bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 transition-colors rounded-xl font-semibold text-xs uppercase tracking-wider"
          >
            {loading ? 'Saving...' : 'Create Member'}
          </button>
        </form>
      </div>
    </div>
  );
}

function EditMemberModal({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const [name, setName] = useState(member.name);
  const [pin, setPin] = useState(member.pin || '1234');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'teamMembers', member.id), {
        name: name.trim(),
        pin: pin.trim() || '1234',
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `teamMembers/${member.id}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div onClick={onClose} className="fixed inset-0 bg-black/80" aria-hidden="true" />
      <div className="relative w-full max-w-sm bg-[#111216] rounded-2xl p-6 border border-zinc-800 z-10 animate-modal-in">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-white">Edit Member Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">{TRANSLATIONS.NAME}</label>
            <input
              placeholder="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">Account Access PIN</label>
            <input
              placeholder="Account PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm font-mono tabular-nums text-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full min-h-[44px] py-2.5 bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 transition-colors rounded-xl font-semibold text-xs uppercase tracking-wider"
          >
            {loading ? 'Updating...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}

type ServiceLinkField =
  | 'paymentCheckerUrl'
  | 'meetingTimeInvoiceUrl'
  | 'premiumWorkUrl'
  | 'rulesUrl'
  | 'logoMakerUrl'
  | 'offerPortfolioUrl'
  | 'subAdminApplyUrl'
  | 'refundRequestUrl';

function AdminServiceLinksView({
  paymentCheckerUrl,
  meetingTimeInvoiceUrl,
  premiumWorkUrl,
  rulesUrl,
  logoMakerUrl,
  offerPortfolioUrl,
  subAdminApplyUrl,
  refundRequestUrl,
}: {
  paymentCheckerUrl: string;
  meetingTimeInvoiceUrl: string;
  premiumWorkUrl: string;
  rulesUrl: string;
  logoMakerUrl: string;
  offerPortfolioUrl: string;
  subAdminApplyUrl: string;
  refundRequestUrl: string;
}) {
  const [values, setValues] = useState<Record<ServiceLinkField, string>>({
    paymentCheckerUrl,
    meetingTimeInvoiceUrl,
    premiumWorkUrl,
    rulesUrl,
    logoMakerUrl,
    offerPortfolioUrl,
    subAdminApplyUrl,
    refundRequestUrl,
  });
  const [savingField, setSavingField] = useState<ServiceLinkField | null>(null);
  const [statuses, setStatuses] = useState<
    Partial<Record<ServiceLinkField, { type: 'success' | 'error'; text: string }>>
  >({});

  useEffect(() => {
    setValues({
      paymentCheckerUrl,
      meetingTimeInvoiceUrl,
      premiumWorkUrl,
      rulesUrl,
      logoMakerUrl,
      offerPortfolioUrl,
      subAdminApplyUrl,
      refundRequestUrl,
    });
  }, [
    paymentCheckerUrl,
    meetingTimeInvoiceUrl,
    premiumWorkUrl,
    rulesUrl,
    logoMakerUrl,
    offerPortfolioUrl,
    subAdminApplyUrl,
    refundRequestUrl,
  ]);

  const linkItems: {
    field: ServiceLinkField;
    label: string;
    description: string;
    placeholder: string;
    icon: React.ReactNode;
    savedUrl: string;
  }[] = [
    {
      field: 'paymentCheckerUrl',
      label: 'Payment Checker',
      description: 'External verification portal opened by Leaders and Trainers.',
      placeholder: 'https://example.com/payment-checker',
      icon: <PaymentCheckerServiceIcon className="w-10 h-10" />,
      savedUrl: paymentCheckerUrl,
    },
    {
      field: 'meetingTimeInvoiceUrl',
      label: 'Meeting Time Invoice',
      description: 'Optional link for meeting time invoice schedule or tool.',
      placeholder: 'https://example.com/meeting-time-invoice',
      icon: <MeetingTimeInvoiceServiceIcon className="w-10 h-10" />,
      savedUrl: meetingTimeInvoiceUrl,
    },
    {
      field: 'premiumWorkUrl',
      label: 'Premium Work',
      description: 'Destination link for the Premium Work button (Leaders & Trainers).',
      placeholder: 'https://example.com/premium-work',
      icon: <PremiumWorkServiceIcon className="w-10 h-10" />,
      savedUrl: premiumWorkUrl,
    },
    {
      field: 'rulesUrl',
      label: 'Rules',
      description: 'Official rules & policy page opened from the Rules button.',
      placeholder: 'https://example.com/rules',
      icon: <RulesServiceIcon className="w-10 h-10" />,
      savedUrl: rulesUrl,
    },
    {
      field: 'logoMakerUrl',
      label: 'Logo Maker',
      description: 'External logo design tool opened from the Logo Maker button.',
      placeholder: 'https://example.com/logo-maker',
      icon: <LogoMakerServiceIcon className="w-10 h-10" />,
      savedUrl: logoMakerUrl,
    },
    {
      field: 'offerPortfolioUrl',
      label: 'Offer Portfolio',
      description: 'External offer portfolio showcase opened from the Offer Portfolio button.',
      placeholder: 'https://example.com/offer-portfolio',
      icon: <OfferPortfolioServiceIcon className="w-10 h-10" />,
      savedUrl: offerPortfolioUrl,
    },
    {
      field: 'subAdminApplyUrl',
      label: 'Sub-Admin Apply',
      description: 'Application form link for members applying for a Sub-Admin role.',
      placeholder: 'https://example.com/sub-admin-apply',
      icon: <SubAdminApplyServiceIcon className="w-10 h-10" />,
      savedUrl: subAdminApplyUrl,
    },
    {
      field: 'refundRequestUrl',
      label: 'Refund Request',
      description: 'Refund request form link opened by Leaders and Trainers.',
      placeholder: 'https://example.com/refund-request',
      icon: <RefundRequestServiceIcon className="w-10 h-10" />,
      savedUrl: refundRequestUrl,
    },
  ];

  const activeCount = linkItems.filter((item) => Boolean(sanitizeHttpUrl(item.savedUrl))).length;

  const handleSave = async (field: ServiceLinkField, label: string, rawValue: string) => {
    const trimmed = rawValue.trim();
    if (trimmed) {
      if (trimmed.length > 500) {
        setStatuses((prev) => ({
          ...prev,
          [field]: { type: 'error', text: 'URL must be 500 characters or fewer.' },
        }));
        return;
      }
      const safe = sanitizeHttpUrl(trimmed);
      if (!safe) {
        setStatuses((prev) => ({
          ...prev,
          [field]: {
            type: 'error',
            text: 'Please enter a valid link starting with https:// or http://',
          },
        }));
        return;
      }
    }

    setSavingField(field);
    setStatuses((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
    try {
      const normalized = trimmed ? sanitizeHttpUrl(trimmed) : '';
      await setDoc(doc(db, 'settings', 'config'), { [field]: normalized }, { merge: true });
      setValues((prev) => ({ ...prev, [field]: normalized }));
      setStatuses((prev) => ({
        ...prev,
        [field]: {
          type: 'success',
          text: normalized ? `${label} link saved.` : `${label} link cleared.`,
        },
      }));
    } catch (err: any) {
      logFirestoreError(err, OperationType.UPDATE, 'settings/config');
      setStatuses((prev) => ({
        ...prev,
        [field]: {
          type: 'error',
          text: err?.message || `Failed to save ${label} link.`,
        },
      }));
    } finally {
      setSavingField(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#09090b] border border-zinc-800 text-sky-400 flex items-center justify-center shrink-0">
            <Link2 size={18} />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Service Button Links</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Dedicated panel to manage external URLs for Team Leader and Team Trainer menu buttons.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-zinc-300 bg-[#09090b] border border-zinc-800 px-3 py-2 rounded-xl tabular-nums shrink-0 self-start sm:self-center">
          {activeCount} / {linkItems.length} Active
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {linkItems.map((item) => {
          const safeCurrent = sanitizeHttpUrl(values[item.field]);
          const isSaved = Boolean(sanitizeHttpUrl(item.savedUrl));
          const busy = savingField === item.field;
          const status = statuses[item.field];

          return (
            <form
              key={item.field}
              onSubmit={(e) => {
                e.preventDefault();
                void handleSave(item.field, item.label, values[item.field]);
              }}
              className="bg-[#111216] border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-white border border-zinc-200 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-white truncate">{item.label}</h4>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-1 rounded-lg border shrink-0 ${
                    isSaved
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                  }`}
                >
                  {isSaved ? 'Live' : 'Empty'}
                </span>
              </div>

              <div className="space-y-2">
                <input
                  type="url"
                  value={values[item.field]}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setValues((prev) => ({ ...prev, [item.field]: nextVal }));
                    setStatuses((prev) => {
                      const next = { ...prev };
                      delete next[item.field];
                      return next;
                    });
                  }}
                  placeholder={item.placeholder}
                  aria-label={`${item.label} URL`}
                  className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-sky-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
                />

                <div className="flex items-center justify-between gap-2">
                  <div>
                    {safeCurrent ? (
                      <a
                        href={safeCurrent}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
                      >
                        <span>Test Link</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="text-[11px] text-zinc-500">Enter https:// or http:// URL</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {values[item.field] && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSave(item.field, item.label, '')}
                        className="min-h-[38px] px-3 py-1.5 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[38px] px-4 py-1.5 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {busy ? 'Saving...' : 'Save Link'}
                    </button>
                  </div>
                </div>
              </div>

              {status && (
                <div
                  className={`text-xs font-medium px-3 py-2 rounded-xl border flex items-center gap-2 ${
                    status.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
                  }`}
                >
                  {status.type === 'success' ? (
                    <CheckCircle2 size={14} className="shrink-0" />
                  ) : (
                    <AlertTriangle size={14} className="shrink-0" />
                  )}
                  <span>{status.text}</span>
                </div>
              )}
            </form>
          );
        })}
      </div>
    </div>
  );
}
