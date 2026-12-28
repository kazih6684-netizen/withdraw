import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  Power,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  db,
  deleteDoc,
  doc,
  handleFirestoreError,
  onSnapshot,
  OperationType,
  query,
  setDoc,
  where,
} from '../lib/firebase';
import { getDocs, limit, writeBatch } from 'firebase/firestore';
import { LeadRecord } from '../types';
import { MemberDesignBadge } from './MemberDesignBadge';
import {
  formatLeadDateTime,
  formatMeetingLabel,
  getLocalDateKey,
  MEETING_OPTIONS,
} from './LeadModals';

const DELETE_BATCH_LIMIT = 400;

export async function clearLeadsForDate(dateKey: string): Promise<number> {
  let totalDeleted = 0;
  while (true) {
    const snap = await getDocs(
      query(collection(db, 'leads'), where('dateKey', '==', dateKey), limit(DELETE_BATCH_LIMIT))
    );
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    totalDeleted += snap.size;
    if (snap.size < DELETE_BATCH_LIMIT) break;
  }
  return totalDeleted;
}

export async function clearAllLeads(): Promise<number> {
  let totalDeleted = 0;
  while (true) {
    const snap = await getDocs(query(collection(db, 'leads'), limit(DELETE_BATCH_LIMIT)));
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    totalDeleted += snap.size;
    if (snap.size < DELETE_BATCH_LIMIT) break;
  }
  return totalDeleted;
}

export function LeadsView({
  mode,
  leadSubmissionEnabled = true,
}: {
  mode: 'admin' | 'stl';
  leadSubmissionEnabled?: boolean;
}) {
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey());
  const [selectedMeeting, setSelectedMeeting] = useState<string>('all');
  const [togglingSubmission, setTogglingSubmission] = useState<boolean>(false);

  useEffect(() => {
    let timerId: number | undefined;

    const syncDate = () => {
      const latestToday = getLocalDateKey();
      setTodayKey((prevToday) => {
        if (latestToday !== prevToday) {
          setSelectedDate((prevSelected) =>
            prevSelected === prevToday ? latestToday : prevSelected
          );
          return latestToday;
        }
        return prevToday;
      });
    };

    const scheduleMidnightCheck = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1
      );
      const msUntilNextDay = Math.max(1000, nextMidnight.getTime() - now.getTime());
      timerId = window.setTimeout(() => {
        syncDate();
        scheduleMidnightCheck();
      }, msUntilNextDay);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncDate();
      }
    };

    scheduleMidnightCheck();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', syncDate);

    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', syncDate);
    };
  }, []);
  const [search, setSearch] = useState<string>('');
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [inspectedLead, setInspectedLead] = useState<LeadRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearMode, setConfirmClearMode] = useState<'day' | 'all' | null>(null);
  const [clearingLeads, setClearingLeads] = useState<boolean>(false);
  const [clearFeedback, setClearFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    const leadsRef = collection(db, 'leads');
    const q = query(
      leadsRef,
      where('dateKey', '==', selectedDate),
      limit(300)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as LeadRecord));
        docs.sort((a, b) => {
          const aMs = a.createdAt?.toMillis
            ? a.createdAt.toMillis()
            : typeof (a as any).batchOrder === 'number'
            ? (a as any).batchOrder
            : 0;
          const bMs = b.createdAt?.toMillis
            ? b.createdAt.toMillis()
            : typeof (b as any).batchOrder === 'number'
            ? (b as any).batchOrder
            : 0;
          return aMs - bMs;
        });
        setLeads(docs);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'leads');
      }
    );

    return () => unsubscribe();
  }, [selectedDate]);

  const handleDeleteLead = async (leadId: string) => {
    if (mode !== 'admin' || deletingId) return;
    setDeletingId(leadId);
    try {
      await deleteDoc(doc(db, 'leads', leadId));
      if (inspectedLead?.id === leadId) {
        setInspectedLead(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `leads/${leadId}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmClearLeads = async () => {
    if (mode !== 'admin' || !confirmClearMode || clearingLeads) return;
    setClearingLeads(true);
    setClearFeedback(null);
    try {
      const deletedCount =
        confirmClearMode === 'day'
          ? await clearLeadsForDate(selectedDate)
          : await clearAllLeads();
      setInspectedLead(null);
      setClearFeedback({
        type: 'success',
        text:
          confirmClearMode === 'day'
            ? `Cleared ${deletedCount} ${deletedCount === 1 ? 'lead' : 'leads'} for ${
                isToday ? 'today' : formattedSelectedDate
              }.`
            : `Cleared all ${deletedCount} ${deletedCount === 1 ? 'lead' : 'leads'} across all dates.`,
      });
      setConfirmClearMode(null);
    } catch (error) {
      setClearFeedback({
        type: 'error',
        text: 'Failed to clear lead records. Please try again.',
      });
      handleFirestoreError(error, OperationType.DELETE, 'leads');
    } finally {
      setClearingLeads(false);
    }
  };

  const filteredLeads = useMemo(() => {
    const queryLower = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (selectedMeeting !== 'all' && lead.meeting !== selectedMeeting) {
        return false;
      }
      if (queryLower && !lead.leadName.toLowerCase().includes(queryLower)) {
        return false;
      }
      return true;
    });
  }, [leads, selectedMeeting, search]);

  const isToday = selectedDate === todayKey;

  const formattedSelectedDate = useMemo(() => {
    if (!selectedDate) return '';
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (!y || !m || !d) return selectedDate;
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, [selectedDate]);

  const handleToggleLeadSubmission = async () => {
    if (mode !== 'admin' || togglingSubmission) return;
    setTogglingSubmission(true);
    setClearFeedback(null);
    const nextValue = !leadSubmissionEnabled;
    try {
      await setDoc(
        doc(db, 'settings', 'config'),
        { leadSubmissionEnabled: nextValue },
        { merge: true }
      );
      setClearFeedback({
        type: 'success',
        text: nextValue
          ? 'Lead Name submission is now ON for all Team Leaders & Trainers.'
          : 'Lead Name submission is now OFF. Members will see "Currently this option is disabled".',
      });
    } catch (error) {
      setClearFeedback({
        type: 'error',
        text: 'Failed to update Lead Name option status. Please try again.',
      });
      handleFirestoreError(error, OperationType.UPDATE, 'settings/config');
    } finally {
      setTogglingSubmission(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Admin-Only Lead Name Portal ON / OFF Switch */}
      {mode === 'admin' && (
        <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                leadSubmissionEnabled
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              <Power size={17} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                Lead Name Submission: {leadSubmissionEnabled ? 'ON' : 'OFF'}
              </p>
              <p className="text-xs text-zinc-400">
                {leadSubmissionEnabled
                  ? 'Team Leaders and Trainers can currently submit lead names.'
                  : 'Disabled — members see "Currently this option is disabled".'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={togglingSubmission}
            onClick={handleToggleLeadSubmission}
            className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 ${
              leadSubmissionEnabled
                ? 'bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border-rose-500/30'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500/40'
            }`}
          >
            <Power size={14} />
            <span>
              {togglingSubmission
                ? 'Updating...'
                : leadSubmissionEnabled
                ? 'Turn OFF'
                : 'Turn ON'}
            </span>
          </button>
        </div>
      )}

      {/* Search + Date + Meeting Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Search Bar */}
        <div className="relative md:col-span-5">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            size={16}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by lead name..."
            className="w-full min-h-[46px] bg-[#111216] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
          />
        </div>

        {/* Date Picker (Resets to Today daily) */}
        <div className="md:col-span-4 bg-[#111216] px-3 py-1.5 rounded-xl border border-zinc-800 flex items-center gap-2.5 min-h-[46px]">
          <Calendar size={16} className="text-zinc-400 shrink-0" />
          <input
            type="date"
            value={selectedDate}
            max={todayKey}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="flex-1 bg-[#09090b] border border-zinc-800 rounded-lg py-1.5 px-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 whitespace-nowrap shrink-0"
            >
              Today
            </button>
          )}
        </div>

        {/* Meeting Filter */}
        <div className="relative md:col-span-3">
          <select
            value={selectedMeeting}
            onChange={(e) => setSelectedMeeting(e.target.value)}
            className="w-full min-h-[46px] appearance-none bg-[#111216] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 pl-3.5 pr-9 text-xs font-semibold text-white focus:outline-none transition-colors cursor-pointer"
          >
            <option value="all" className="bg-[#111216] text-white">
              All Meetings
            </option>
            {MEETING_OPTIONS.map((option) => (
              <option key={option} value={option} className="bg-[#111216] text-white">
                {formatMeetingLabel(option)}
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            className="text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
          />
        </div>
      </div>

      {/* Daily Summary Line & Admin Clear Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1">
        <div className="flex items-center justify-between sm:justify-start gap-3 text-xs text-zinc-400">
          <span className="truncate">
            {isToday ? 'Today' : formattedSelectedDate}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums text-zinc-200 font-semibold">
              {filteredLeads.length}
            </span>{' '}
            {filteredLeads.length === 1 ? 'lead' : 'leads'}
            {selectedMeeting !== 'all' ? ` · ${formatMeetingLabel(selectedMeeting)}` : ''}
          </span>
          {mode !== 'admin' && isToday && (
            <span className="text-[11px] text-zinc-500 shrink-0">
              Resets daily · Use calendar for past days
            </span>
          )}
        </div>

        {mode === 'admin' && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={clearingLeads || leads.length === 0}
              onClick={() => {
                setClearFeedback(null);
                setConfirmClearMode('day');
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#111216] hover:bg-rose-500/15 text-zinc-300 hover:text-rose-300 border border-zinc-800 hover:border-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              <Trash2 size={13} />
              <span>Clear {isToday ? 'Today' : 'Day'}</span>
            </button>
            <button
              type="button"
              disabled={clearingLeads}
              onClick={() => {
                setClearFeedback(null);
                setConfirmClearMode('all');
              }}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Trash2 size={13} />
              <span>Clear All Data</span>
            </button>
          </div>
        )}
      </div>

      {mode === 'admin' && clearFeedback && (
        <div
          className={`text-xs font-medium px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
            clearFeedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {clearFeedback.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0" />
            ) : (
              <AlertTriangle size={15} className="shrink-0" />
            )}
            <span>{clearFeedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setClearFeedback(null)}
            className="text-current/70 hover:text-current p-0.5"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Leads List */}
      {loading ? (
        <div className="py-16 bg-[#111216] border border-zinc-800 rounded-xl flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-2 border-zinc-800 border-t-emerald-500 rounded-full animate-formal-spin" />
          <p className="text-xs text-zinc-400">Loading leads...</p>
        </div>
      ) : filteredLeads.length > 0 ? (
        <div className="bg-[#111216] border border-zinc-800 rounded-2xl divide-y divide-zinc-800/80 overflow-hidden">
          {filteredLeads.map((lead, idx) => {
            const { dateStr, timeStr } = formatLeadDateTime(lead.createdAt);

            return (
              <div
                key={lead.id}
                className="p-3.5 sm:p-4 flex items-start sm:items-center justify-between gap-3 hover:bg-[#181a20]/70 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                  {/* Sequential Number */}
                  <span className="w-8 h-8 rounded-lg bg-[#09090b] border border-zinc-800 text-zinc-300 font-mono tabular-nums text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                    {idx + 1}
                  </span>

                  {/* Lead Name + Date & Time Below */}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-base sm:text-[17px] text-white leading-snug whitespace-normal break-words">
                      {lead.leadName}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-400 mt-1 flex-wrap">
                      <span className="font-mono tabular-nums">{dateStr}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-zinc-300">{timeStr}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-indigo-400 font-medium">
                        {formatMeetingLabel(lead.meeting)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Admin-Only Sender Info Icon & Delete Action */}
                {mode === 'admin' && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setInspectedLead(lead)}
                      className="min-h-[38px] min-w-[38px] p-2 rounded-lg bg-[#09090b] hover:bg-indigo-600/20 text-zinc-300 hover:text-indigo-300 border border-zinc-800 hover:border-indigo-500/40 transition-colors flex items-center justify-center"
                      title="View submission details"
                      aria-label="View who submitted this lead"
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === lead.id}
                      onClick={() => handleDeleteLead(lead.id)}
                      className="min-h-[38px] min-w-[38px] p-2 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 transition-colors flex items-center justify-center disabled:opacity-50"
                      title="Delete lead"
                      aria-label="Delete lead"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 bg-[#111216] border border-zinc-800 rounded-2xl text-zinc-500 space-y-2">
          <Users size={34} className="mx-auto opacity-30" />
          <p className="text-sm font-medium text-zinc-300">
            {search.trim()
              ? 'No matching leads found'
              : isToday
              ? 'No leads submitted today yet'
              : `No leads recorded on ${formattedSelectedDate}`}
          </p>
          <p className="text-xs text-zinc-500">
            {isToday
              ? 'Leads submitted by Team Leaders and Trainers will appear here.'
              : 'Select another date from the calendar to view historical entries.'}
          </p>
        </div>
      )}

      {/* Admin-Only Submission Details Modal */}
      {mode === 'admin' && inspectedLead && (() => {
        const { dateStr, fullTimeStr } = formatLeadDateTime(inspectedLead.createdAt);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              onClick={() => setInspectedLead(null)}
              className="fixed inset-0 bg-black/80"
              aria-hidden="true"
            />
            <div className="relative w-full max-w-sm bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-6 z-10 space-y-4 animate-modal-in">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2 text-indigo-400">
                  <UserCheck size={17} />
                  <h3 className="text-sm font-bold text-white">Lead Submission Details</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedLead(null)}
                  className="p-1.5 text-zinc-500 hover:text-white rounded-lg transition-colors"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3">
                <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3.5">
                  <p className="text-[11px] font-medium text-zinc-500">Lead Name</p>
                  <p className="text-lg font-bold text-white mt-0.5 whitespace-normal break-words leading-snug">
                    {inspectedLead.leadName}
                  </p>
                </div>

                <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3.5 flex items-center gap-3">
                  <MemberDesignBadge
                    name={inspectedLead.senderName}
                    role={inspectedLead.senderRole}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-zinc-500">Submitted By</p>
                    <p className="text-sm font-semibold text-white truncate">
                      {inspectedLead.senderName}
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {inspectedLead.senderRole === 'leader' ? 'Team Leader' : 'Team Trainer'}
                    </p>
                  </div>
                </div>

                <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500">Meeting</span>
                    <span className="text-indigo-400 font-semibold text-right">
                      {formatMeetingLabel(inspectedLead.meeting)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 flex items-center gap-1.5">
                      <Calendar size={12} /> Date
                    </span>
                    <span className="font-mono tabular-nums text-zinc-200">{dateStr}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 flex items-center gap-1.5">
                      <Clock size={12} /> Exact Time
                    </span>
                    <span className="font-mono tabular-nums text-emerald-400">{fullTimeStr}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deletingId === inspectedLead.id}
                  onClick={() => handleDeleteLead(inspectedLead.id)}
                  className="min-h-[42px] py-2 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/25 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedLead(null)}
                  className="min-h-[42px] py-2 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl text-xs font-semibold transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Admin-Only Clear Leads Confirmation Modal */}
      {mode === 'admin' && confirmClearMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => !clearingLeads && setConfirmClearMode(null)}
            className="fixed inset-0 bg-black/80"
            aria-hidden="true"
          />
          <div className="relative w-full max-w-sm bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-6 z-10 space-y-4 animate-modal-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-rose-400">
                <div className="w-9 h-9 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center shrink-0">
                  <AlertTriangle size={18} />
                </div>
                <h3 className="text-sm font-bold text-white">
                  {confirmClearMode === 'day'
                    ? `Clear ${isToday ? "Today's" : formattedSelectedDate} Leads`
                    : 'Clear All Lead Names'}
                </h3>
              </div>
              <button
                type="button"
                disabled={clearingLeads}
                onClick={() => setConfirmClearMode(null)}
                className="p-1 text-zinc-500 hover:text-white rounded-lg transition-colors disabled:opacity-40"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              {confirmClearMode === 'day' ? (
                <>
                  This will permanently remove{' '}
                  <span className="font-mono tabular-nums text-white font-semibold">
                    {leads.length}
                  </span>{' '}
                  {leads.length === 1 ? 'lead' : 'leads'} submitted on{' '}
                  <span className="text-zinc-200 font-medium">
                    {isToday ? 'today' : formattedSelectedDate}
                  </span>{' '}
                  from Admin, STL, and member Lead History.
                </>
              ) : (
                <>
                  This will permanently delete <span className="text-white font-semibold">every lead name</span> across all dates from Admin, STL, and member Lead History. This action cannot be undone.
                </>
              )}
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={clearingLeads}
                onClick={() => setConfirmClearMode(null)}
                className="min-h-[42px] py-2 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingLeads}
                onClick={handleConfirmClearLeads}
                className="min-h-[42px] py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {clearingLeads ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-formal-spin" />
                    <span>Clearing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>
                      {confirmClearMode === 'day' ? 'Delete Day' : 'Delete All'}
                    </span>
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
