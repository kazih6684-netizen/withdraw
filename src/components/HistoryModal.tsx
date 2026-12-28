import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Clock,
  FileText,
  History as HistoryIcon,
  Search,
  Smartphone,
  Sparkles,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import {
  collection,
  db,
  handleFirestoreError,
  onSnapshot,
  OperationType,
  query,
  where,
} from '../lib/firebase';
import { limit } from 'firebase/firestore';
import { LeadRecord, RequestData, TeamMember, UserProfile } from '../types';
import { CountdownTimer, StatusBadge } from './SharedUI';
import { formatLeadDateTime, formatMeetingLabel } from './LeadModals';
import { formatBDT, getMySubmittedRequestIds } from '../utils/helpers';

export function HistoryModal({
  user,
  activeMember,
  history,
  onClose,
  onSelectInvoice,
  onSelectSureShotInvoice,
  onSelectWithdrawInvoice,
}: {
  user: UserProfile | null;
  activeMember?: TeamMember | null;
  history: RequestData[];
  onClose: () => void;
  onSelectInvoice?: (req: RequestData) => void;
  onSelectSureShotInvoice?: (req: RequestData) => void;
  onSelectWithdrawInvoice?: (req: RequestData) => void;
}) {
  const [subTab, setSubTab] = useState<'seat_booking' | 'sure_shot' | 'withdraw' | 'leads'>(
    'seat_booking'
  );
  const [memberLeads, setMemberLeads] = useState<LeadRecord[]>([]);
  const [leadsLoading, setLeadsLoading] = useState<boolean>(false);
  const [leadSearch, setLeadSearch] = useState<string>('');

  useEffect(() => {
    if (!activeMember?.id) {
      setMemberLeads([]);
      setLeadsLoading(false);
      return;
    }

    setLeadsLoading(true);
    const leadsQuery = query(
      collection(db, 'leads'),
      where('senderId', '==', activeMember.id),
      limit(300)
    );

    const unsubscribe = onSnapshot(
      leadsQuery,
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
          return bMs - aMs;
        });
        setMemberLeads(docs);
        setLeadsLoading(false);
      },
      (error) => {
        setLeadsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'leads');
      }
    );

    return () => unsubscribe();
  }, [activeMember?.id]);

  const mySubmittedIds = getMySubmittedRequestIds();
  const userFiltered = history.filter((req) => {
    if (activeMember) {
      const targetName = activeMember.name.trim().toLowerCase();
      const matchRecipient =
        req.recipientName && req.recipientName.trim().toLowerCase() === targetName;
      const matchLeader =
        req.counselorLeader && req.counselorLeader.trim().toLowerCase() === targetName;
      const matchMemberUid = req.submittedByUid === activeMember.id;
      return matchRecipient || matchLeader || matchMemberUid;
    }
    return mySubmittedIds.includes(req.id) || (user && req.senderId === user.uid);
  });

  const seatBookings = userFiltered.filter((h) => h.type === 'seat_booking');
  const sureShotBookings = userFiltered.filter((h) => h.type === 'sure_shot');
  const withdraws = userFiltered.filter((h) => h.type === 'withdraw' || (!h.type && h.amount > 0));

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    if (!q) return memberLeads;
    return memberLeads.filter(
      (lead) =>
        lead.leadName.toLowerCase().includes(q) ||
        lead.meeting.toLowerCase().includes(q) ||
        formatMeetingLabel(lead.meeting).toLowerCase().includes(q) ||
        lead.dateKey.toLowerCase().includes(q)
    );
  }, [memberLeads, leadSearch]);

  const filteredHistory =
    subTab === 'seat_booking'
      ? seatBookings
      : subTab === 'sure_shot'
      ? sureShotBookings
      : withdraws;

  const totalRecordCount = userFiltered.length + memberLeads.length;

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-hidden animate-modal-in">
      {/* Full-Screen Top Header */}
      <header className="shrink-0 bg-[#09090b] border-b border-zinc-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-10 h-10 rounded-xl bg-[#111216] border border-zinc-800 flex items-center justify-center text-zinc-200 shrink-0 hidden sm:flex">
              <HistoryIcon size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">Request History</h2>
              <p className="text-xs text-zinc-400 truncate">
                <span className="font-mono tabular-nums">{totalRecordCount}</span> total records
                {activeMember ? ` · ${activeMember.name}` : ''}
              </p>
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

      {/* Segment Tabs */}
      <div className="shrink-0 bg-[#09090b] border-b border-zinc-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 bg-[#111216] p-1 rounded-xl border border-zinc-800 gap-1">
            <button
              type="button"
              onClick={() => setSubTab('seat_booking')}
              className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                subTab === 'seat_booking'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles size={13} className="shrink-0" />
              <span>Seat ({seatBookings.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('sure_shot')}
              className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                subTab === 'sure_shot'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Zap size={13} className="shrink-0" />
              <span>Sure Shot ({sureShotBookings.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('withdraw')}
              className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                subTab === 'withdraw'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Banknote size={13} className="shrink-0" />
              <span>Withdraw ({withdraws.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('leads')}
              className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                subTab === 'leads'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <UserPlus size={13} className="shrink-0" />
              <span>Leads ({memberLeads.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5">
          {subTab === 'leads' ? (
            <div className="space-y-3">
              {memberLeads.length > 0 && (
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
                  />
                  <input
                    type="text"
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Search submitted lead names or meeting..."
                    className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-emerald-500 rounded-xl py-2 pl-9 pr-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
                  />
                </div>
              )}

              {leadsLoading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3">
                  <div className="w-7 h-7 border-2 border-zinc-800 border-t-emerald-500 rounded-full animate-formal-spin" />
                  <p className="text-xs text-zinc-400">Loading submitted leads...</p>
                </div>
              ) : filteredLeads.length > 0 ? (
                <div className="bg-[#09090b] border border-zinc-800 rounded-xl divide-y divide-zinc-800/80 overflow-hidden">
                  {filteredLeads.map((lead, idx) => {
                    const { dateStr, timeStr } = formatLeadDateTime(lead.createdAt);
                    return (
                      <div
                        key={lead.id}
                        className="p-3.5 flex items-center gap-3"
                      >
                        <span className="w-7 h-7 rounded-lg bg-[#111216] border border-zinc-800 text-zinc-400 font-mono tabular-nums text-[11px] font-semibold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-sm text-white truncate">
                            {lead.leadName}
                          </h3>
                          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5 flex-wrap">
                            <span className="font-mono tabular-nums">{dateStr}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-zinc-300">{timeStr}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-medium">
                              {formatMeetingLabel(lead.meeting)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-20 text-zinc-500 space-y-2">
                  <UserPlus size={32} className="mx-auto opacity-30" />
                  <p className="text-sm font-semibold text-zinc-300">
                    {leadSearch.trim() ? 'No matching leads found' : 'No Leads Submitted Yet'}
                  </p>
                  <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                    {leadSearch.trim()
                      ? 'Try searching with a different lead name or meeting.'
                      : 'Lead names you submit under Lead Name will appear here.'}
                  </p>
                </div>
              )}
            </div>
          ) : filteredHistory.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredHistory.map((req) => {
                const formattedDate = req.createdAt?.toDate
                  ? req.createdAt.toDate().toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Just now';

                if (req.type === 'sure_shot') {
                  return (
                    <div
                      key={req.id}
                      className="bg-[#09090b] p-4 rounded-xl border border-zinc-800 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800/80">
                          <span className="text-xs font-medium text-zinc-400 truncate">
                            Sure Shot · #{req.bookingSequence || 1} ·{' '}
                            <span className="font-mono text-zinc-300">{req.refId}</span>
                          </span>
                          <StatusBadge status={req.status || 'pending'} />
                        </div>

                        <div className="flex items-center justify-between text-xs py-1">
                          <span className="text-zinc-400">Payment Window</span>
                          <CountdownTimer
                            createdAt={req.createdAt}
                            expiresAt={req.expiresAt}
                            variant="compact"
                          />
                        </div>

                        <div className="space-y-1">
                          <h3 className="font-semibold text-white text-sm truncate">
                            {req.senderName || req.recipientName || 'Sure Shot Candidate'}
                          </h3>
                          {req.studentId && (
                            <p className="text-xs text-zinc-400 font-mono">
                              Student ID: <span className="text-zinc-200">{req.studentId}</span>
                            </p>
                          )}
                          {(req.whatsappNumber || req.senderNumber) && (
                            <p className="text-xs text-emerald-400 font-mono tabular-nums flex items-center gap-1.5">
                              <Smartphone size={12} />
                              <span>{req.whatsappNumber || req.senderNumber}</span>
                            </p>
                          )}
                          <p className="text-xs text-zinc-500 font-mono flex items-center gap-1.5 pt-0.5">
                            <Clock size={12} />
                            <span>{formattedDate}</span>
                          </p>
                        </div>
                      </div>

                      {onSelectSureShotInvoice && (
                        <button
                          type="button"
                          onClick={() => onSelectSureShotInvoice(req)}
                          className="w-full min-h-[40px] py-2 bg-[#181a20] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                        >
                          <FileText size={14} />
                          <span>View & Download Invoice</span>
                        </button>
                      )}
                    </div>
                  );
                }

                if (req.type === 'seat_booking') {
                  return (
                    <div
                      key={req.id}
                      className="bg-[#09090b] p-4 rounded-xl border border-zinc-800 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800/80">
                          <span className="text-xs font-medium text-zinc-400 truncate">
                            Seat Booking
                            {req.paymentMethod ? ` · ${req.paymentMethod}` : ''}
                            {req.refId ? ` · ${req.refId}` : ''}
                          </span>
                          <StatusBadge status={req.status || 'pending'} />
                        </div>

                        <div className="flex justify-between items-start gap-3">
                          <div className="space-y-1 min-w-0">
                            <h3 className="font-semibold text-white text-sm truncate">
                              {req.senderName || req.recipientName || 'Seat Candidate'}
                            </h3>
                            {req.senderName &&
                              req.recipientName &&
                              req.senderName !== req.recipientName && (
                                <p className="text-xs text-zinc-400 truncate">
                                  Counselor: <span className="text-zinc-200">{req.recipientName}</span>
                                </p>
                              )}
                            <p className="text-xs text-zinc-500 font-mono flex items-center gap-1.5">
                              <Clock size={12} />
                              <span>{formattedDate}</span>
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                              Fee
                            </p>
                            <p className="font-mono tabular-nums font-bold text-base text-emerald-400">
                              {formatBDT(req.amount)}
                            </p>
                          </div>
                        </div>

                        {(req.trxDigit || req.whatsappNumber || req.senderNumber) && (
                          <div className="pt-2 border-t border-zinc-800/80 space-y-1 text-xs font-mono">
                            {req.trxDigit && (
                              <div className="flex justify-between">
                                <span className="text-zinc-500 font-sans">Trx ID</span>
                                <span className="text-zinc-200">{req.trxDigit}</span>
                              </div>
                            )}
                            {(req.whatsappNumber || req.senderNumber) && (
                              <div className="flex justify-between">
                                <span className="text-zinc-500 font-sans">Phone</span>
                                <span className="text-emerald-400 tabular-nums">
                                  {req.whatsappNumber || req.senderNumber}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {onSelectInvoice && (
                        <button
                          type="button"
                          onClick={() => onSelectInvoice(req)}
                          className="w-full min-h-[40px] py-2 bg-[#181a20] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                        >
                          <FileText size={14} />
                          <span>View & Download Receipt</span>
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={req.id}
                    className="bg-[#09090b] p-4 rounded-xl border border-zinc-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800/80">
                      <span className="text-xs font-medium text-zinc-400 truncate">
                        Withdrawal{req.paymentMethod ? ` · ${req.paymentMethod}` : ''}
                      </span>
                      <StatusBadge status={req.status || 'pending'} />
                    </div>

                    <div className="flex justify-between items-start gap-3">
                      <div className="space-y-1 min-w-0">
                        <h3 className="font-semibold text-white text-sm truncate">
                          {req.senderName || req.recipientName || 'Withdrawal'}
                        </h3>
                        <p className="text-xs text-zinc-500 font-mono flex items-center gap-1.5">
                          <Clock size={12} />
                          <span>{formattedDate}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                          Amount
                        </p>
                        <p className="font-mono tabular-nums font-bold text-base text-emerald-400">
                          {formatBDT(req.amount)}
                        </p>
                      </div>
                    </div>

                    {(req.trxDigit || req.whatsappNumber || req.senderNumber) && (
                      <div className="pt-2 border-t border-zinc-800/80 space-y-1 text-xs font-mono">
                        {req.trxDigit && (
                          <div className="flex justify-between">
                            <span className="text-zinc-500 font-sans">Reference</span>
                            <span className="text-zinc-200">{req.trxDigit}</span>
                          </div>
                        )}
                        {(req.whatsappNumber || req.senderNumber) && (
                          <div className="flex justify-between">
                            <span className="text-zinc-500 font-sans">Account</span>
                            <span className="text-emerald-400 tabular-nums">
                              {req.whatsappNumber || req.senderNumber}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {req.note && (
                      <p className="text-xs text-zinc-400 italic pt-1 border-t border-zinc-800/80">
                        “{req.note}”
                      </p>
                    )}

                    {onSelectWithdrawInvoice && (
                      <button
                        type="button"
                        onClick={() => onSelectWithdrawInvoice(req)}
                        className="w-full min-h-[40px] py-2 bg-[#181a20] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                      >
                        <FileText size={14} />
                        <span>View & Download Invoice</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-20 text-zinc-500 space-y-2">
              <HistoryIcon size={32} className="mx-auto opacity-30" />
              <p className="text-sm font-semibold text-zinc-300">No Records Found</p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                Your {subTab === 'seat_booking' ? 'seat booking' : subTab === 'sure_shot' ? 'sure shot pre-booking' : 'withdrawal'} requests will appear here.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="shrink-0 bg-[#09090b] border-t border-zinc-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] py-2.5 bg-[#111216] hover:bg-zinc-800 text-zinc-200 font-semibold text-xs uppercase tracking-wider rounded-xl border border-zinc-800 transition-colors"
          >
            Back to Profile
          </button>
        </div>
      </footer>
    </div>
  );
}
