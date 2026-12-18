import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Lock,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  db,
  doc,
  handleFirestoreError,
  OperationType,
  serverTimestamp,
  updateDoc,
} from '../lib/firebase';
import { TeamMember } from '../types';
import { FormalVerificationOverlay } from './FormalLoader';

export const MEETING_OPTIONS = [
  'Meeting 1',
  'Meeting 2',
  'Meeting 3',
  'Meeting 4',
  'Meeting 5',
] as const;

export const MEETING_LABELS: Record<(typeof MEETING_OPTIONS)[number], string> = {
  'Meeting 1': 'Meeting 1 · Morning Meeting',
  'Meeting 2': 'Meeting 2 · Evening Meeting',
  'Meeting 3': 'Meeting 3 · Night Meeting',
  'Meeting 4': 'Meeting 4 · Night Meeting',
  'Meeting 5': 'Meeting 5',
};

export function formatMeetingLabel(meeting?: string): string {
  if (!meeting) return '';
  return MEETING_LABELS[meeting as (typeof MEETING_OPTIONS)[number]] || meeting;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatLeadDateTime(createdAt: any): {
  dateStr: string;
  timeStr: string;
  fullTimeStr: string;
} {
  const dateObj: Date | null = createdAt?.toDate
    ? createdAt.toDate()
    : createdAt instanceof Date
    ? createdAt
    : null;

  if (!dateObj) {
    return {
      dateStr: 'Today',
      timeStr: 'Just now',
      fullTimeStr: 'Just now',
    };
  }

  return {
    dateStr: dateObj.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    timeStr: dateObj.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    fullTimeStr: dateObj.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

export function LeadNameModal({
  member,
  enabled = true,
  onClose,
  onMeetingSaved,
}: {
  member: TeamMember;
  enabled?: boolean;
  onClose: () => void;
  onMeetingSaved?: (meeting: string) => void;
}) {
  const [selectedMeeting, setSelectedMeeting] = useState<string>(member.defaultMeeting || '');
  const [savingMeeting, setSavingMeeting] = useState(false);
  const [leadInputs, setLeadInputs] = useState<string[]>(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCount, setSubmittedCount] = useState<number | null>(null);

  useEffect(() => {
    if (member.defaultMeeting && !selectedMeeting) {
      setSelectedMeeting(member.defaultMeeting);
    }
  }, [member.defaultMeeting]);

  const handleMeetingChange = async (value: string) => {
    setSelectedMeeting(value);
    setError(null);

    if (!MEETING_OPTIONS.includes(value as (typeof MEETING_OPTIONS)[number])) {
      return;
    }

    setSavingMeeting(true);
    try {
      await updateDoc(doc(db, 'teamMembers', member.id), {
        defaultMeeting: value,
        updatedAt: serverTimestamp(),
      });
      onMeetingSaved?.(value);
    } catch (err) {
      console.error('Failed to persist default meeting:', err);
      setError('Could not save your selected meeting. Please try again.');
    } finally {
      setSavingMeeting(false);
    }
  };

  const handleInputChange = (index: number, value: string) => {
    setError(null);
    setLeadInputs((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const filledLeads = leadInputs.map((v) => v.trim()).filter((v) => v.length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !enabled) return;

    if (!selectedMeeting || !MEETING_OPTIONS.includes(selectedMeeting as (typeof MEETING_OPTIONS)[number])) {
      setError('Please select a meeting (Meeting 1 to Meeting 5) before submitting.');
      return;
    }

    if (filledLeads.length === 0) {
      setError('Please enter at least one lead name.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (member.defaultMeeting !== selectedMeeting) {
        await updateDoc(doc(db, 'teamMembers', member.id), {
          defaultMeeting: selectedMeeting,
          updatedAt: serverTimestamp(),
        });
        onMeetingSaved?.(selectedMeeting);
      }

      const dateKey = getLocalDateKey();
      const baseTimeMs = Date.now();

      for (let i = 0; i < filledLeads.length; i++) {
        const sanitizedName = filledLeads[i].slice(0, 120);
        await addDoc(collection(db, 'leads'), {
          leadName: sanitizedName,
          meeting: selectedMeeting,
          dateKey,
          senderId: member.id,
          senderName: member.name,
          senderRole: member.role,
          batchOrder: baseTimeMs + i,
          createdAt: serverTimestamp(),
        });
      }

      setSubmittedCount(filledLeads.length);
      setLeadInputs(['', '', '', '', '', '']);
    } catch (err) {
      console.error('Lead submit error:', err);
      handleFirestoreError(err, OperationType.CREATE, 'leads');
      setError('Failed to submit lead names. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!enabled) {
    return (
      <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto animate-modal-in">
        <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
          <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
                aria-label="Back"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">Lead Name</h3>
                <p className="text-xs text-zinc-400 truncate">Portal currently unavailable</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] bg-[#111216] hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors border border-zinc-800 flex items-center justify-center shrink-0"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
          <div className="w-full max-w-md bg-[#111216] rounded-2xl border border-zinc-800 p-6 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-400 flex items-center justify-center mx-auto">
              <Lock size={24} />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-white">
                Currently this option is disabled
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Lead name submission has been temporarily turned off by the administrator. Please check back later.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Back to Profile
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto custom-scrollbar animate-modal-in">
      {submittedCount !== null && (
        <FormalVerificationOverlay
          title={
            submittedCount === 1
              ? '1 Lead Submitted'
              : `${submittedCount} Leads Submitted`
          }
          subtitle={`Saved under ${formatMeetingLabel(selectedMeeting)} for today`}
        />
      )}

      {/* Full-Screen Top Header */}
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-10 h-10 rounded-xl bg-[#111216] border border-zinc-800 text-indigo-400 flex items-center justify-center shrink-0 hidden sm:flex">
              <UserPlus size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white truncate">Lead Name</h3>
              <p className="text-xs text-zinc-400 truncate">
                Submit up to 6 lead names at once · {member.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] bg-[#111216] hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors border border-zinc-800 flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="bg-[#111216] rounded-2xl border border-zinc-800 p-5 sm:p-6">

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {/* Meeting Selector (permanently remembered on member account) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="lead-meeting-select"
                className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
              >
                <CalendarCheck2 size={14} className="text-emerald-400 shrink-0" />
                <span>Select Meeting</span>
              </label>
              {savingMeeting ? (
                <span className="text-[11px] text-zinc-400">Saving...</span>
              ) : selectedMeeting ? (
                <span className="text-[11px] text-emerald-400 font-medium">
                  Saved to account
                </span>
              ) : (
                <span className="text-[11px] text-zinc-500">Required</span>
              )}
            </div>

            <div className="relative">
              <select
                id="lead-meeting-select"
                value={selectedMeeting}
                onChange={(e) => handleMeetingChange(e.target.value)}
                required
                className="w-full min-h-[46px] appearance-none bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 pl-3.5 pr-10 text-sm font-medium text-white focus:outline-none transition-colors cursor-pointer"
              >
                <option value="" disabled className="bg-[#09090b] text-zinc-500">
                  Choose Meeting 1 – Meeting 5
                </option>
                {MEETING_OPTIONS.map((option) => (
                  <option key={option} value={option} className="bg-[#111216] text-white">
                    {formatMeetingLabel(option)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="text-zinc-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
              />
            </div>
            <p className="text-[11px] text-zinc-500">
              Once chosen, this meeting stays pre-selected on your account.
            </p>
          </div>

          {/* 5 Lead Name Inputs */}
          <div className="space-y-2.5 pt-1 border-t border-zinc-800/80">
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold text-zinc-200">Lead Names</span>
              <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                {filledLeads.length} / 6 entered
              </span>
            </div>

            <div className="space-y-2">
              {leadInputs.map((val, idx) => (
                <div key={idx} className="relative flex items-center">
                  <span className="absolute left-3.5 text-xs font-mono tabular-nums text-zinc-500 select-none">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={val}
                    maxLength={120}
                    onChange={(e) => handleInputChange(idx, e.target.value)}
                    placeholder={
                      idx === 0
                        ? 'Enter lead full name (required)'
                        : `Enter lead name ${idx + 1} (optional)`
                    }
                    className="w-full min-h-[44px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 pl-9 pr-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
                  />
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3 rounded-xl flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Buttons */}
          {submittedCount !== null ? (
            <div className="grid grid-cols-2 gap-2.5 pt-1 relative z-40">
              <button
                type="button"
                onClick={() => setSubmittedCount(null)}
                className="min-h-[44px] py-2.5 px-4 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
              >
                Add More
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] py-2.5 px-4 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 size={15} />
                <span>Done</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] py-2.5 px-4 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedMeeting || filledLeads.length === 0}
                className="min-h-[44px] py-2.5 px-4 bg-white hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-950 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full animate-formal-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    <span>
                      Submit{filledLeads.length > 0 ? ` (${filledLeads.length})` : ''}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>
        </div>
      </main>
    </div>
  );
}
