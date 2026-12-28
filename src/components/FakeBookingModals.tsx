import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  X,
} from 'lucide-react';
import { FakeInvoice1Data, FakeInvoice2Data } from '../types';
import { FormalInvoiceSheet, InvoiceSection } from './FormalInvoiceSheet';
import { formatBDT } from '../utils/helpers';

export function FakeBookingDisclaimerModal({
  onClose,
  onSelectInvoice1,
  onSelectInvoice2,
}: {
  onClose: () => void;
  onSelectInvoice1: () => void;
  onSelectInvoice2: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto custom-scrollbar animate-modal-in">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-w-[38px] min-h-[38px] rounded-lg bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={16} />
            </button>
            <h3 className="text-sm sm:text-base font-bold text-white truncate">Demo Receipt</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[38px] min-h-[38px] bg-[#111216] hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors border border-zinc-800 flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-start">
        <div className="bg-[#111216] rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col gap-3.5 text-left">
          <button
            type="button"
            onClick={onSelectInvoice1}
            className="w-full p-4 bg-[#0c0d11] hover:bg-[#16181f] border border-zinc-800 hover:border-zinc-700 rounded-xl text-left flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-lg bg-[#16181f] border border-zinc-700/70 text-zinc-100 flex items-center justify-center shrink-0">
                <FileText size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-white text-sm">Demo Receipt 1</h4>
                <p className="text-xs text-zinc-400 truncate mt-0.5">
                  Payment voucher with optional fee &amp; meeting code
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-zinc-500 shrink-0 ml-2" />
          </button>

          <button
            type="button"
            onClick={onSelectInvoice2}
            className="w-full p-4 bg-[#0c0d11] hover:bg-[#16181f] border border-zinc-800 hover:border-zinc-700 rounded-xl text-left flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-lg bg-[#16181f] border border-zinc-700/70 text-emerald-400 flex items-center justify-center shrink-0">
                <Award size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-white text-sm">Demo Receipt 2</h4>
                <p className="text-xs text-zinc-400 truncate mt-0.5">
                  Executive admission pass without fee or meeting code
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-zinc-500 shrink-0 ml-2" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[42px] py-2 bg-[#09090b] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors mt-1"
          >
            Back
          </button>
        </div>
      </main>
    </div>
  );
}

export function FakeInvoice1FormModal({
  defaultCounselor,
  onClose,
  onBack,
  onSubmit,
}: {
  defaultCounselor: string;
  onClose: () => void;
  onBack: () => void;
  onSubmit: (data: FakeInvoice1Data) => void;
}) {
  const [candidateName, setCandidateName] = useState('');
  const [candidateNumber, setCandidateNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BKASH');
  const [trxId, setTrxId] = useState(`TRX${Math.floor(100000 + Math.random() * 900000)}`);
  const [meetingCode, setMeetingCode] = useState('');
  const [bookingNo] = useState(`BK-${Math.floor(1000 + Math.random() * 9000)}`);
  const [refId] = useState(`#SB-${Math.floor(10000 + Math.random() * 90000)}`);
  const [counselorName, setCounselorName] = useState(defaultCounselor || 'Unity Counselor');
  const [formError, setFormError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateName.trim() || !candidateNumber.trim()) {
      setFormError('Please enter both candidate name and phone number.');
      return;
    }
    const now = new Date();
    const dateFormatted = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    onSubmit({
      candidateName: candidateName.trim(),
      candidateNumber: candidateNumber.trim(),
      counselorName: counselorName.trim() || defaultCounselor || 'Unity Counselor',
      bookingNo,
      refId,
      paymentMethod,
      senderNumber: candidateNumber.trim(),
      trxId: trxId.trim() || `TRX${Math.floor(100000 + Math.random() * 900000)}`,
      amount: amount.trim(),
      meetingCode: meetingCode.trim(),
      date: dateFormatted,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto custom-scrollbar animate-modal-in">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[38px] min-h-[38px] rounded-lg bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={16} />
            </button>
            <h3 className="text-sm sm:text-base font-bold text-white truncate">Demo Receipt 1</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[38px] min-h-[38px] bg-[#111216] hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors border border-zinc-800 flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
        <form
          onSubmit={handleSubmit}
          className="bg-[#111216] rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col gap-5 text-left"
        >
          {/* Section 1: Candidate Details */}
          <div className="space-y-3.5">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400 pb-2 border-b border-zinc-800">
              Candidate Details
            </h4>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="Enter candidate name"
                className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Phone / WhatsApp <span className="text-rose-400">*</span>
              </label>
              <input
                type="tel"
                required
                value={candidateNumber}
                onChange={(e) => setCandidateNumber(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
              />
            </div>
          </div>

          {/* Section 2: Payment & Reference */}
          <div className="space-y-3.5">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400 pb-2 border-b border-zinc-800">
              Payment &amp; Reference
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    Fee Amount (BDT)
                  </label>
                  <span className="text-[10.5px] text-zinc-500">Optional</span>
                </div>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Blank = Fee Waived"
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3 text-sm text-white focus:outline-none transition-colors"
                >
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="ROCKET">Rocket</option>
                  <option value="UPAY">Upay</option>
                  <option value="BANK">Bank Transfer</option>
                  <option value="OFFICIAL">Official Pass</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  Transaction ID
                </label>
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="TRX..."
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 font-mono focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    Meeting Code
                  </label>
                  <span className="text-[10.5px] text-zinc-500">Optional</span>
                </div>
                <input
                  type="text"
                  value={meetingCode}
                  onChange={(e) => setMeetingCode(e.target.value)}
                  placeholder="e.g. MEET-405"
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 font-mono focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Counselor / Leader
              </label>
              <input
                type="text"
                value={counselorName}
                onChange={(e) => setCounselorName(e.target.value)}
                placeholder="Counselor name"
                className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {formError && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3 rounded-xl flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[46px] py-2.5 bg-[#0a0b0e] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-semibold transition-colors"
            >
              Back
            </button>
            <button
              type="submit"
              className="min-h-[46px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <FileText size={15} />
              <span>Generate Receipt</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

export function FakeInvoice2FormModal({
  defaultCounselor,
  onClose,
  onBack,
  onSubmit,
}: {
  defaultCounselor: string;
  onClose: () => void;
  onBack: () => void;
  onSubmit: (data: FakeInvoice2Data) => void;
}) {
  const [candidateName, setCandidateName] = useState('');
  const [candidateNumber, setCandidateNumber] = useState('');
  const [seatBookingId, setSeatBookingId] = useState(`UE-SB-${Math.floor(10000 + Math.random() * 90000)}`);
  const [bookingNo, setBookingNo] = useState(`BK-${Math.floor(1000 + Math.random() * 9000)}`);
  const [counselorName, setCounselorName] = useState(defaultCounselor || 'Unity Counselor');
  const [formError, setFormError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateName.trim() || !candidateNumber.trim()) {
      setFormError('Please enter both candidate name and phone number.');
      return;
    }
    const now = new Date();
    const dateFormatted = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    onSubmit({
      candidateName: candidateName.trim(),
      candidateNumber: candidateNumber.trim(),
      seatBookingId: seatBookingId.trim(),
      bookingNo: bookingNo.trim(),
      counselorName: counselorName.trim() || defaultCounselor || 'Unity Counselor',
      date: dateFormatted,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto custom-scrollbar animate-modal-in">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[38px] min-h-[38px] rounded-lg bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={16} />
            </button>
            <h3 className="text-sm sm:text-base font-bold text-white truncate">Demo Receipt 2</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[38px] min-h-[38px] bg-[#111216] hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors border border-zinc-800 flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
        <form
          onSubmit={handleSubmit}
          className="bg-[#111216] rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col gap-5 text-left"
        >
          {/* Section 1: Candidate Details */}
          <div className="space-y-3.5">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400 pb-2 border-b border-zinc-800">
              Candidate Details
            </h4>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="Enter candidate name"
                className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Phone / WhatsApp <span className="text-rose-400">*</span>
              </label>
              <input
                type="tel"
                required
                value={candidateNumber}
                onChange={(e) => setCandidateNumber(e.target.value)}
                placeholder="018XXXXXXXX"
                className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
              />
            </div>
          </div>

          {/* Section 2: Booking Reference */}
          <div className="space-y-3.5">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400 pb-2 border-b border-zinc-800">
              Booking Reference
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  Seat Booking ID
                </label>
                <input
                  type="text"
                  value={seatBookingId}
                  onChange={(e) => setSeatBookingId(e.target.value)}
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-emerald-300 font-mono focus:outline-none transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  Booking No
                </label>
                <input
                  type="text"
                  value={bookingNo}
                  onChange={(e) => setBookingNo(e.target.value)}
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white font-mono focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Counselor / Reference
              </label>
              <input
                type="text"
                value={counselorName}
                onChange={(e) => setCounselorName(e.target.value)}
                placeholder="Counselor name"
                className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {formError && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3 rounded-xl flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[46px] py-2.5 bg-[#0a0b0e] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-semibold transition-colors"
            >
              Back
            </button>
            <button
              type="submit"
              className="min-h-[46px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <Award size={15} />
              <span>Generate Pass</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

export function FakeInvoice1Modal({
  data,
  appLogoUrl,
  onClose,
  onBackToOptions,
}: {
  data: FakeInvoice1Data;
  appLogoUrl?: string;
  onClose: () => void;
  onBackToOptions: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const hasAmount = data.amount && data.amount.trim() !== '' && Number(data.amount) > 0;
  const shortDate = data.date.includes(',') ? data.date.split(',').slice(0, 2).join(',').trim() : data.date;

  const sections: InvoiceSection[] = [
    {
      title: 'Candidate information',
      rows: [
        { label: 'Candidate', value: data.candidateName },
        { label: 'Phone / WhatsApp', value: data.candidateNumber, mono: true },
        { label: 'Counselor / leader', value: data.counselorName },
        { label: 'Booking serial', value: data.bookingNo, mono: true },
        ...(data.meetingCode
          ? [{ label: 'Meeting code', value: data.meetingCode, mono: true, emphasis: 'navy' as const }]
          : []),
      ],
    },
    {
      title: 'Payment & transaction',
      rows: [
        { label: 'Payment gateway', value: data.paymentMethod },
        { label: 'Transaction ID', value: data.trxId, mono: true },
        {
          label: 'Fee',
          value: hasAmount ? formatBDT(data.amount) : 'Fee Waived',
          mono: Boolean(hasAmount),
          emphasis: 'emerald',
        },
        { label: 'Date and time', value: data.date },
      ],
    },
  ];

  const handleDownload = async () => {
    if (!receiptRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `Seat_Booking_Invoice1_${data.bookingNo.replace(/[^a-zA-Z0-9]/g, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to capture receipt:', err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto custom-scrollbar animate-modal-in">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToOptions}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">Demo Receipt Preview</h3>
              <p className="text-xs text-zinc-400 truncate font-mono">{data.bookingNo}</p>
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

      <main className="flex-1 flex flex-col items-center justify-center px-3 sm:px-4 py-5 sm:py-8">
        <div className="w-full max-w-xl flex flex-col gap-3">
        <FormalInvoiceSheet
          ref={receiptRef}
          invoiceNumber={data.refId}
          subtitle="Official seat allocation receipt"
          badgeText="SEAT RECEIPT"
          statusText="CONFIRMED"
          statusTone="emerald"
          dateText={shortDate}
          shortDateText={shortDate}
          appLogoUrl={appLogoUrl}
          signatureName={data.counselorName}
          signatureLabel="Counsellor"
          sections={sections}
        />

        {downloadSuccess && (
          <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium py-2 px-3 rounded-lg text-center flex items-center justify-center gap-2">
            <CheckCircle2 size={15} />
            <span>Receipt 1 downloaded successfully.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] py-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <X size={15} /> Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="min-h-[44px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {downloading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download size={15} /> Download PNG
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onBackToOptions}
          className="w-full py-1.5 text-zinc-400 hover:text-white text-xs font-medium transition-colors text-center"
        >
          Create Another Receipt
        </button>
        </div>
      </main>
    </div>
  );
}

export function FakeInvoice2Modal({
  data,
  appLogoUrl,
  onClose,
  onBackToOptions,
}: {
  data: FakeInvoice2Data;
  appLogoUrl?: string;
  onClose: () => void;
  onBackToOptions: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const sections: InvoiceSection[] = [
    {
      title: 'Candidate information',
      rows: [
        { label: 'Candidate', value: data.candidateName },
        { label: 'Phone / WhatsApp', value: data.candidateNumber, mono: true },
        { label: 'Counselor / reference', value: data.counselorName },
      ],
    },
    {
      title: 'Registration details',
      rows: [
        { label: 'Seat booking ID', value: data.seatBookingId, mono: true },
        { label: 'Booking serial', value: data.bookingNo, mono: true },
        {
          label: 'Verification status',
          value: 'Verified Admission Pass',
          emphasis: 'emerald',
        },
        { label: 'Issue date', value: data.date },
      ],
    },
  ];

  const handleDownload = async () => {
    if (!receiptRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `Seat_Booking_Invoice2_${data.bookingNo.replace(/[^a-zA-Z0-9]/g, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to capture invoice 2:', err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto custom-scrollbar animate-modal-in">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToOptions}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">Executive Admission Pass</h3>
              <p className="text-xs text-zinc-400 truncate font-mono">{data.seatBookingId}</p>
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

      <main className="flex-1 flex flex-col items-center justify-center px-3 sm:px-4 py-5 sm:py-8">
        <div className="w-full max-w-xl flex flex-col gap-3">
        <FormalInvoiceSheet
          ref={receiptRef}
          invoiceNumber={data.seatBookingId}
          subtitle="Official seat allocation pass"
          badgeText="ADMISSION PASS"
          statusText="CONFIRMED"
          statusTone="emerald"
          dateText={data.date}
          shortDateText={data.date}
          appLogoUrl={appLogoUrl}
          signatureName={data.counselorName}
          signatureLabel="Counsellor"
          sections={sections}
        />

        {downloadSuccess && (
          <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium py-2 px-3 rounded-lg text-center flex items-center justify-center gap-2">
            <CheckCircle2 size={15} />
            <span>Receipt 2 downloaded successfully.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] py-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <X size={15} /> Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="min-h-[44px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {downloading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download size={15} /> Download PNG
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onBackToOptions}
          className="w-full py-1.5 text-zinc-400 hover:text-white text-xs font-medium transition-colors text-center"
        >
          Create Another Receipt
        </button>
        </div>
      </main>
    </div>
  );
}
