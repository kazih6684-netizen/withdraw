export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'leader' | 'trainer' | null;
  createdAt: any;
}

export interface TeamMember {
  id: string;
  name: string;
  number?: string;
  role: 'leader' | 'trainer';
  pin?: string;
  avatar?: string;
  gender?: 'male' | 'female';
  fingerprintEnabled?: boolean;
  fingerprintCredentialId?: string;
  fingerprintDevice?: string;
  fingerprintSetupAt?: any;
  defaultMeeting?: string;
  addedAt: any;
}

export interface LeadRecord {
  id: string;
  leadName: string;
  meeting: string;
  dateKey: string;
  senderId: string;
  senderName: string;
  senderRole: 'leader' | 'trainer';
  createdAt: any;
}

export interface AppDownloadItem {
  id: string;
  title: string;
  url: string;
  createdAt: number;
}

export interface RequestData {
  id: string;
  refId?: string;
  type: 'withdraw' | 'seat_booking' | 'sure_shot';
  senderId: string;
  senderName: string;
  senderNumber?: string;
  senderRole: string;
  recipientName: string;
  recipientNumber?: string;
  amount: number;
  trxDigit?: string;
  whatsappNumber?: string;
  paymentMethod?: 'BKASH' | 'NAGAD' | 'ROCKET' | 'CASH';
  note?: string;
  studentId?: string;
  status: 'pending' | 'accepted' | 'confirmed' | 'rejected' | 'expired';
  createdAt: any;
  updatedAt?: any;
  expiresAt?: any;
  bookingSequence?: number;
  submittedByUid?: string;
  submittedByName?: string;
  submittedByRole?: 'leader' | 'trainer' | string;
  counselorLeader?: string;
  images?: string[];
}

export interface FakeInvoice1Data {
  candidateName: string;
  candidateNumber: string;
  counselorName: string;
  bookingNo: string;
  refId: string;
  paymentMethod: string;
  senderNumber: string;
  trxId: string;
  amount: string; // If empty string, amount is omitted!
  meetingCode: string;
  date: string;
}

export interface FakeInvoice2Data {
  candidateName: string;
  candidateNumber: string;
  counselorName: string;
  seatBookingId: string;
  bookingNo: string;
  date: string;
}

export interface MeetingTimeInvoiceRecord {
  id: string;
  invoiceNumber: string;
  fullName: string;
  phoneNumber: string;
  idCode: string;
  meetingCode: string;
  seatCode: string;
  counsellorName: string;
  meetingTime: string;
  memberId: string;
  memberName: string;
  memberRole: 'leader' | 'trainer';
  createdAt?: any;
}

export interface PortalNotification {
  id: string;
  title: string;
  message: string;
  priority: 'normal' | 'important' | 'urgent';
  createdAt?: any;
}
