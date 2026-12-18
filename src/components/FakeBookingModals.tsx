import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Info,
  Send,
  Shield,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
  X,
} from 'lucide-react';
import { FakeInvoice1Data, FakeInvoice2Data } from '../types';
import {
  BarcodeSVG,
  OfficialSealSVG,
  OfficialVerifiedSealSVG,
  QRCodeSVG,
} from './SharedUI';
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
            <div className="w-10 h-10 rounded-xl bg-[#111216] border border-zinc-800 text-zinc-200 flex items-center justify-center shrink-0 hidden sm:flex">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white truncate">Demo Seat Receipt</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  · Local Only
                </span>
              </div>
              <p className="text-xs text-zinc-400 truncate">
                Generate downloadable presentation receipts without database records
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

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="bg-[#111216] rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col gap-5 text-left">

        <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 space-y-2.5 text-xs text-zinc-300">
          <div className="flex items-center gap-2 text-zinc-100 font-semibold">
            <ShieldCheck size={15} className="text-emerald-400 shrink-0" />
            <span>Privacy & Usage Notice</span>
          </div>
          <p className="leading-relaxed text-zinc-400">
            Receipts generated here are strictly in-memory demonstrations for client previews. No records are saved to Firestore or sent to administrators.
          </p>
          <div className="pt-2 border-t border-zinc-800 space-y-1.5 text-[11px] text-zinc-400">
            <div className="flex items-start gap-2">
              <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
              <span>Zero persistence or admin notification triggers.</span>
            </div>
            <div className="flex items-start gap-2">
              <Info size={14} className="text-indigo-400 shrink-0 mt-0.5" />
              <span>Leave the fee field blank in Format 1 to display a fee-waived confirmation.</span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-zinc-400">Select Receipt Format</p>

          <button
            type="button"
            onClick={onSelectInvoice1}
            className="w-full p-4 bg-[#181a20] hover:bg-[#1f222a] border border-zinc-800 hover:border-zinc-700 rounded-xl text-left flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg bg-[#09090b] border border-zinc-800 text-zinc-200 flex items-center justify-center shrink-0">
                <FileText size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-white text-sm">Receipt Format 1</h4>
                <p className="text-xs text-zinc-400 truncate mt-0.5">
                  Payment voucher with optional fee & meeting code
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-zinc-500 shrink-0 ml-2" />
          </button>

          <button
            type="button"
            onClick={onSelectInvoice2}
            className="w-full p-4 bg-[#181a20] hover:bg-[#1f222a] border border-zinc-800 hover:border-zinc-700 rounded-xl text-left flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg bg-[#09090b] border border-zinc-800 text-emerald-400 flex items-center justify-center shrink-0">
                <Award size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-white text-sm">Receipt Format 2</h4>
                <p className="text-xs text-zinc-400 truncate mt-0.5">
                  Executive admission pass without fee or meeting code
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-zinc-500 shrink-0 ml-2" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 bg-[#09090b] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
        >
          Back to Profile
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
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-10 h-10 rounded-xl bg-[#111216] border border-zinc-800 text-zinc-200 flex items-center justify-center shrink-0 hidden sm:flex">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white truncate">Receipt Format 1</h3>
              <p className="text-xs text-zinc-400 truncate">Configure demo seat allocation voucher</p>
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

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="bg-[#111216] rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col gap-4 text-left">

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Candidate Full Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="e.g. Abdullah Al Mamun"
              className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Phone / WhatsApp Number <span className="text-rose-400">*</span>
            </label>
            <input
              type="tel"
              required
              value={candidateNumber}
              onChange={(e) => setCandidateNumber(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-zinc-300">Fee Amount (BDT)</label>
              <span className="text-zinc-500">Optional</span>
            </div>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Leave blank for fee-waived pass"
              className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Payment Gateway</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-2.5 text-xs text-white focus:outline-none"
              >
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="ROCKET">Rocket</option>
                <option value="UPAY">Upay</option>
                <option value="BANK">Bank Transfer</option>
                <option value="OFFICIAL">Official Pass</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Transaction ID</label>
              <input
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder="TRX..."
                className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-2.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Counselor / Leader</label>
              <input
                type="text"
                value={counselorName}
                onChange={(e) => setCounselorName(e.target.value)}
                placeholder="Counselor name"
                className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-2.5 text-xs text-white focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Meeting Code (Optional)</label>
              <input
                type="text"
                value={meetingCode}
                onChange={(e) => setMeetingCode(e.target.value)}
                placeholder="e.g. MEET-405"
                className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-2.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs py-2 px-3 rounded-lg flex items-center gap-1.5">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] py-2.5 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
            >
              Back
            </button>
            <button
              type="submit"
              className="min-h-[44px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <FileText size={15} />
              <span>Generate Receipt</span>
            </button>
          </div>
        </form>
        </div>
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
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#111216] hover:bg-[#181a20] border border-zinc-800 text-zinc-200 flex items-center justify-center transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-10 h-10 rounded-xl bg-[#111216] border border-zinc-800 text-emerald-400 flex items-center justify-center shrink-0 hidden sm:flex">
              <Award size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white truncate">Receipt Format 2</h3>
              <p className="text-xs text-zinc-400 truncate">Executive admission card (no fee or meeting code)</p>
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

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="bg-[#111216] rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col gap-4 text-left">

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Candidate Full Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="e.g. Tanvir Hasan"
              className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Phone / WhatsApp Number <span className="text-rose-400">*</span>
            </label>
            <input
              type="tel"
              required
              value={candidateNumber}
              onChange={(e) => setCandidateNumber(e.target.value)}
              placeholder="018XXXXXXXX"
              className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Seat Booking ID</label>
              <input
                type="text"
                value={seatBookingId}
                onChange={(e) => setSeatBookingId(e.target.value)}
                className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-2.5 text-xs text-emerald-300 font-mono focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Booking No</label>
              <input
                type="text"
                value={bookingNo}
                onChange={(e) => setBookingNo(e.target.value)}
                className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-2.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">Counselor / Reference</label>
            <input
              type="text"
              value={counselorName}
              onChange={(e) => setCounselorName(e.target.value)}
              placeholder="Counselor name"
              className="w-full min-h-[42px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-xs text-white focus:outline-none"
            />
          </div>

          {formError && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs py-2 px-3 rounded-lg flex items-center gap-1.5">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] py-2.5 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
            >
              Back
            </button>
            <button
              type="submit"
              className="min-h-[44px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <Award size={15} />
              <span>Generate Pass</span>
            </button>
          </div>
        </form>
        </div>
      </main>
    </div>
  );
}

export function FakeInvoice1Modal({
  data,
  onClose,
  onBackToOptions,
}: {
  data: FakeInvoice1Data;
  onClose: () => void;
  onBackToOptions: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const hasAmount = data.amount && data.amount.trim() !== '' && Number(data.amount) > 0;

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

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-6 sm:py-8">
        <div className="w-full max-w-sm flex flex-col gap-3">
        {/* Crisp White Print Receipt */}
        <div
          ref={receiptRef}
          className="w-full bg-white rounded-2xl p-4 border border-slate-200 flex flex-col gap-2.5 relative overflow-hidden text-left text-slate-900"
        >
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500" />

          <div className="flex items-center justify-between pb-2 border-b border-slate-200 pt-0.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Shield size={17} />
              </div>
              <div>
                <h2 className="text-sm font-black text-slate-900 tracking-wider">UNITY EARNING</h2>
                <p className="text-[8px] font-bold text-blue-700 tracking-widest uppercase">
                  OFFICIAL SEAT ALLOCATION RECEIPT
                </p>
              </div>
            </div>
            <div className="text-right flex flex-col items-end">
              <span className="text-[8px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1">
                <CheckCircle2 size={10} className="text-emerald-600" /> CONFIRMED
              </span>
              <span className="text-[7.5px] font-mono text-slate-400 mt-0.5">VERIFIED REGISTRATION</span>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 flex items-center justify-between">
            <div>
              <p className="text-[7.5px] font-bold uppercase text-blue-700 tracking-wider">BOOKING SERIAL</p>
              <p className="text-xs font-mono font-bold text-slate-900">{data.bookingNo}</p>
            </div>
            <BarcodeSVG value={data.refId} dark={true} />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
              <p className="text-[7.5px] font-bold uppercase text-slate-500 tracking-wider">REF / BOOKING ID</p>
              <p className="text-[11px] font-bold text-blue-700 font-mono mt-0.5">{data.refId}</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 flex justify-between items-center">
              <div>
                <p className="text-[7.5px] font-bold uppercase text-slate-500 tracking-wider">ISSUE DATE</p>
                <p className="text-[10px] font-bold text-slate-900 mt-0.5">{data.date}</p>
              </div>
              <Calendar size={13} className="text-blue-600/70 shrink-0" />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <UserIcon size={12} />
                </div>
                <div>
                  <p className="text-[7.5px] font-bold uppercase text-slate-500 tracking-wider">CANDIDATE</p>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{data.candidateName}</p>
                </div>
              </div>
              <span className="text-[7.5px] font-bold uppercase bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">
                ADMITTED
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <div className="flex items-center gap-1">
                <Smartphone size={11} className="text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[7.5px] text-slate-500 uppercase font-semibold">PHONE / WHATSAPP</p>
                  <p className="text-[10px] font-mono font-bold text-slate-900 truncate tabular-nums">
                    {data.candidateNumber}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Send size={11} className="text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[7.5px] text-slate-500 uppercase font-semibold">COUNSELOR</p>
                  <p className="text-[10px] font-bold text-slate-900 truncate">{data.counselorName}</p>
                </div>
              </div>
            </div>
          </div>

          {hasAmount ? (
            <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-2 space-y-1">
              <div className="flex items-center justify-between text-[8px] font-bold uppercase text-slate-600 border-b border-emerald-200 pb-1">
                <span>RESERVATION & ADMISSION FEE</span>
                <span className="text-emerald-700">STATUS: PAID</span>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[8px] text-slate-600 uppercase font-mono">
                    GATEWAY: <strong className="text-slate-900">{data.paymentMethod}</strong>
                  </p>
                  <p className="text-[10px] font-mono text-blue-700 font-bold mt-0.5">TRX: {data.trxId}</p>
                </div>
                <div className="text-right">
                  <p className="text-[7.5px] font-bold uppercase text-emerald-800">TOTAL PAID</p>
                  <p className="text-lg font-black text-emerald-700 font-mono tabular-nums">
                    {formatBDT(data.amount)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
                <div>
                  <p className="text-[7.5px] font-bold uppercase text-emerald-800 tracking-wider">SEAT ALLOCATION</p>
                  <p className="text-[11px] font-bold text-slate-900">Corporate Confirmed Pass</p>
                </div>
              </div>
              <span className="text-[8px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded">
                FEE WAIVED
              </span>
            </div>
          )}

          {data.meetingCode && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-1.5 flex items-center justify-between text-xs font-mono">
              <span className="text-blue-800 font-bold text-[9px]">SESSION CODE:</span>
              <span className="font-bold text-white bg-blue-600 px-2 py-0.5 rounded text-[10px]">
                {data.meetingCode}
              </span>
            </div>
          )}

          <div className="border-t border-dashed border-slate-200 pt-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <QRCodeSVG color="#0f172a" bgColor="#ffffff" size={44} />
              <div className="space-y-0.5">
                <p className="text-[7.5px] font-bold uppercase text-slate-900 tracking-wider">DIGITAL AUTHENTICITY</p>
                <p className="text-[7.5px] text-slate-500 leading-tight">
                  Scan QR code to verify seat confirmation
                </p>
                <p className="text-[6.5px] text-slate-400 font-mono">HASH: {data.bookingNo}</p>
              </div>
            </div>
            <div className="flex flex-col items-center shrink-0 pl-1">
              <OfficialSealSVG color="#0284c7" />
              <span className="text-[6.5px] font-bold text-blue-800 uppercase mt-0.5">OFFICIAL SEAL</span>
            </div>
          </div>

          <div className="text-center pt-0.5 border-t border-slate-100">
            <p className="text-[7px] text-slate-400 tracking-wider uppercase font-semibold">
              OFFICIAL DIGITAL SEAT RECEIPT · VALIDATED BY REGISTRAR OFFICE
            </p>
          </div>
        </div>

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
  onClose,
  onBackToOptions,
}: {
  data: FakeInvoice2Data;
  onClose: () => void;
  onBackToOptions: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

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

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-6 sm:py-8">
        <div className="w-full max-w-sm flex flex-col gap-3">
        <div
          ref={receiptRef}
          className="w-full bg-white rounded-2xl p-4 border border-emerald-200 flex flex-col gap-2 relative overflow-hidden text-left text-slate-900"
        >
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-teal-500 to-emerald-500" />

          <div className="flex flex-col items-center text-center pt-1 pb-2 border-b border-slate-200">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center mb-1">
              <ShieldCheck size={19} />
            </div>
            <h2 className="text-sm font-black text-slate-900 tracking-wider uppercase">
              UNITY EARNING PLATFORM
            </h2>
            <p className="text-[9px] font-bold text-emerald-700 tracking-widest uppercase mt-0.5">
              OFFICIAL SEAT ALLOCATION PASS
            </p>
            <span className="text-[8px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2.5 py-0.5 rounded uppercase tracking-wider mt-1">
              VERIFIED ADMISSION PASS
            </span>
          </div>

          <div className="bg-slate-50 border border-emerald-200 rounded-xl p-2.5 text-center">
            <p className="text-[7.5px] font-bold uppercase text-emerald-800 tracking-widest">
              OFFICIAL SEAT ALLOTMENT TO
            </p>
            <h3 className="text-base font-black text-slate-900 mt-0.5">{data.candidateName}</h3>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="bg-slate-50 border border-blue-200 rounded-xl p-2">
              <p className="text-[7.5px] font-bold uppercase text-blue-700 tracking-wider">SEAT BOOKING ID</p>
              <p className="text-[11px] font-bold text-blue-900 font-mono mt-0.5 truncate">{data.seatBookingId}</p>
            </div>
            <div className="bg-slate-50 border border-emerald-200 rounded-xl p-2">
              <p className="text-[7.5px] font-bold uppercase text-emerald-700 tracking-wider">BOOKING NO</p>
              <p className="text-[11px] font-bold text-slate-900 font-mono mt-0.5 truncate">{data.bookingNo}</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
              <p className="text-[7.5px] font-bold uppercase text-slate-600 tracking-wider">PHONE / WHATSAPP</p>
              <p className="text-[11px] font-bold text-slate-900 font-mono mt-0.5 truncate tabular-nums">
                {data.candidateNumber}
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
              <p className="text-[7.5px] font-bold uppercase text-slate-600 tracking-wider">COUNSELOR</p>
              <p className="text-[11px] font-bold text-slate-900 truncate mt-0.5">{data.counselorName}</p>
            </div>
          </div>

          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2 flex items-center justify-between">
            <div>
              <p className="text-[7.5px] font-bold text-emerald-900 uppercase tracking-wider">
                REGISTRATION VERIFIED
              </p>
              <p className="text-[8.5px] text-slate-600 font-mono">{data.date}</p>
            </div>
            <span className="text-[8px] font-bold text-white bg-emerald-600 px-2 py-0.5 rounded uppercase">
              CONFIRMED SEAT
            </span>
          </div>

          <div className="pt-1.5 border-t border-dashed border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <QRCodeSVG color="#0f172a" bgColor="#ffffff" size={44} />
              <div className="space-y-0.5">
                <p className="text-[7.5px] font-bold uppercase text-emerald-800 tracking-wider">
                  OFFICIAL QR VERIFICATION
                </p>
                <p className="text-[7.5px] text-slate-500">Official Admission Card</p>
                <p className="text-[6.5px] text-blue-700 font-mono">SEAT: {data.seatBookingId}</p>
              </div>
            </div>
            <OfficialVerifiedSealSVG onWhite={true} />
          </div>

          <div className="text-center pt-0.5 border-t border-slate-100">
            <p className="text-[7px] text-slate-400 uppercase tracking-widest font-semibold">
              UNITY OFFICIAL SYSTEM · DIGITALLY VERIFIED SEAT CERTIFICATE
            </p>
          </div>
        </div>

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
