import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  Eye,
  Fingerprint,
  LogOut,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
  TrendingUp,
  Upload,
  User as UserIcon,
  Users,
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
import { PWAInstallButton } from './PWAInstallModal';
import { CountdownTimer, StatusBadge } from './SharedUI';
import { compressAndConvertToBase64, formatBDT, getTimestampMs } from '../utils/helpers';
import { clearAllLeads, LeadsView } from './LeadsView';
import { AdminDownloadsCard } from './AppDownloadsModal';
import { sendPushToMember } from '../utils/notifications';
import {
  getAdminLocalCredential,
  isBiometricSupported,
  registerBiometricCredential,
  removeLocalBiometricCredential,
} from '../utils/biometrics';

// --- Admin Dashboard ---

export function AdminDashboard({
  onLogout,
  notifications,
  showNotifications,
  setShowNotifications,
  onUserView,
  appLogoUrl,
  isPWAInstalled,
  onOpenPWAInstall,
  appDownloads = [],
  downloadRedDot = false,
  leadSubmissionEnabled = true,
  alertsReady = false,
  onOpenPermissions,
}: {
  user: UserProfile;
  onLogout: () => void;
  notifications: RequestData[];
  showNotifications: boolean;
  setShowNotifications: (s: boolean) => void;
  onUserView: () => void;
  appLogoUrl?: string;
  isPWAInstalled: boolean;
  onOpenPWAInstall: () => void;
  appDownloads?: AppDownloadItem[];
  downloadRedDot?: boolean;
  leadSubmissionEnabled?: boolean;
  alertsReady?: boolean;
  onOpenPermissions?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<
    'seat_booking' | 'sure_shot' | 'withdraw' | 'leads' | 'members' | 'settings'
  >('seat_booking');
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [showAddMember, setShowAddMember] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberTab, setMemberTab] = useState<'leader' | 'trainer'>('leader');
  const [fingerprintFilter, setFingerprintFilter] = useState<'all' | 'fingerprint'>('all');
  const [revokingFingerprintId, setRevokingFingerprintId] = useState<string | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<TeamMember | null>(null);
  const [deletingMember, setDeletingMember] = useState(false);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'teamMembers'),
      (snapshot) => {
        setMembers(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'teamMembers')
    );
    return () => unsubscribe();
  }, []);

  const pendingCount = notifications.filter((n) => n.status === 'pending').length;

  return (
    <div className="flex-1 flex flex-col gap-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#111216] border border-zinc-800 text-indigo-400 flex items-center justify-center overflow-hidden shrink-0">
            {appLogoUrl ? (
              <img src={appLogoUrl} alt="Unity Earning" className="w-full h-full object-cover rounded-full" />
            ) : (
              <ShieldCheck size={18} />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white truncate">Admin Console</h2>
            <p className="text-[11px] text-zinc-500 hidden sm:block">
              Manage requests, team access, and portal settings
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton isInstalled={isPWAInstalled} onClick={onOpenPWAInstall} />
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
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  alertsReady ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className="hidden md:inline">{alertsReady ? 'Alerts ON' : 'Enable Alerts'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="min-h-[40px] px-3 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-xl relative transition-colors text-zinc-200 flex items-center gap-1.5 text-xs font-medium"
            title="Pending Notifications"
          >
            <Bell size={16} />
            {pendingCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onUserView}
            className="min-h-[40px] px-3 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors text-emerald-400 flex items-center gap-1.5 text-xs font-medium"
            title="Switch to User Portal"
          >
            <UserIcon size={16} />
            <span className="hidden sm:inline">User View</span>
          </button>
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

      {/* Navigation Tabs */}
      <nav className="grid grid-cols-3 sm:grid-cols-6 bg-[#111216] p-1 rounded-xl border border-zinc-800 gap-1">
        {(
          [
            { id: 'seat_booking', label: 'Seat Book' },
            { id: 'sure_shot', label: 'Sure Shot' },
            { id: 'withdraw', label: 'Withdraw' },
            { id: 'leads', label: 'Leads' },
            { id: 'members', label: 'Members' },
            { id: 'settings', label: 'Settings' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[40px] px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors truncate ${
              activeTab === tab.id
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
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

          return (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="grid grid-cols-2 bg-[#111216] p-1 rounded-xl border border-zinc-800 sm:w-80 gap-1">
                  <button
                    type="button"
                    onClick={() => setMemberTab('leader')}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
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
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                      memberTab === 'trainer'
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {TRANSLATIONS.TEAM_TRAINER}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddMember(true)}
                  className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs font-semibold"
                >
                  <Plus size={16} />
                  <span>{TRANSLATIONS.ADD_MEMBER}</span>
                </button>
              </div>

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

        {activeTab === 'settings' && (
          <AdminSettingsView
            requests={notifications}
            initialLogoUrl={appLogoUrl}
            appDownloads={appDownloads}
            downloadRedDot={downloadRedDot}
            leadSubmissionEnabled={leadSubmissionEnabled}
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
      {showNotifications && (
        <NotificationCenter
          notifications={notifications}
          onClose={() => setShowNotifications(false)}
        />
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
                    await deleteDoc(doc(db, 'teamMembers', memberToDelete.id));
                    setMemberToDelete(null);
                  } catch (err) {
                    console.error('Delete member error:', err);
                    handleFirestoreError(
                      err,
                      OperationType.DELETE,
                      `teamMembers/${memberToDelete.id}`
                    );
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
  const [statusFilter, setStatusFilter] = useState<'pending' | 'confirmed' | 'rejected'>('pending');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [viewingImagesData, setViewingImagesData] = useState<{
    req: RequestData;
    images: string[];
  } | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const all = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setRequests(all.filter((r) => r.type === 'sure_shot'));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'requests')
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const autoPurge = async () => {
      const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
      const now = Date.now();
      for (const req of requests) {
        const createdMs = getTimestampMs(req.createdAt);
        if (now - createdMs >= SIX_HOURS_MS) {
          try {
            await deleteDoc(doc(db, 'requests', req.id));
          } catch (e) {
            console.error('Failed to purge expired sure shot:', e);
          }
        }
      }
    };
    autoPurge();
    const interval = setInterval(autoPurge, 15000);
    return () => clearInterval(interval);
  }, [requests]);

  const handleUpdateStatus = async (id: string, newStatus: 'confirmed' | 'rejected') => {
    if (loadingId) return;
    setLoadingId(id);
    setActionError(null);
    const targetReq = requests.find((r) => r.id === id);
    try {
      await updateDoc(doc(db, 'requests', id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      if (targetReq?.submittedByUid) {
        const statusWord = newStatus === 'confirmed' ? 'Confirmed' : 'Rejected';
        const candidate = targetReq.senderName || targetReq.recipientName || 'Applicant';
        void sendPushToMember({
          memberId: targetReq.submittedByUid,
          title: `Sure Shot ${statusWord}`,
          body: `Your Sure Shot for ${candidate} was ${statusWord.toLowerCase()} by Admin.`,
          tag: `member-req-${id}-${newStatus}`,
          url: '/',
        });
      }
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || 'Failed to update status.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    setActionError(null);
    try {
      await deleteDoc(doc(db, 'requests', id));
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || 'Failed to delete request.');
    }
  };

  const dateFiltered = selectedDate
    ? requests.filter((req) => {
        if (!req.createdAt?.toDate) return false;
        const reqDate = req.createdAt.toDate().toISOString().split('T')[0];
        return reqDate === selectedDate;
      })
    : requests;

  const finalFiltered = dateFiltered.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-[#111216] p-3 rounded-xl border border-zinc-800 flex items-center gap-3">
          <Calendar size={16} className="text-zinc-400 shrink-0" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="flex-1 bg-[#09090b] border border-zinc-800 rounded-lg py-1.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="text-xs text-zinc-400 hover:text-white underline shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 bg-[#111216] p-1 rounded-xl border border-zinc-800 gap-1">
          {(['pending', 'confirmed', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[38px] rounded-lg capitalize text-xs font-semibold transition-colors ${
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

      {actionError && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3.5 rounded-xl flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} />
            {actionError}
          </span>
          <button type="button" onClick={() => setActionError(null)} className="text-rose-200">
            <X size={14} />
          </button>
        </div>
      )}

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
  const [statusFilter, setStatusFilter] = useState<
    'pending' | 'accepted' | 'confirmed' | 'rejected'
  >('pending');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [viewingImagesData, setViewingImagesData] = useState<{
    req: RequestData;
    images: string[];
  } | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'requests'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const all = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as RequestData));
        setRequests(all.filter((r) => (r.type || 'withdraw') === requestType));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'requests')
    );
    return () => unsubscribe();
  }, [requestType]);

  const handleUpdateStatus = async (
    id: string,
    newStatus: 'accepted' | 'confirmed' | 'rejected'
  ) => {
    if (loadingId) return;
    setLoadingId(id);
    setActionError(null);
    const targetReq = requests.find((r) => r.id === id);
    try {
      await updateDoc(doc(db, 'requests', id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      if (targetReq?.submittedByUid) {
        const typeLabel =
          (targetReq.type || requestType) === 'seat_booking'
            ? 'Seat Booking'
            : 'Withdrawal Request';
        const statusWord =
          newStatus === 'confirmed' ? 'Confirmed' : newStatus === 'accepted' ? 'Accepted' : 'Rejected';
        const candidate = targetReq.senderName || targetReq.recipientName || 'Applicant';
        const amountPart = targetReq.amount ? ` (${formatBDT(targetReq.amount)})` : '';
        void sendPushToMember({
          memberId: targetReq.submittedByUid,
          title: `${typeLabel} ${statusWord}`,
          body: `Your ${typeLabel} for ${candidate}${amountPart} was ${statusWord.toLowerCase()} by Admin.`,
          tag: `member-req-${id}-${newStatus}`,
          url: '/',
        });
      }
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || 'Failed to update request status.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    setActionError(null);
    try {
      await deleteDoc(doc(db, 'requests', id));
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || 'Failed to delete request.');
    }
  };

  const dateFiltered = selectedDate
    ? requests.filter((req) => {
        if (!req.createdAt?.toDate) return false;
        const reqDate = req.createdAt.toDate().toISOString().split('T')[0];
        return reqDate === selectedDate;
      })
    : requests;

  const finalFiltered = dateFiltered.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-[#111216] p-3 rounded-xl border border-zinc-800 flex items-center gap-3">
          <Calendar size={16} className="text-zinc-400 shrink-0" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="flex-1 bg-[#09090b] border border-zinc-800 rounded-lg py-1.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="text-xs text-zinc-400 hover:text-white underline shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 bg-[#111216] p-1 rounded-xl border border-zinc-800 gap-1">
          {(['pending', 'accepted', 'confirmed', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[38px] px-1 rounded-lg capitalize text-[11px] sm:text-xs font-semibold transition-colors truncate ${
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

      {actionError && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3.5 rounded-xl flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} />
            {actionError}
          </span>
          <button type="button" onClick={() => setActionError(null)} className="text-rose-200">
            <X size={14} />
          </button>
        </div>
      )}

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
}: {
  requests?: RequestData[];
  initialLogoUrl?: string;
  appDownloads: AppDownloadItem[];
  downloadRedDot: boolean;
  leadSubmissionEnabled: boolean;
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'config'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.userPin) setPin(data.userPin);
          if (data.stlPin) setStlPin(data.stlPin);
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
    try {
      if (requests && requests.length > 0) {
        for (const req of requests) {
          await deleteDoc(doc(db, 'requests', req.id));
        }
      }
      setConfirmClear(false);
    } catch (err) {
      console.error(err);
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
            Upload a circular logo displayed at the top of the login portal and dashboards.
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
          {pinError && (
            <p className="text-xs text-rose-400">{pinError}</p>
          )}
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
      <div className="bg-[#111216] p-5 sm:p-6 rounded-2xl border border-zinc-800 space-y-4 lg:col-span-2">
        <div>
          <h3 className="font-bold text-base text-white">STL Portal Access PIN (4-Digit)</h3>
          <p className="text-xs text-zinc-400 mt-1">
            Set the 4-digit passcode used in the middle STL tab on the login screen. STL users can search and view daily lead names without seeing who submitted them.
          </p>
        </div>
        <form onSubmit={handleSaveStlPin} className="flex flex-col sm:flex-row gap-3">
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
            className="flex-1 min-h-[48px] bg-[#09090b] border border-zinc-800 focus:border-emerald-500 rounded-xl py-3 px-4 text-lg tracking-widest font-mono tabular-nums text-white focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={stlLoading || stlPin.length !== 4}
            className="sm:w-52 min-h-[48px] py-2.5 px-5 bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors rounded-xl font-semibold flex items-center justify-center gap-2 text-xs uppercase tracking-wider shrink-0"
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
        {stlError && <p className="text-xs text-rose-400">{stlError}</p>}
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
              onClick={() => setConfirmClear(true)}
              disabled={clearing || !requests?.length}
              className="min-h-[44px] px-4 py-2.5 bg-rose-500/10 text-rose-400 hover:bg-rose-600 hover:text-white border border-rose-500/30 disabled:opacity-40 transition-colors rounded-xl font-semibold text-xs flex items-center justify-center gap-2 shrink-0"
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

// --- Admin Notification Center ---

function NotificationCenter({
  notifications,
  onClose,
}: {
  notifications: RequestData[];
  onClose: () => void;
}) {
  const pendingRequests = notifications.filter((n) => n.status === 'pending');

  const handleQuickApprove = async (id: string) => {
    const targetReq = notifications.find((n) => n.id === id);
    try {
      await updateDoc(doc(db, 'requests', id), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
      if (targetReq?.submittedByUid) {
        const typeLabel =
          targetReq.type === 'seat_booking'
            ? 'Seat Booking'
            : targetReq.type === 'sure_shot'
            ? 'Sure Shot'
            : 'Withdrawal Request';
        const candidate = targetReq.senderName || targetReq.recipientName || 'Applicant';
        const amountPart = targetReq.amount ? ` (${formatBDT(targetReq.amount)})` : '';
        void sendPushToMember({
          memberId: targetReq.submittedByUid,
          title: `${typeLabel} Accepted`,
          body: `Your ${typeLabel} for ${candidate}${amountPart} was accepted by Admin.`,
          tag: `member-req-${id}-accepted`,
          url: '/',
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div onClick={onClose} className="fixed inset-0 bg-black/75" aria-hidden="true" />
      <div className="relative w-full max-w-sm bg-[#111216] border-l border-zinc-800 flex flex-col z-10 h-full animate-modal-in">
        <div className="p-4 sm:p-5 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Bell className="text-indigo-400" size={18} />
            <span>{TRANSLATIONS.NOTIFICATIONS}</span>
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

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {pendingRequests.map((req) => (
            <div
              key={req.id}
              className="rounded-xl border bg-[#09090b] border-zinc-800 p-3.5 space-y-3"
            >
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-zinc-400">
                    {req.type === 'seat_booking'
                      ? 'Seat Booking'
                      : req.type === 'sure_shot'
                      ? 'Sure Shot'
                      : 'Withdrawal'}
                  </span>
                  <h3 className="font-semibold text-white text-sm mt-0.5 truncate">
                    {req.senderName || req.recipientName}
                  </h3>
                  {(req.senderNumber || req.whatsappNumber) && (
                    <p className="text-xs text-zinc-400 font-mono tabular-nums truncate">
                      {req.senderNumber || req.whatsappNumber}
                    </p>
                  )}
                </div>
                <p className="font-mono tabular-nums font-bold text-sm text-emerald-400 shrink-0">
                  {formatBDT(req.amount || 0)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleQuickApprove(req.id)}
                className="w-full min-h-[38px] py-2 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
              >
                <Check size={14} />
                <span>Accept Request</span>
              </button>
            </div>
          ))}

          {pendingRequests.length === 0 && (
            <div className="text-center py-28 text-zinc-500 space-y-2">
              <CheckCircle2 size={32} className="mx-auto opacity-30" />
              <p className="text-xs">No pending notifications</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
