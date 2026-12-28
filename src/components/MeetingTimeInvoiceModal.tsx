import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Download,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  db,
  deleteDoc,
  doc,
  handleFirestoreError,
  onSnapshot,
  OperationType,
  query,
  serverTimestamp,
  where,
} from '../lib/firebase';
import { MeetingTimeInvoiceRecord, TeamMember } from '../types';
import { FormalInvoiceSheet } from './FormalInvoiceSheet';
import { getTimestampMs } from '../utils/helpers';

const DEFAULT_MEETING_TIMES = ['11:00 AM', '03:00 PM', '06:30 PM', '07:00 PM', '07:30 PM'];

function randomDigits(length: number): string {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return String(Math.floor(min + Math.random() * (max - min + 1)));
}

function generateIdCode(): string {
  return randomDigits(6);
}

function generateMeetingCode(): string {
  return randomDigits(5);
}

function generateSeatCode(): string {
  return `UE-PRO-${randomDigits(4)}`;
}

function formatTimeInputTo12Hour(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    let hours = Number(match24[1]);
    const minutes = match24[2];
    if (hours >= 0 && hours <= 23 && Number(minutes) <= 59) {
      const suffix = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      return `${String(hours).padStart(2, '0')}:${minutes} ${suffix}`;
    }
  }
  return trimmed.toUpperCase();
}

function formatInvoiceDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatInvoiceDateTime(ms: number): string {
  return new Date(ms).toLocaleString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function loadSavedCounsellor(member: TeamMember): string {
  try {
    const stored = localStorage.getItem(`unity_mti_counsellor_${member.id}`);
    if (stored && stored.trim()) return stored.trim();
  } catch {
    // ignore storage errors
  }
  return member.name;
}

function loadCustomTimes(memberId: string): string[] {
  try {
    const raw = localStorage.getItem(`unity_mti_custom_times_${memberId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
    }
  } catch {
    // ignore
  }
  return [];
}

function saveCustomTimes(memberId: string, times: string[]) {
  try {
    localStorage.setItem(`unity_mti_custom_times_${memberId}`, JSON.stringify(times));
  } catch {
    // ignore
  }
}

export function MeetingTimeInvoiceModal({
  member,
  appLogoUrl,
  onClose,
}: {
  member: TeamMember;
  appLogoUrl?: string;
  onClose: () => void;
}) {
  const [viewMode, setViewMode] = useState<'form' | 'invoice' | 'history'>('form');

  // Form fields
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [idCode, setIdCode] = useState(() => generateIdCode());
  const [meetingCode, setMeetingCode] = useState(() => generateMeetingCode());
  const [seatCode, setSeatCode] = useState(() => generateSeatCode());
  const [counsellorName, setCounsellorName] = useState(() => loadSavedCounsellor(member));
  const [counsellorSavedNotice, setCounsellorSavedNotice] = useState(false);

  // Meeting times (preset + user-added custom)
  const [customTimes, setCustomTimes] = useState<string[]>(() => loadCustomTimes(member.id));
  const [meetingTime, setMeetingTime] = useState<string>('07:00 PM');
  const [showAddCustomTime, setShowAddCustomTime] = useState(false);
  const [customTimeInput, setCustomTimeInput] = useState('19:30');
  const [customTimeError, setCustomTimeError] = useState('');

  // Status & clipboard feedback
  const [pasteFeedback, setPasteFeedback] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Invoice preview & download
  const [activeInvoice, setActiveInvoice] = useState<MeetingTimeInvoiceRecord | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const invoiceRef = useRef<HTMLDivElement>(null);

  // History
  const [historyList, setHistoryList] = useState<MeetingTimeInvoiceRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historySearch, setHistorySearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'meetingTimeInvoices'),
      where('memberId', '==', member.id)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as MeetingTimeInvoiceRecord)
        );
        items.sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setHistoryList(items);
        setHistoryLoading(false);
      },
      (err) => {
        console.error('Failed to load meeting time invoices:', err);
        setHistoryLoading(false);
      }
    );
    return () => unsubscribe();
  }, [member.id]);

  const allMeetingTimes = useMemo(() => {
    const merged = [...DEFAULT_MEETING_TIMES];
    for (const t of customTimes) {
      if (!merged.some((item) => item.toLowerCase() === t.toLowerCase())) {
        merged.push(t);
      }
    }
    return merged;
  }, [customTimes]);

  const filteredHistory = useMemo(() => {
    const needle = historySearch.trim().toLowerCase();
    if (!needle) return historyList;
    return historyList.filter(
      (item) =>
        item.fullName.toLowerCase().includes(needle) ||
        item.phoneNumber.toLowerCase().includes(needle) ||
        item.seatCode.toLowerCase().includes(needle) ||
        item.idCode.toLowerCase().includes(needle) ||
        item.meetingCode.toLowerCase().includes(needle) ||
        item.meetingTime.toLowerCase().includes(needle)
    );
  }, [historyList, historySearch]);

  const resetFormForNewInvoice = () => {
    setFullName('');
    setPhoneNumber('');
    setIdCode(generateIdCode());
    setMeetingCode(generateMeetingCode());
    setSeatCode(generateSeatCode());
    setCounsellorName(loadSavedCounsellor(member));
    setFormError('');
    setPasteFeedback('');
    setDownloadSuccess(false);
    setViewMode('form');
  };

  const handlePastePhone = async () => {
    setPasteFeedback('');
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setPasteFeedback('Clipboard paste is unavailable in this browser.');
        return;
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setPasteFeedback('Clipboard is empty.');
        return;
      }
      setPhoneNumber(text.slice(0, 40));
      setFormError('');
    } catch {
      setPasteFeedback('Allow clipboard permission or paste directly into the field.');
    }
  };

  const handleSaveCounsellor = () => {
    const trimmed = counsellorName.trim();
    if (!trimmed) {
      setFormError('Enter a counsellor name before saving as default.');
      return;
    }
    try {
      localStorage.setItem(`unity_mti_counsellor_${member.id}`, trimmed);
      setCounsellorSavedNotice(true);
      setTimeout(() => setCounsellorSavedNotice(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleAddCustomTime = () => {
    setCustomTimeError('');
    const formatted = formatTimeInputTo12Hour(customTimeInput);
    if (!formatted) {
      setCustomTimeError('Please select or enter a valid time.');
      return;
    }
    if (formatted.length > 32) {
      setCustomTimeError('Time label is too long.');
      return;
    }
    if (!allMeetingTimes.some((t) => t.toLowerCase() === formatted.toLowerCase())) {
      const next = [...customTimes, formatted];
      setCustomTimes(next);
      saveCustomTimes(member.id, next);
    }
    setMeetingTime(formatted);
    setShowAddCustomTime(false);
    setFormError('');
  };

  const handleRemoveCustomTime = (timeToRemove: string) => {
    const next = customTimes.filter((t) => t !== timeToRemove);
    setCustomTimes(next);
    saveCustomTimes(member.id, next);
    if (meetingTime === timeToRemove) {
      setMeetingTime(DEFAULT_MEETING_TIMES[3]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanPhone = phoneNumber.trim();
    const cleanIdCode = idCode.trim() || generateIdCode();
    const cleanMeetingCode = meetingCode.trim() || generateMeetingCode();
    const cleanSeatCode = seatCode.trim() || generateSeatCode();
    const cleanCounsellor = counsellorName.trim() || member.name;
    const cleanTime = meetingTime.trim();

    if (!cleanName) {
      setFormError('Please enter the candidate full name.');
      return;
    }
    if (!cleanPhone) {
      setFormError('Please enter a valid phone number.');
      return;
    }
    if (!cleanTime) {
      setFormError('Please select a meeting time.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const payload = {
        invoiceNumber: cleanSeatCode,
        fullName: cleanName.slice(0, 120),
        phoneNumber: cleanPhone.slice(0, 40),
        idCode: cleanIdCode.slice(0, 40),
        meetingCode: cleanMeetingCode.slice(0, 40),
        seatCode: cleanSeatCode.slice(0, 40),
        counsellorName: cleanCounsellor.slice(0, 120),
        meetingTime: cleanTime.slice(0, 40),
        memberId: member.id,
        memberName: member.name.slice(0, 120),
        memberRole: member.role,
        createdAt: serverTimestamp(),
      };
      const docRef = await addDoc(collection(db, 'meetingTimeInvoices'), payload);

      // Keep counsellor name auto-saved for convenience
      try {
        localStorage.setItem(`unity_mti_counsellor_${member.id}`, cleanCounsellor.slice(0, 120));
      } catch {
        // ignore
      }

      const createdRecord: MeetingTimeInvoiceRecord = {
        id: docRef.id,
        invoiceNumber: payload.invoiceNumber,
        fullName: payload.fullName,
        phoneNumber: payload.phoneNumber,
        idCode: payload.idCode,
        meetingCode: payload.meetingCode,
        seatCode: payload.seatCode,
        counsellorName: payload.counsellorName,
        meetingTime: payload.meetingTime,
        memberId: payload.memberId,
        memberName: payload.memberName,
        memberRole: payload.memberRole,
        createdAt: Date.now(),
      };

      setActiveInvoice(createdRecord);
      setDownloadSuccess(false);
      setViewMode('invoice');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'meetingTimeInvoices');
      setFormError('Could not save this invoice. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!invoiceRef.current || !activeInvoice) return;
    setDownloading(true);
    setDownloadSuccess(false);
    try {
      const dataUrl = await toPng(invoiceRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
      });
      const safeName = activeInvoice.seatCode.replace(/[^a-zA-Z0-9_-]/g, '_');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `Meeting_Time_Invoice_${safeName}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to capture meeting time invoice:', err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  const handleDeleteInvoice = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, 'meetingTimeInvoices', id));
      setConfirmDeleteId(null);
      if (activeInvoice?.id === id) {
        setActiveInvoice(null);
        setViewMode('history');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `meetingTimeInvoices/${id}`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F4F6FA] text-slate-900 flex flex-col overflow-y-auto animate-modal-in">
      {/* Sticky White Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200/80 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'form') {
                  onClose();
                } else {
                  setViewMode('form');
                }
              }}
              className="min-h-[40px] px-2.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-950 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">{viewMode === 'form' ? 'Back' : 'Form'}</span>
            </button>
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#0F2B5B] truncate">
                Counselling Meeting
              </p>
              <h2 className="text-sm sm:text-base font-bold text-slate-950 truncate">
                {viewMode === 'form'
                  ? 'Meeting Time Invoice'
                  : viewMode === 'history'
                  ? 'Invoice History'
                  : 'Official Meeting Invoice'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'history' ? 'form' : 'history')}
              className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'history'
                  ? 'bg-[#0F2B5B] border-[#0F2B5B] text-white'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-950'
              }`}
            >
              <History size={15} />
              <span>History</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  viewMode === 'history'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {historyList.length}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-950 rounded-xl transition-colors flex items-center justify-center"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-10">
        {/* --- VIEW 1: SEAT BOOKING FORM --- */}
        {viewMode === 'form' && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200/80 shadow-xs rounded-3xl p-5 sm:p-6 space-y-4"
          >
            <div className="text-center pb-3 border-b border-slate-100">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0F2B5B]">
                Counselling Meeting
              </p>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-950 mt-1 tracking-tight">
                Seat Booking Form
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Complete the details below to generate an official meeting invoice
              </p>
            </div>

            {/* Full Name */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="mti-full-name"
                  className="text-[11px] font-bold uppercase tracking-wider text-slate-700"
                >
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">Candidate Name</span>
              </div>
              <input
                id="mti-full-name"
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Enter full name"
                className="w-full min-h-[46px] bg-slate-50 border border-slate-200 focus:border-[#0F2B5B] focus:bg-white rounded-xl px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
            </div>

            {/* Phone Number + Paste */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="mti-phone"
                  className="text-[11px] font-bold uppercase tracking-wider text-slate-700"
                >
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">Mobile Number</span>
              </div>
              <div className="flex gap-2">
                <input
                  id="mti-phone"
                  type="tel"
                  required
                  maxLength={40}
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="Enter mobile number"
                  className="flex-1 min-w-0 min-h-[46px] bg-slate-50 border border-slate-200 focus:border-[#0F2B5B] focus:bg-white rounded-xl px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none transition-colors font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => void handlePastePhone()}
                  className="min-h-[46px] px-3.5 bg-[#0F2B5B] hover:bg-[#173d7c] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <ClipboardPaste size={15} />
                  <span>Paste</span>
                </button>
              </div>
              {pasteFeedback && (
                <p className="text-[11px] text-amber-600 font-medium">{pasteFeedback}</p>
              )}
            </div>

            {/* ID Code & Meeting Code */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="mti-id-code"
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-700"
                  >
                    ID Code
                  </label>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Editable
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="mti-id-code"
                    type="text"
                    maxLength={40}
                    value={idCode}
                    onChange={(e) => setIdCode(e.target.value)}
                    className="w-full min-h-[46px] bg-slate-50 border border-slate-200 focus:border-[#0F2B5B] focus:bg-white rounded-xl pl-3.5 pr-10 py-2.5 text-sm font-mono font-semibold tabular-nums text-slate-950 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setIdCode(generateIdCode())}
                    title="Generate new ID code"
                    aria-label="Generate new ID code"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="mti-meeting-code"
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-700"
                  >
                    Meeting Code
                  </label>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Editable
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="mti-meeting-code"
                    type="text"
                    maxLength={40}
                    value={meetingCode}
                    onChange={(e) => setMeetingCode(e.target.value)}
                    className="w-full min-h-[46px] bg-slate-50 border border-slate-200 focus:border-[#0F2B5B] focus:bg-white rounded-xl pl-3.5 pr-10 py-2.5 text-sm font-mono font-semibold tabular-nums text-slate-950 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setMeetingCode(generateMeetingCode())}
                    title="Generate new meeting code"
                    aria-label="Generate new meeting code"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Seat Code */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="mti-seat-code"
                  className="text-[11px] font-bold uppercase tracking-wider text-slate-700"
                >
                  Seat Code
                </label>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Editable
                </span>
              </div>
              <div className="relative">
                <input
                  id="mti-seat-code"
                  type="text"
                  maxLength={40}
                  value={seatCode}
                  onChange={(e) => setSeatCode(e.target.value)}
                  className="w-full min-h-[46px] bg-slate-50 border border-slate-200 focus:border-[#0F2B5B] focus:bg-white rounded-xl pl-3.5 pr-10 py-2.5 text-sm font-mono font-semibold tabular-nums text-slate-950 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setSeatCode(generateSeatCode())}
                  title="Generate new seat code"
                  aria-label="Generate new seat code"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>

            {/* Counsellor Name (Fixed / Auto-Save) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="mti-counsellor"
                  className="text-[11px] font-bold uppercase tracking-wider text-slate-700 truncate"
                >
                  Counsellor Name{' '}
                  <span className="text-emerald-600 font-semibold normal-case tracking-normal">
                    (Auto-saved)
                  </span>
                </label>
                <button
                  type="button"
                  onClick={handleSaveCounsellor}
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors shrink-0 ${
                    counsellorSavedNotice
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-[#0F2B5B]'
                  }`}
                >
                  {counsellorSavedNotice ? 'Saved' : 'Save Default'}
                </button>
              </div>
              <input
                id="mti-counsellor"
                type="text"
                maxLength={120}
                value={counsellorName}
                onChange={(e) => setCounsellorName(e.target.value)}
                placeholder="Enter counsellor name"
                className="w-full min-h-[46px] bg-slate-50 border border-slate-200 focus:border-[#0F2B5B] focus:bg-white rounded-xl px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
            </div>

            {/* Meeting Time Selection + Custom Time Creator */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Meeting Time <span className="text-rose-500">*</span>
                </span>
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 tabular-nums">
                  <Check size={14} />
                  <span>{meetingTime}</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {allMeetingTimes.map((timeLabel) => {
                  const isSelected = meetingTime === timeLabel;
                  const isCustom = !DEFAULT_MEETING_TIMES.includes(timeLabel);
                  return (
                    <div key={timeLabel} className="relative group">
                      <button
                        type="button"
                        onClick={() => {
                          setMeetingTime(timeLabel);
                          if (formError) setFormError('');
                        }}
                        className={`w-full min-h-[46px] px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold tabular-nums transition-all flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#0F2B5B] border-[#0F2B5B] text-white shadow-sm'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <Clock
                          size={14}
                          className={isSelected ? 'text-sky-200 shrink-0' : 'text-slate-400 shrink-0'}
                        />
                        <span className="truncate">{timeLabel}</span>
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomTime(timeLabel)}
                          title={`Remove ${timeLabel}`}
                          aria-label={`Remove ${timeLabel}`}
                          className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full border flex items-center justify-center text-[10px] transition-colors ${
                            isSelected
                              ? 'bg-white border-slate-300 text-rose-600 hover:bg-rose-50'
                              : 'bg-white border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200'
                          }`}
                        >
                          <X size={11} />
                        </button>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setShowAddCustomTime((prev) => !prev);
                    setCustomTimeError('');
                  }}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-[#0F2B5B] bg-white hover:bg-slate-50 text-slate-700 hover:text-[#0F2B5B] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus size={15} />
                  <span>Custom</span>
                </button>
              </div>

              {showAddCustomTime && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
                  <label
                    htmlFor="mti-custom-time"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Add Custom Meeting Time
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="mti-custom-time"
                      type="time"
                      value={customTimeInput}
                      onChange={(e) => {
                        setCustomTimeInput(e.target.value);
                        setCustomTimeError('');
                      }}
                      className="flex-1 min-h-[42px] bg-white border border-slate-200 focus:border-[#0F2B5B] rounded-xl px-3 text-sm font-mono text-slate-950 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTime}
                      className="min-h-[42px] px-4 bg-[#0F2B5B] hover:bg-[#173d7c] text-white rounded-xl text-xs font-semibold transition-colors shrink-0"
                    >
                      Add Time
                    </button>
                  </div>
                  {customTimeError && (
                    <p className="text-[11px] text-rose-600 font-medium">{customTimeError}</p>
                  )}
                </div>
              )}
            </div>

            <p className="text-[11px] text-center text-slate-400 pt-1">
              ID Code & Meeting Code are auto-generated and can be edited anytime.
            </p>

            {formError && (
              <div className="text-xs font-medium px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] bg-[#0F2B5B] hover:bg-[#173d7c] disabled:opacity-50 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Generating Invoice...</span>
                </>
              ) : (
                <>
                  <Check size={17} />
                  <span>Confirm Seat Booking</span>
                </>
              )}
            </button>

            <p className="text-[10.5px] text-center text-slate-400">
              Unity Earning E-Learning Platform
            </p>
          </form>
        )}

        {/* --- VIEW 2: FORMAL INVOICE PREVIEW & DOWNLOAD --- */}
        {viewMode === 'invoice' && activeInvoice && (() => {
          const createdMs = getTimestampMs(activeInvoice.createdAt);
          return (
            <div className="space-y-4">
              <FormalInvoiceSheet
                ref={invoiceRef}
                invoiceNumber={activeInvoice.invoiceNumber || activeInvoice.seatCode}
                subtitle="Official meeting booking invoice"
                badgeText="COUNSELLING MEETING"
                statusText="CONFIRMED"
                statusTone="emerald"
                dateText={formatInvoiceDate(createdMs)}
                shortDateText={formatInvoiceDate(createdMs)}
                appLogoUrl={appLogoUrl}
                signatureName={activeInvoice.counsellorName}
                signatureLabel="Counsellor"
                sections={[
                  {
                    title: 'Candidate Information',
                    rows: [
                      { label: 'Full Name', value: activeInvoice.fullName, emphasis: 'navy' },
                      { label: 'Phone Number', value: activeInvoice.phoneNumber, mono: true },
                      { label: 'ID Code', value: activeInvoice.idCode, mono: true },
                      { label: 'Meeting Time', value: activeInvoice.meetingTime, emphasis: 'emerald' },
                    ],
                  },
                  {
                    title: 'Meeting & Booking Details',
                    rows: [
                      { label: 'Meeting Code', value: activeInvoice.meetingCode, mono: true },
                      { label: 'Seat Code', value: activeInvoice.seatCode, mono: true, emphasis: 'navy' },
                      { label: 'Counsellor Name', value: activeInvoice.counsellorName },
                      { label: 'Issued On', value: formatInvoiceDateTime(createdMs) },
                    ],
                  },
                ]}
              />

              {downloadSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl flex items-center justify-center gap-2">
                  <CheckCircle2 size={15} />
                  <span>Invoice downloaded successfully.</span>
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleDownloadInvoice()}
                  className="w-full min-h-[48px] bg-[#0F2B5B] hover:bg-[#173d7c] disabled:opacity-50 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  {downloading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Preparing Download...</span>
                    </>
                  ) : (
                    <>
                      <Download size={16} />
                      <span>Download Invoice</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('history')}
                    className="min-h-[44px] bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <History size={15} />
                    <span>History ({historyList.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetFormForNewInvoice}
                    className="min-h-[44px] bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus size={15} />
                    <span>New Invoice</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* --- VIEW 3: CREATED INVOICE HISTORY --- */}
        {viewMode === 'history' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200/80 shadow-xs rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-950">Created Meeting Invoices</h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Total created: <strong className="text-[#0F2B5B]">{historyList.length}</strong>{' '}
                  {historyList.length === 1 ? 'invoice' : 'invoices'}
                </p>
              </div>
              <button
                type="button"
                onClick={resetFormForNewInvoice}
                className="min-h-[40px] px-4 bg-[#0F2B5B] hover:bg-[#173d7c] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shrink-0"
              >
                <Plus size={15} />
                <span>Create Invoice</span>
              </button>
            </div>

            {historyList.length > 0 && (
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search by name, phone, seat code, or time..."
                  className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-[#0F2B5B] rounded-xl pl-10 pr-4 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none transition-colors"
                />
              </div>
            )}

            {historyLoading ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
                <Loader2 size={20} className="animate-spin text-[#0F2B5B]" />
                <span>Loading invoice history...</span>
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center space-y-2">
                <History size={32} className="mx-auto text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">
                  {historyList.length === 0
                    ? 'No meeting invoices yet'
                    : 'No matching invoices found'}
                </p>
                <p className="text-xs text-slate-500">
                  {historyList.length === 0
                    ? 'Submit the Seat Booking Form to create your first invoice.'
                    : 'Try a different name, phone number, or seat code.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredHistory.map((item) => {
                  const isConfirming = confirmDeleteId === item.id;
                  const isDeleting = deletingId === item.id;
                  const createdMs = getTimestampMs(item.createdAt);

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200/80 shadow-xs rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-slate-950 truncate">
                            {item.fullName}
                          </h4>
                          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            {item.phoneNumber}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                          {item.meetingTime}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-xl p-2.5">
                        <div className="min-w-0">
                          <p className="text-slate-400">Seat Code</p>
                          <p className="font-mono font-semibold text-slate-900 truncate">
                            {item.seatCode}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-slate-400">ID Code</p>
                          <p className="font-mono font-semibold text-slate-900 truncate">
                            {item.idCode}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-slate-400">Meeting Code</p>
                          <p className="font-mono font-semibold text-slate-900 truncate">
                            {item.meetingCode}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] text-slate-400 truncate">
                          {formatInvoiceDate(createdMs)}
                        </span>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteInvoice(item.id)}
                              className="min-h-[34px] px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1 disabled:opacity-50"
                            >
                              {isDeleting ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Trash2 size={12} />
                              )}
                              <span>Delete</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveInvoice(item);
                                setDownloadSuccess(false);
                                setViewMode('invoice');
                              }}
                              className="min-h-[34px] px-3 bg-[#0F2B5B] hover:bg-[#173d7c] text-white rounded-lg text-[11px] font-semibold transition-colors"
                            >
                              View Invoice
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title="Delete invoice"
                              aria-label={`Delete invoice for ${item.fullName}`}
                              className="min-h-[34px] min-w-[34px] p-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 rounded-lg flex items-center justify-center transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
