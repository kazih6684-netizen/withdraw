import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  History as HistoryIcon,
  Image as ImageIcon,
  Plus,
  Send,
  Smartphone,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  db,
  logFirestoreError,
  OperationType,
  serverTimestamp,
} from '../lib/firebase';
import { RequestData, TeamMember, UserProfile } from '../types';
import { TRANSLATIONS } from '../constants';
import { MemberDesignBadge } from './MemberDesignBadge';
import { CountdownTimer } from './SharedUI';
import {
  FormalInvoiceSheet,
  InvoiceSection,
  resolveStatusTone,
} from './FormalInvoiceSheet';
import { compressUploadedImage, formatBDT, saveMySubmittedRequestId } from '../utils/helpers';

function formatInvoiceDates(raw: any): { shortDate: string; fullDateTime: string } {
  const dateObj: Date = raw?.toDate
    ? raw.toDate()
    : raw instanceof Date
    ? raw
    : raw
    ? new Date(raw)
    : new Date();
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const shortDate = safeDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = safeDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return {
    shortDate,
    fullDateTime: `${shortDate}, ${timePart}`,
  };
}

function getFallbackInvoiceNo(prefix: string, id?: string): string {
  if (id) {
    const clean = id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
    if (clean.length > 0) return `${prefix}-${clean}`;
  }
  return `${prefix}-000000`;
}

// --- Sure Shot Pre-Booking Modal ---

export function SureShotPreBookingModal({
  member,
  sender,
  history,
  onClose,
  onSuccessSubmitted,
  onOpenHistory,
}: {
  member: TeamMember;
  sender: UserProfile | null;
  history: RequestData[];
  onClose: () => void;
  onSuccessSubmitted: (req: RequestData) => void;
  onOpenHistory: () => void;
}) {
  const [step, setStep] = useState<'conditions' | 'form'>('conditions');
  const [candidateName, setCandidateName] = useState('');
  const [candidateNumber, setCandidateNumber] = useState('');
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingMemberSureShots = history.filter(
    (r) =>
      r.type === 'sure_shot' &&
      ((r.recipientName &&
        r.recipientName.trim().toLowerCase() === member.name.trim().toLowerCase()) ||
        (r.submittedByUid && r.submittedByUid === member.id))
  );
  const sequenceNumber = existingMemberSureShots.length + 1;

  const handleProceedToForm = () => {
    setFormError('');
    setStep('form');
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = 10 - uploadedImages.length;
    if (remainingSlots <= 0) {
      setFormError('Maximum of 10 images allowed.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const filesToProcess = (Array.from(files) as File[]).slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setFormError('Maximum 10 images allowed. Extra files were skipped.');
    } else {
      setFormError('');
    }

    setUploadingImages(true);
    try {
      const newImages: string[] = [];
      for (const file of filesToProcess) {
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressUploadedImage(file, 850, 850, 0.75);
        newImages.push(compressed);
      }
      setUploadedImages((prev) => [...prev, ...newImages].slice(0, 10));
    } catch (err) {
      console.error('Image upload failed:', err);
      setFormError('Failed to process selected images. Please try again.');
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setUploadedImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleFinalSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFormError('');

    const trimmedName = candidateName.trim();
    const trimmedNumber = candidateNumber.trim();

    if (!trimmedName) {
      setFormError('Please enter the candidate full name.');
      return;
    }
    if (!trimmedNumber) {
      setFormError('Please enter the candidate phone number.');
      return;
    }
    const cleanPhone = trimmedNumber.replace(/\D/g, '');
    if (cleanPhone.length < 11) {
      setFormError('Please enter a valid 11-digit phone number.');
      return;
    }

    setLoading(true);
    const generatedRef = `SSB-${Math.floor(100000 + Math.random() * 900000)}`;
    const now = new Date();
    const expiresAtDate = new Date(now.getTime() + 6 * 60 * 60 * 1000);

    try {
      const docRef = await addDoc(collection(db, 'requests'), {
        refId: generatedRef,
        type: 'sure_shot',
        senderId: sender?.uid || 'guest',
        senderName: trimmedName,
        whatsappNumber: trimmedNumber,
        senderNumber: trimmedNumber,
        senderRole: sender?.role || 'user',
        recipientName: member.name,
        recipientNumber: member.number || '',
        amount: 0,
        bookingSequence: sequenceNumber,
        status: 'pending',
        createdAt: serverTimestamp(),
        expiresAt: expiresAtDate,
        submittedByUid: member.id,
        submittedByName: member.name,
        submittedByRole: member.role,
        note: `Sure Shot for ${trimmedName} (${trimmedNumber})`,
        images: uploadedImages,
      });

      saveMySubmittedRequestId(docRef.id);

      const createdReq: RequestData = {
        id: docRef.id,
        refId: generatedRef,
        type: 'sure_shot',
        senderId: sender?.uid || 'guest',
        senderName: trimmedName,
        whatsappNumber: trimmedNumber,
        senderNumber: trimmedNumber,
        senderRole: sender?.role || 'user',
        recipientName: member.name,
        recipientNumber: member.number || '',
        amount: 0,
        bookingSequence: sequenceNumber,
        status: 'pending',
        createdAt: now,
        expiresAt: expiresAtDate,
        submittedByUid: member.id,
        note: `Sure Shot for ${trimmedName} (${trimmedNumber})`,
        images: uploadedImages,
      };

      onSuccessSubmitted(createdReq);
    } catch (error) {
      logFirestoreError(error, OperationType.CREATE, 'requests');
      setFormError('Could not submit your pre-booking. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const isLeader = member.role === 'leader';

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => (step === 'form' ? setStep('conditions') : onClose())}
              className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0 disabled:opacity-50"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">{step === 'form' ? 'Rules' : 'Back'}</span>
            </button>
            <MemberDesignBadge name={member.name} role={member.role} avatarUrl={member.avatar} size="sm" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-amber-400 truncate">
                {isLeader ? 'Team Leader' : 'Team Trainer'} · Booking #{sequenceNumber}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {step === 'conditions' ? 'Sure Shot Pre-Booking' : 'Sure Shot Application'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[40px] px-3 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <HistoryIcon size={14} />
              <span className="hidden sm:inline">My History</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] p-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors flex items-center justify-center disabled:opacity-50"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {step === 'conditions' ? (
          <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex items-center gap-3.5 pb-4 border-b border-zinc-800">
              <MemberDesignBadge name={member.name} role={member.role} avatarUrl={member.avatar} size="lg" />
              <div className="min-w-0">
                <p className="text-xs text-zinc-400">
                  {isLeader ? 'Team Leader' : 'Team Trainer'} ·{' '}
                  <span className="font-mono tabular-nums">Booking #{sequenceNumber}</span>
                </p>
                <h3 className="text-lg font-bold text-white truncate">{member.name}</h3>
              </div>
            </div>

            <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-300 uppercase tracking-wider">
                <AlertTriangle size={15} className="text-rose-400 shrink-0" />
                <span>Mandatory Payment Rules</span>
              </div>
              <p className="text-sm sm:text-base font-semibold text-white leading-snug">
                Payment must be completed at least{' '}
                <span className="text-rose-300 underline">20 minutes after</span> pre-booking.
              </p>
              <p className="text-xs text-rose-200/80 leading-relaxed">
                Early payments before the 20-minute lock expires will not qualify for Sure Shot allocation.
              </p>
              <p className="text-xs text-zinc-400 pt-2 border-t border-rose-500/20">
                Pre-bookings remain valid for 6 hours before expiring automatically.
              </p>
            </div>

            <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 space-y-2">
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Click <strong className="text-white">Proceed to Form</strong> below to enter the candidate details and attach verification screenshots.
              </p>
              <div className="flex items-center gap-1.5 text-xs text-amber-400">
                <Clock size={14} />
                <span>6-hour countdown starts immediately upon submission</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleProceedToForm}
                className="w-full min-h-[48px] py-3 px-4 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={16} />
                <span>Proceed to Form</span>
              </button>
              <button
                type="button"
                onClick={onOpenHistory}
                className="w-full min-h-[44px] py-2.5 px-4 bg-[#181a20] hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 border border-zinc-800"
              >
                <HistoryIcon size={14} />
                <span>View My History</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <form onSubmit={handleFinalSubmit} className="space-y-5">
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

              <div className="space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">
                    Attachments (Optional)
                  </h4>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {uploadedImages.length}/10
                  </span>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  multiple
                  onChange={handleImageChange}
                  className="hidden"
                />

                {uploadedImages.length < 10 && (
                  <button
                    type="button"
                    disabled={uploadingImages || loading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[48px] py-3 px-3 rounded-xl border border-dashed border-zinc-700 hover:border-zinc-500 bg-[#09090b] hover:bg-[#181a20] text-zinc-300 transition-colors flex items-center justify-center gap-2 text-xs font-medium disabled:opacity-50"
                  >
                    {uploadingImages ? (
                      <>
                        <span className="w-4 h-4 border-2 border-zinc-300 border-t-transparent rounded-full animate-spin" />
                        <span>Processing images...</span>
                      </>
                    ) : (
                      <>
                        <Upload size={15} className="text-zinc-400" />
                        <span>Select Images from Gallery (Max 10)</span>
                      </>
                    )}
                  </button>
                )}

                {uploadedImages.length > 0 && (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto custom-scrollbar p-2.5 bg-[#09090b] rounded-xl border border-zinc-800">
                    {uploadedImages.map((img, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-square rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950"
                      >
                        <img
                          src={img}
                          alt={`Attachment ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 bg-black/80 text-[10px] font-mono tabular-nums text-white px-1 rounded">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute top-1 right-1 p-0.5 bg-rose-600 hover:bg-rose-500 text-white rounded"
                          title="Remove image"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                    {uploadedImages.length < 10 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded-lg border border-dashed border-zinc-700 hover:border-zinc-500 bg-zinc-900 flex flex-col items-center justify-center text-zinc-400 hover:text-white transition-colors"
                        title="Add more images"
                      >
                        <Plus size={16} />
                        <span className="text-[10px] font-medium mt-0.5">Add</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {formError && (
                <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3 rounded-xl flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0 text-rose-400" />
                  <span>{formError}</span>
                </div>
              )}

              <p className="text-[11px] text-zinc-500 text-center">
                An invoice and 6-hour timer are generated immediately upon submission.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setStep('conditions')}
                  className="min-h-[48px] py-2.5 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[48px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Confirm Booking</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

// --- Sure Shot Digital Receipt / Invoice Modal ---

export function SureShotInvoiceModal({
  booking,
  appLogoUrl,
  onClose,
}: {
  booking: RequestData;
  appLogoUrl?: string;
  onClose: () => void;
  onOpenHistory?: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const { shortDate, fullDateTime } = formatInvoiceDates(booking.createdAt);
  const refId = booking.refId || getFallbackInvoiceNo('SSB', booking.id);
  const cleanRef = refId.replace(/^#/, '');
  const statusUpper = (booking.status || 'pending').toUpperCase();

  const sections: InvoiceSection[] = [
    {
      title: 'Booking information',
      rows: [
        { label: 'Candidate', value: booking.senderName || 'N/A' },
        ...(booking.whatsappNumber || booking.senderNumber
          ? [
              {
                label: 'Phone / WhatsApp',
                value: booking.whatsappNumber || booking.senderNumber,
                mono: true,
              },
            ]
          : []),
        { label: 'Assigned member', value: booking.recipientName || 'N/A' },
        { label: 'Booking sequence', value: `#${booking.bookingSequence || 1}`, mono: true },
        ...(booking.studentId
          ? [{ label: 'Student ID', value: booking.studentId, mono: true }]
          : []),
        ...(booking.images && booking.images.length > 0
          ? [
              {
                label: 'Attachments',
                value: `${booking.images.length} file(s) attached`,
                emphasis: 'emerald' as const,
              },
            ]
          : []),
      ],
    },
    {
      title: 'Verification & timing',
      rows: [
        { label: 'Payment rule', value: '20 min – 6 hr window' },
        { label: 'Issued at', value: fullDateTime },
        { label: 'Status', value: statusUpper, emphasis: resolveStatusTone(booking.status) === 'emerald' ? 'emerald' : 'navy' },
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
      link.download = `Sure_Shot_Invoice_${cleanRef}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to capture invoice:', err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-zinc-400 truncate">Unity Earning</p>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Sure Shot Pre-Booking Invoice
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] p-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors flex items-center justify-center"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-3 sm:px-4 py-5 sm:py-8 flex flex-col justify-center gap-4">
        <FormalInvoiceSheet
          ref={receiptRef}
          invoiceNumber={refId}
          subtitle="Official sure shot invoice"
          badgeText={`SURE SHOT #${booking.bookingSequence || 1}`}
          statusText={statusUpper}
          statusTone={resolveStatusTone(booking.status)}
          dateText={shortDate}
          shortDateText={shortDate}
          appLogoUrl={appLogoUrl}
          signatureName={booking.submittedByName || booking.recipientName || booking.senderName}
          signatureLabel="Executive Counselor"
          sections={sections}
          topSlot={
            <div className="bg-[#F8FAFC] rounded-lg px-3 py-1.5 border border-[#E2E8F0] flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium text-[#475569] flex items-center gap-1.5">
                <Clock size={13} className="text-[#0F2B5B]" />
                <span>Time Remaining</span>
              </span>
              <CountdownTimer
                createdAt={booking.createdAt}
                expiresAt={booking.expiresAt}
                variant="compact"
                onLight
              />
            </div>
          }
        />

        {downloadSuccess && (
          <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium py-2.5 px-3 rounded-xl text-center flex items-center justify-center gap-2">
            <CheckCircle2 size={15} />
            <span>Invoice downloaded successfully.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] py-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <X size={15} /> Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="min-h-[48px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {downloading ? (
              <>
                <span className="w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download size={15} /> Download PNG
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}

// --- Post Seat Booking Confirmation Screen ---

export function PostBookingSuccessModal({
  onClose,
  onViewInvoice,
  onViewHistory,
}: {
  booking: RequestData;
  onClose: () => void;
  onViewInvoice: () => void;
  onViewHistory: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={16} />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] p-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors flex items-center justify-center"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-8 flex items-center justify-center">
        <div className="w-full bg-[#111216] rounded-2xl p-6 sm:p-8 border border-zinc-800 flex flex-col items-center text-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center">
            <Clock size={28} />
          </div>

          <h2 className="text-xl font-bold text-white">{TRANSLATIONS.BOOKING_RECEIVED}</h2>

          <div className="w-full bg-[#09090b] border border-zinc-800 rounded-xl p-4 text-xs sm:text-sm leading-relaxed text-zinc-300">
            {TRANSLATIONS.BOOKING_PENDING_MSG}
          </div>

          <div className="w-full space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onViewInvoice}
              className="w-full min-h-[48px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <FileText size={15} />
              <span>{TRANSLATIONS.VIEW_INVOICE}</span>
            </button>

            <button
              type="button"
              onClick={onViewHistory}
              className="w-full min-h-[46px] py-2.5 bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-medium text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <HistoryIcon size={15} />
              <span>{TRANSLATIONS.MY_HISTORY_BTN}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

// --- Seat Booking Digital Receipt / Invoice Modal ---

export function InvoiceReceiptModal({
  booking,
  appLogoUrl,
  onClose,
}: {
  booking: RequestData;
  appLogoUrl?: string;
  onClose: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const { shortDate, fullDateTime } = formatInvoiceDates(booking.createdAt);
  const refId = booking.refId || getFallbackInvoiceNo('UE', booking.id);
  const cleanRef = refId.replace(/^#/, '');
  const statusUpper = (booking.status || 'pending').toUpperCase();

  const sections: InvoiceSection[] = [
    {
      title: 'Booking information',
      rows: [
        { label: 'Candidate', value: booking.senderName || 'N/A' },
        {
          label: 'WhatsApp number',
          value: booking.whatsappNumber || booking.senderNumber || 'N/A',
          mono: true,
        },
        { label: 'Counselor / leader', value: booking.recipientName || 'N/A' },
        { label: 'Request type', value: 'Seat Booking' },
      ],
    },
    {
      title: 'Payment & transaction',
      rows: [
        { label: 'Payment method', value: booking.paymentMethod || 'BKASH' },
        { label: 'Transaction ID', value: booking.trxDigit || 'N/A', mono: true },
        {
          label: 'Amount paid',
          value: formatBDT(booking.amount),
          mono: true,
          emphasis: 'emerald',
        },
        { label: 'Date and time', value: fullDateTime },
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
      link.download = `Seat_Booking_Invoice_${cleanRef}.png`;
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
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-zinc-400 truncate">Unity Earning</p>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Seat Booking Invoice
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] p-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors flex items-center justify-center"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-3 sm:px-4 py-5 sm:py-8 flex flex-col justify-center gap-4">
        <FormalInvoiceSheet
          ref={receiptRef}
          invoiceNumber={refId}
          subtitle="Official seat booking invoice"
          badgeText="SEAT BOOKING"
          statusText={statusUpper}
          statusTone={resolveStatusTone(booking.status)}
          dateText={shortDate}
          shortDateText={shortDate}
          appLogoUrl={appLogoUrl}
          signatureName={booking.submittedByName || booking.recipientName || booking.senderName}
          signatureLabel="Executive Counselor"
          sections={sections}
        />

        {downloadSuccess && (
          <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium py-2.5 px-3 rounded-xl text-center flex items-center justify-center gap-2">
            <CheckCircle2 size={15} />
            <span>Receipt downloaded successfully.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] py-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <X size={15} /> Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="min-h-[48px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {downloading ? (
              <>
                <span className="w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download size={15} /> Download PNG
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}

// --- Seat Booking Form Modal ---

export function SeatBookingModal({
  member,
  sender,
  onClose,
  onSuccessSubmitted,
  onOpenHistory,
}: {
  member: TeamMember;
  sender: UserProfile | null;
  onClose: () => void;
  onSuccessSubmitted: (req: RequestData) => void;
  onOpenHistory: () => void;
}) {
  const [fullName, setFullName] = useState(sender?.name || '');
  const [amount, setAmount] = useState('');
  const [trxDigit, setTrxDigit] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'BKASH' | 'NAGAD' | 'ROCKET' | 'CASH'>('BKASH');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numericAmount = Number(amount);
    if (!fullName.trim() || !whatsappNumber.trim() || !amount) {
      setFormError('Please complete all required fields.');
      return;
    }
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Please enter a valid positive amount.');
      return;
    }
    setLoading(true);
    const generatedRef = `#UE-${Math.floor(10000 + Math.random() * 90000)}`;

    try {
      const docRef = await addDoc(collection(db, 'requests'), {
        refId: generatedRef,
        type: 'seat_booking',
        senderId: sender?.uid || 'guest',
        senderName: fullName.trim().slice(0, 120),
        senderNumber: whatsappNumber.trim().slice(0, 40),
        senderRole: sender?.role || 'user',
        recipientName: member.name,
        recipientNumber: member.number || '',
        amount: numericAmount,
        trxDigit: trxDigit.trim().slice(0, 80),
        whatsappNumber: whatsappNumber.trim().slice(0, 40),
        paymentMethod: paymentMethod,
        note: `Seat Booking via ${paymentMethod}`,
        submittedByUid: member.id,
        submittedByName: member.name,
        submittedByRole: member.role,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      saveMySubmittedRequestId(docRef.id);

      const createdReq: RequestData = {
        id: docRef.id,
        refId: generatedRef,
        type: 'seat_booking',
        senderId: sender?.uid || 'guest',
        senderName: fullName.trim(),
        senderNumber: whatsappNumber.trim(),
        senderRole: sender?.role || 'user',
        recipientName: member.name,
        amount: numericAmount,
        trxDigit: trxDigit.trim(),
        whatsappNumber: whatsappNumber.trim(),
        paymentMethod: paymentMethod,
        submittedByUid: member.id,
        status: 'pending',
        createdAt: new Date(),
      };

      onSuccessSubmitted(createdReq);
    } catch (error) {
      logFirestoreError(error, OperationType.CREATE, 'requests');
      setFormError('Could not submit your seat booking. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isLeader = member.role === 'leader';

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back</span>
            </button>
            <MemberDesignBadge name={member.name} role={member.role} avatarUrl={member.avatar} size="sm" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-zinc-400 truncate">
                {isLeader ? 'Team Leader' : 'Team Trainer'} · {member.name}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">Seat Booking</h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[40px] px-3 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <HistoryIcon size={14} />
              <span className="hidden sm:inline">My History</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] p-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors flex items-center justify-center"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex items-center gap-3.5 pb-4 border-b border-zinc-800">
            <MemberDesignBadge name={member.name} role={member.role} avatarUrl={member.avatar} size="lg" />
            <div className="min-w-0">
              <p className="text-xs text-zinc-400">
                Seat Allocation · {isLeader ? 'Team Leader' : 'Team Trainer'}
              </p>
              <h3 className="text-lg font-bold text-white truncate">{member.name}</h3>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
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
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  WhatsApp / Phone <span className="text-rose-400">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                />
              </div>
            </div>

            <div className="space-y-3.5">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400 pb-2 border-b border-zinc-800">
                Payment Details
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    Amount (BDT) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    Trx ID / Digits
                  </label>
                  <input
                    type="text"
                    value={trxDigit}
                    onChange={(e) => setTrxDigit(e.target.value)}
                    placeholder="Transaction ID"
                    className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  Payment Method
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['BKASH', 'NAGAD', 'ROCKET', 'CASH'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`min-h-[44px] py-2 rounded-xl text-xs font-semibold transition-colors border ${
                        paymentMethod === method
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                          : 'bg-[#0a0b0e] text-zinc-400 border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {formError && (
              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3 rounded-xl flex items-center gap-2">
                <AlertTriangle size={14} className="shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 bg-zinc-100 hover:bg-white disabled:opacity-50 text-zinc-950 rounded-xl font-semibold text-xs transition-colors mt-2"
            >
              {loading ? 'Submitting...' : TRANSLATIONS.RESERVE_SEAT}
            </button>
          </form>

          <div className="grid grid-cols-2 bg-[#09090b] p-1 rounded-xl border border-zinc-800 gap-1">
            <button
              type="button"
              className="min-h-[40px] rounded-lg text-xs font-semibold bg-[#181a20] text-white flex items-center justify-center gap-1.5"
            >
              <FileText size={13} />
              <span>Booking Form</span>
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[40px] rounded-lg text-xs font-medium text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <HistoryIcon size={13} />
              <span>My History</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

// --- Withdraw Form Modal ---

export function WithdrawModal({
  member,
  sender,
  onClose,
  onOpenHistory,
  onSuccessSubmitted,
}: {
  member: TeamMember;
  sender: UserProfile | null;
  onClose: () => void;
  onOpenHistory: () => void;
  onSuccessSubmitted?: (req: RequestData) => void;
}) {
  const [senderName, setSenderName] = useState(sender?.name || '');
  const [senderNumber, setSenderNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'BKASH' | 'NAGAD' | 'ROCKET' | 'CASH'>('BKASH');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numericAmount = Number(amount);
    if (!senderName.trim() || !senderNumber.trim() || !amount) {
      setFormError('Please complete all required fields.');
      return;
    }
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Please enter a valid positive amount.');
      return;
    }
    setLoading(true);
    const generatedRef = `WD-${Math.floor(100000 + Math.random() * 900000)}`;
    const now = new Date();
    try {
      const docRef = await addDoc(collection(db, 'requests'), {
        refId: generatedRef,
        type: 'withdraw',
        senderId: sender?.uid || 'guest',
        senderName: senderName.trim().slice(0, 120),
        senderNumber: senderNumber.trim().slice(0, 40),
        senderRole: member.role,
        recipientName: member.name,
        recipientNumber: member.number || '',
        amount: numericAmount,
        paymentMethod: paymentMethod,
        note: note.trim().slice(0, 500),
        submittedByUid: member.id,
        submittedByName: member.name,
        submittedByRole: member.role,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      saveMySubmittedRequestId(docRef.id);

      const createdReq: RequestData = {
        id: docRef.id,
        refId: generatedRef,
        type: 'withdraw',
        senderId: sender?.uid || 'guest',
        senderName: senderName.trim().slice(0, 120),
        senderNumber: senderNumber.trim().slice(0, 40),
        senderRole: member.role,
        recipientName: member.name,
        recipientNumber: member.number || '',
        amount: numericAmount,
        paymentMethod: paymentMethod,
        note: note.trim().slice(0, 500),
        submittedByUid: member.id,
        submittedByName: member.name,
        submittedByRole: member.role,
        status: 'pending',
        createdAt: now,
      };

      if (onSuccessSubmitted) {
        onSuccessSubmitted(createdReq);
      } else {
        setSubmitted(true);
        setTimeout(onClose, 1600);
      }
    } catch (error) {
      logFirestoreError(error, OperationType.CREATE, 'requests');
      setFormError('Could not submit withdrawal request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col items-center justify-center p-6">
        <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-8 text-center space-y-3.5 max-w-sm w-full mx-auto">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 size={28} />
          </div>
          <h2 className="text-lg font-bold text-white">{TRANSLATIONS.SUCCESS_SUBMIT}</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Your withdrawal request has been forwarded to the administrator.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back</span>
            </button>
            <MemberDesignBadge name={member.name} role={member.role} avatarUrl={member.avatar} size="sm" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-zinc-400 truncate">
                {member.role === 'leader' ? 'Team Leader' : 'Team Trainer'} · {member.name}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Withdrawal Request
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[40px] px-3 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <HistoryIcon size={14} />
              <span className="hidden sm:inline">My History</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] p-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors flex items-center justify-center"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="bg-[#111216] rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col gap-5">
          <div className="flex items-center gap-3.5 pb-4 border-b border-zinc-800">
            <MemberDesignBadge name={member.name} role={member.role} avatarUrl={member.avatar} size="lg" />
            <div className="min-w-0">
              <p className="text-xs text-zinc-400">
                Withdrawal Request · {member.role === 'leader' ? 'Team Leader' : 'Team Trainer'}
              </p>
              <h3 className="text-lg font-bold text-white truncate">{member.name}</h3>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-3.5">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400 pb-2 border-b border-zinc-800">
                Account Details
              </h4>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  {TRANSLATIONS.NAME} <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    {TRANSLATIONS.NUMBER} <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    placeholder="Account number"
                    className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    {TRANSLATIONS.AMOUNT} <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[46px] bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3.5">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400 pb-2 border-b border-zinc-800">
                Payout Method &amp; Note
              </h4>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  Payment Method
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['BKASH', 'NAGAD', 'ROCKET', 'CASH'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`min-h-[44px] py-2 rounded-xl text-xs font-semibold transition-colors border ${
                        paymentMethod === method
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                          : 'bg-[#0a0b0e] text-zinc-400 border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  {TRANSLATIONS.NOTE}
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional reference or payout details..."
                  rows={3}
                  className="w-full bg-[#0a0b0e] border border-zinc-800 focus:border-zinc-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none resize-none transition-colors"
                />
              </div>
            </div>

            {formError && (
              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium py-2.5 px-3 rounded-xl flex items-center gap-2">
                <AlertTriangle size={14} className="shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 bg-zinc-100 hover:bg-white disabled:opacity-50 text-zinc-950 rounded-xl font-semibold text-xs transition-colors"
            >
              {loading ? 'Submitting...' : 'Submit Withdrawal Request'}
            </button>
          </form>

          <div className="grid grid-cols-2 bg-[#09090b] p-1 rounded-xl border border-zinc-800 gap-1">
            <button
              type="button"
              className="min-h-[40px] rounded-lg text-xs font-semibold bg-[#181a20] text-white flex items-center justify-center gap-1.5"
            >
              <Banknote size={13} />
              <span>Withdraw</span>
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[40px] rounded-lg text-xs font-medium text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <HistoryIcon size={13} />
              <span>My History</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

// --- Withdrawal Request Digital Invoice Modal ---

export function WithdrawInvoiceModal({
  withdrawal,
  appLogoUrl,
  onClose,
}: {
  withdrawal: RequestData;
  appLogoUrl?: string;
  onClose: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const { shortDate, fullDateTime } = formatInvoiceDates(withdrawal.createdAt);
  const refId = withdrawal.refId || getFallbackInvoiceNo('WD', withdrawal.id);
  const cleanRef = refId.replace(/^#/, '');
  const statusUpper = (withdrawal.status || 'pending').toUpperCase();
  const isTrainerSigner =
    withdrawal.submittedByRole === 'trainer' || withdrawal.senderRole === 'trainer';
  const signerName =
    withdrawal.submittedByName || withdrawal.recipientName || withdrawal.senderName;
  const signerLabel = isTrainerSigner ? 'Team Trainer' : 'Team Leader';

  const sections: InvoiceSection[] = [
    {
      title: 'Account information',
      rows: [
        { label: 'Account holder', value: withdrawal.senderName || 'N/A' },
        {
          label: 'Account number',
          value: withdrawal.senderNumber || withdrawal.whatsappNumber || 'N/A',
          mono: true,
        },
        { label: 'Assigned member', value: withdrawal.recipientName || 'N/A' },
        { label: 'Request type', value: 'Withdrawal' },
      ],
    },
    {
      title: 'Payment & transaction',
      rows: [
        { label: 'Payment method', value: withdrawal.paymentMethod || 'BKASH' },
        ...(withdrawal.trxDigit
          ? [{ label: 'Reference', value: withdrawal.trxDigit, mono: true }]
          : []),
        {
          label: 'Amount requested',
          value: formatBDT(withdrawal.amount),
          mono: true,
          emphasis: 'emerald',
        },
        ...(withdrawal.note ? [{ label: 'Note', value: withdrawal.note }] : []),
        { label: 'Date and time', value: fullDateTime },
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
      link.download = `Withdrawal_Invoice_${cleanRef}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to capture withdrawal invoice:', err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090b] flex flex-col overflow-y-auto">
      <header className="sticky top-0 z-20 bg-[#09090b] border-b border-zinc-800 shrink-0">
        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2.5 py-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-zinc-400 truncate">Unity Earning</p>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Withdrawal Invoice
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] p-2 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-colors flex items-center justify-center"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-3 sm:px-4 py-5 sm:py-8 flex flex-col justify-center gap-4">
        <FormalInvoiceSheet
          ref={receiptRef}
          invoiceNumber={refId}
          subtitle="Official withdrawal invoice"
          badgeText="WITHDRAWAL"
          statusText={statusUpper}
          statusTone={resolveStatusTone(withdrawal.status)}
          dateText={shortDate}
          shortDateText={shortDate}
          appLogoUrl={appLogoUrl}
          signatureName={signerName}
          signatureLabel={signerLabel}
          sections={sections}
          bottomSlot={
            <div className="bg-[#F1F5F9] border border-[#CBD5E1] border-l-[3px] border-l-[#0F2B5B] rounded-lg px-3 py-2 flex items-center gap-2">
              <Clock size={14} className="text-[#0F2B5B] shrink-0" />
              <p className="text-[10.5px] sm:text-[11px] font-medium text-[#334155] leading-snug">
                <strong className="font-bold text-[#0F2B5B]">Withdraw confirm time: 10:30 PM</strong>
                <span className="text-[#475569]"> — Withdrawals will be confirmed at 10:30 PM.</span>
              </p>
            </div>
          }
        />

        {downloadSuccess && (
          <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium py-2.5 px-3 rounded-xl text-center flex items-center justify-center gap-2">
            <CheckCircle2 size={15} />
            <span>Invoice downloaded successfully.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] py-2.5 bg-[#111216] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <X size={15} /> Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="min-h-[48px] py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {downloading ? (
              <>
                <span className="w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download size={15} /> Download PNG
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}

