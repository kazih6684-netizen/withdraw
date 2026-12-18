import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  History as HistoryIcon,
  Image as ImageIcon,
  Plus,
  Send,
  Shield,
  Smartphone,
  Upload,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import {
  addDoc,
  collection,
  db,
  handleFirestoreError,
  OperationType,
  serverTimestamp,
} from '../lib/firebase';
import { RequestData, TeamMember, UserProfile } from '../types';
import { TRANSLATIONS } from '../constants';
import { MemberDesignBadge } from './MemberDesignBadge';
import { CountdownTimer, StatusBadge } from './SharedUI';
import { compressUploadedImage, formatBDT, saveMySubmittedRequestId } from '../utils/helpers';
import { sendPushToAdmin } from '../utils/notifications';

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
      void sendPushToAdmin({
        title: 'New Sure Shot Pre-Booking',
        body: `${trimmedName} (${trimmedNumber}) · Submitted by ${member.name}`,
        tag: `admin-req-${docRef.id}`,
        url: '/',
      });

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
      handleFirestoreError(error, OperationType.CREATE, 'requests');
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
            <MemberDesignBadge name={member.name} role={member.role} size="sm" />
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
              <MemberDesignBadge name={member.name} role={member.role} size="lg" />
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
            <form onSubmit={handleFinalSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                  <UserIcon size={13} className="text-zinc-400" />
                  <span>Candidate Full Name <span className="text-rose-400">*</span></span>
                </label>
                <input
                  type="text"
                  required
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="Enter candidate name"
                  className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                  <Smartphone size={13} className="text-zinc-400" />
                  <span>Candidate Phone / WhatsApp <span className="text-rose-400">*</span></span>
                </label>
                <input
                  type="tel"
                  required
                  value={candidateNumber}
                  onChange={(e) => setCandidateNumber(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-zinc-300 flex items-center gap-1.5">
                    <ImageIcon size={13} className="text-zinc-400" />
                    <span>Attachments (Optional)</span>
                  </label>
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
  onClose,
}: {
  booking: RequestData;
  onClose: () => void;
  onOpenHistory?: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const issueDate = booking.createdAt?.toDate
    ? booking.createdAt.toDate().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  const refId = booking.refId || `SSB-${Math.floor(100000 + Math.random() * 900000)}`;

  const handleDownload = async () => {
    if (!receiptRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `Sure_Shot_Invoice_${refId}.png`;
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
                Sure Shot Pre-Booking Receipt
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

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-6 sm:py-8 flex flex-col justify-center gap-4">
        {/* Crisp White Paper Invoice for Export */}
        <div
          ref={receiptRef}
          className="w-full bg-white rounded-2xl p-5 border border-slate-200 flex flex-col gap-3 relative overflow-hidden text-left text-slate-900"
        >
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-900" />

          <div className="flex items-center justify-between pb-3 border-b border-slate-200 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Zap size={18} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 tracking-wide">UNITY EARNING</h2>
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                  Sure Shot Pre-Booking #{booking.bookingSequence || 1}
                </p>
              </div>
            </div>
            <StatusBadge status={booking.status || 'pending'} onLight />
          </div>

          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <Clock size={14} className="text-slate-500" />
              Time Remaining
            </span>
            <CountdownTimer
              createdAt={booking.createdAt}
              expiresAt={booking.expiresAt}
              variant="compact"
              onLight
            />
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl px-3.5 text-xs bg-slate-50/50">
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Booking ID</span>
              <span className="font-mono font-bold text-slate-900">{refId}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Candidate</span>
              <span className="font-semibold text-slate-900">{booking.senderName || 'N/A'}</span>
            </div>
            {(booking.whatsappNumber || booking.senderNumber) && (
              <div className="flex justify-between items-center py-2.5">
                <span className="text-slate-500 font-medium">Phone / WhatsApp</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {booking.whatsappNumber || booking.senderNumber}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Assigned Member</span>
              <span className="font-semibold text-slate-900">{booking.recipientName || 'N/A'}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Issued At</span>
              <span className="font-mono text-slate-700 text-[11px]">{issueDate}</span>
            </div>
            {booking.images && booking.images.length > 0 && (
              <div className="flex justify-between items-center py-2.5">
                <span className="text-slate-500 font-medium">Attachments</span>
                <span className="font-semibold text-emerald-700">
                  {booking.images.length} file(s) attached
                </span>
              </div>
            )}
          </div>

          <p className="text-[10px] text-center text-slate-500 pt-0.5">
            Payment is accepted only between 20 minutes and 6 hours from issue time.
          </p>
        </div>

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
  onClose,
}: {
  booking: RequestData;
  onClose: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const issueDate = booking.createdAt?.toDate
    ? booking.createdAt.toDate().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

  const refId = booking.refId || `#UE-${Math.floor(10000 + Math.random() * 90000)}`;

  const handleDownload = async () => {
    if (!receiptRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `Seat_Booking_Receipt_${refId.replace('#', '')}.png`;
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
                Seat Booking Receipt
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

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-6 sm:py-8 flex flex-col justify-center gap-4">
        <div
          ref={receiptRef}
          className="w-full bg-white rounded-2xl p-5 border border-slate-200 flex flex-col gap-3 relative overflow-hidden text-left text-slate-900"
        >
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-900" />

          <div className="flex items-center justify-between pb-3 border-b border-slate-200 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Shield size={18} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 tracking-wide">UNITY EARNING</h2>
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                  Seat Booking Receipt
                </p>
              </div>
            </div>
            <StatusBadge status={booking.status || 'pending'} onLight />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <p className="text-[10px] font-semibold uppercase text-slate-500 tracking-wider">Ref ID</p>
              <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">{refId}</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-between items-center">
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-500 tracking-wider">Issue Date</p>
                <p className="text-xs font-semibold text-slate-900 mt-0.5">{issueDate}</p>
              </div>
              <Calendar size={15} className="text-slate-400" />
            </div>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl px-3.5 text-xs bg-slate-50/50">
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Candidate</span>
              <span className="font-semibold text-slate-900">{booking.senderName || 'N/A'}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Counselor / Leader</span>
              <span className="font-semibold text-slate-900">{booking.recipientName || 'N/A'}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Phone / WhatsApp</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {booking.whatsappNumber || booking.senderNumber || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Payment Method</span>
              <span className="font-mono font-semibold text-slate-900">
                {booking.paymentMethod || 'BKASH'} · {booking.trxDigit || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Amount Paid</span>
              <span className="font-mono font-bold text-emerald-700 text-sm tabular-nums">
                {formatBDT(booking.amount)}
              </span>
            </div>
          </div>

          <div className="border-t border-dashed border-slate-200 pt-2.5 flex items-center justify-between text-[10px] text-slate-500">
            <span className="font-semibold text-slate-700">Official Digital Receipt</span>
            <span className="font-mono">UNITY EARNING</span>
          </div>
        </div>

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !whatsappNumber || !amount) return;
    setLoading(true);
    const generatedRef = `#UE-${Math.floor(10000 + Math.random() * 90000)}`;

    try {
      const docRef = await addDoc(collection(db, 'requests'), {
        refId: generatedRef,
        type: 'seat_booking',
        senderId: sender?.uid || 'guest',
        senderName: fullName,
        senderNumber: whatsappNumber,
        senderRole: sender?.role || 'user',
        recipientName: member.name,
        recipientNumber: member.number || '',
        amount: Number(amount),
        trxDigit: trxDigit || '',
        whatsappNumber: whatsappNumber,
        paymentMethod: paymentMethod,
        note: `Seat Booking via ${paymentMethod}`,
        submittedByUid: member.id,
        submittedByName: member.name,
        submittedByRole: member.role,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      saveMySubmittedRequestId(docRef.id);
      void sendPushToAdmin({
        title: 'New Seat Booking',
        body: `${fullName} · ${formatBDT(Number(amount))} via ${paymentMethod} (${member.name})`,
        tag: `admin-req-${docRef.id}`,
        url: '/',
      });

      const createdReq: RequestData = {
        id: docRef.id,
        refId: generatedRef,
        type: 'seat_booking',
        senderId: sender?.uid || 'guest',
        senderName: fullName,
        senderNumber: whatsappNumber,
        senderRole: sender?.role || 'user',
        recipientName: member.name,
        amount: Number(amount),
        trxDigit: trxDigit || '',
        whatsappNumber: whatsappNumber,
        paymentMethod: paymentMethod,
        submittedByUid: member.id,
        status: 'pending',
        createdAt: new Date(),
      };

      onSuccessSubmitted(createdReq);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'requests');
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
            <MemberDesignBadge name={member.name} role={member.role} size="sm" />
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
            <MemberDesignBadge name={member.name} role={member.role} size="lg" />
            <div className="min-w-0">
              <p className="text-xs text-zinc-400">
                Seat Allocation · {isLeader ? 'Team Leader' : 'Team Trainer'}
              </p>
              <h3 className="text-lg font-bold text-white truncate">{member.name}</h3>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <UserIcon size={13} className="text-zinc-400" />
                <span>Candidate Full Name</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter full name"
                className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                  <Banknote size={13} className="text-zinc-400" />
                  <span>Amount (BDT)</span>
                </label>
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                  <Send size={13} className="text-zinc-400" />
                  <span>Trx ID / Digits</span>
                </label>
                <input
                  type="text"
                  value={trxDigit}
                  onChange={(e) => setTrxDigit(e.target.value)}
                  placeholder="Transaction ID"
                  className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Smartphone size={13} className="text-zinc-400" />
                <span>WhatsApp / Phone Number</span>
              </label>
              <input
                type="tel"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Payment Method</label>
              <div className="grid grid-cols-4 gap-2">
                {(['BKASH', 'NAGAD', 'ROCKET', 'CASH'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`min-h-[44px] py-2 rounded-xl text-xs font-semibold transition-colors border ${
                      paymentMethod === method
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-[#09090b] text-zinc-400 border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors mt-2"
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
}: {
  member: TeamMember;
  sender: UserProfile | null;
  onClose: () => void;
  onOpenHistory: () => void;
}) {
  const [senderName, setSenderName] = useState(sender?.name || '');
  const [senderNumber, setSenderNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'BKASH' | 'NAGAD' | 'ROCKET' | 'CASH'>('BKASH');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName || !senderNumber || !amount) return;
    setLoading(true);
    try {
      const docRef = await addDoc(collection(db, 'requests'), {
        type: 'withdraw',
        senderId: sender?.uid || 'guest',
        senderName: senderName,
        senderNumber: senderNumber,
        senderRole: sender?.role || 'user',
        recipientName: member.name,
        recipientNumber: member.number || '',
        amount: Number(amount),
        paymentMethod: paymentMethod,
        note: note,
        submittedByUid: member.id,
        submittedByName: member.name,
        submittedByRole: member.role,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      saveMySubmittedRequestId(docRef.id);
      void sendPushToAdmin({
        title: 'New Withdrawal Request',
        body: `${senderName} · ${formatBDT(Number(amount))} via ${paymentMethod} (${member.name})`,
        tag: `admin-req-${docRef.id}`,
        url: '/',
      });
      setSubmitted(true);
      setTimeout(onClose, 1600);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'requests');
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
            <MemberDesignBadge name={member.name} role={member.role} size="sm" />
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
            <MemberDesignBadge name={member.name} role={member.role} size="lg" />
            <div className="min-w-0">
              <p className="text-xs text-zinc-400">
                Withdrawal Request · {member.role === 'leader' ? 'Team Leader' : 'Team Trainer'}
              </p>
              <h3 className="text-lg font-bold text-white truncate">{member.name}</h3>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">{TRANSLATIONS.NAME} *</label>
              <input
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Your full name"
                className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300">{TRANSLATIONS.NUMBER} *</label>
                <input
                  type="tel"
                  required
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="Account number"
                  className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300">{TRANSLATIONS.AMOUNT} *</label>
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-h-[46px] bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none font-mono tabular-nums transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Payment Method</label>
              <div className="grid grid-cols-4 gap-2">
                {(['BKASH', 'NAGAD', 'ROCKET', 'CASH'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`min-h-[44px] py-2 rounded-xl text-xs font-semibold transition-colors border ${
                      paymentMethod === method
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-[#09090b] text-zinc-400 border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">{TRANSLATIONS.NOTE}</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional reference or payout details..."
                rows={3}
                className="w-full bg-[#09090b] border border-zinc-800 focus:border-indigo-500 rounded-xl py-2.5 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none resize-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors"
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
