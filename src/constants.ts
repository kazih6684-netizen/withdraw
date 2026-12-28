/**
 * Formal English UI labels & restrained enterprise badge palettes
 */
export const BRAND_WORDMARK_SRC =
  "/assets/aistudio/WhatsApp_Image_2026-12-28_at_9.32.05_PM_95972db7.jpeg";

export const TRANSLATIONS = {
  TITLE: "Unity Earning",
  SUBTITLE: "Enterprise Request Portal",
  ENTER: "Sign In",
  ADMIN_LOGIN: "Admin Access",
  TEAM_LEADER: "Team Leaders",
  TEAM_TRAINER: "Team Trainers",
  NAME: "Full Name",
  NUMBER: "Phone Number",
  AMOUNT: "Amount (BDT)",
  NOTE: "Note",
  SUBMIT: "Submit Request",
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  HISTORY: "History",
  DASHBOARD: "Dashboard",
  ADD_MEMBER: "Add Member",
  LOGOUT: "Sign Out",
  DELETE: "Delete",
  SEARCH: "Search by member name...",
  FILTER_ALL: "All",
  PASSWORD: "Password",
  ADMIN_CODE: "Admin Passcode",
  SUCCESS_SUBMIT: "Request Submitted",
  CONFIRM_APPROVE: "Are you sure you want to approve this request?",
  CONFIRM_REJECT: "Are you sure you want to reject this request?",
  CONFIRM_DELETE: "Are you sure you want to delete this item?",
  REMOVE: "Remove",
  WITHDRAW_REQUEST: "Withdraw Request",
  SEAT_BOOKING: "Seat Booking",
  SURE_SHOT_PRE_BOOKING: "Sure Shot Pre-Booking",
  RESERVE_SEAT: "Reserve Seat",
  MY_HISTORY: "My History",
  BOOKING: "Booking",
  BOOKING_RECEIVED: "Booking Request Received",
  BOOKING_PENDING_MSG:
    "Your seat booking is currently pending review. Please notify your administrator for approval to confirm your seat allocation.",
  SURE_SHOT_PENDING_MSG:
    "Sure Shot pre-booking is active. Payment must be completed between 20 minutes and 6 hours of submission before automatic expiration.",
  VIEW_INVOICE: "View Receipt",
  MY_HISTORY_BTN: "View My History",
};

export interface BadgeTheme {
  bgClass: string;
  borderClass: string;
  textClass: string;
  accentBg: string;
  accentText: string;
}

export const LEADER_BADGE_THEMES: BadgeTheme[] = [
  {
    bgClass: "bg-gradient-to-b from-slate-800 to-slate-950",
    borderClass: "border-slate-600/60",
    textClass: "text-slate-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-amber-300",
  },
  {
    bgClass: "bg-gradient-to-b from-zinc-800 to-zinc-950",
    borderClass: "border-zinc-600/60",
    textClass: "text-zinc-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-amber-300",
  },
  {
    bgClass: "bg-gradient-to-b from-stone-800 to-stone-950",
    borderClass: "border-stone-600/60",
    textClass: "text-stone-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-amber-300",
  },
  {
    bgClass: "bg-gradient-to-b from-neutral-800 to-neutral-950",
    borderClass: "border-neutral-600/60",
    textClass: "text-neutral-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-amber-300",
  },
  {
    bgClass: "bg-gradient-to-b from-slate-800/90 to-zinc-950",
    borderClass: "border-amber-500/35",
    textClass: "text-amber-50",
    accentBg: "bg-[#18181b]",
    accentText: "text-amber-300",
  },
  {
    bgClass: "bg-gradient-to-b from-zinc-800/90 to-slate-950",
    borderClass: "border-slate-500/50",
    textClass: "text-slate-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-amber-300",
  },
];

export const TRAINER_BADGE_THEMES: BadgeTheme[] = [
  {
    bgClass: "bg-gradient-to-b from-zinc-800 to-slate-950",
    borderClass: "border-zinc-600/60",
    textClass: "text-slate-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-slate-300",
  },
  {
    bgClass: "bg-gradient-to-b from-slate-800 to-zinc-950",
    borderClass: "border-slate-600/60",
    textClass: "text-zinc-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-slate-300",
  },
  {
    bgClass: "bg-gradient-to-b from-neutral-800 to-zinc-950",
    borderClass: "border-neutral-600/60",
    textClass: "text-neutral-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-slate-300",
  },
  {
    bgClass: "bg-gradient-to-b from-stone-800 to-zinc-950",
    borderClass: "border-stone-600/60",
    textClass: "text-stone-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-slate-300",
  },
  {
    bgClass: "bg-gradient-to-b from-slate-800/90 to-neutral-950",
    borderClass: "border-sky-400/30",
    textClass: "text-slate-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-slate-300",
  },
  {
    bgClass: "bg-gradient-to-b from-zinc-800/90 to-stone-950",
    borderClass: "border-zinc-500/50",
    textClass: "text-zinc-100",
    accentBg: "bg-[#18181b]",
    accentText: "text-slate-300",
  },
];

export const MEMBER_BADGE_THEMES: BadgeTheme[] = LEADER_BADGE_THEMES;

export function getMemberBadgeTheme(
  name: string,
  role: string = 'leader',
  colorIndex?: number
): BadgeTheme {
  const palette = role === 'trainer' ? TRAINER_BADGE_THEMES : LEADER_BADGE_THEMES;
  if (typeof colorIndex === 'number' && colorIndex >= 0) {
    return palette[colorIndex % palette.length];
  }
  let hash = 2166136261;
  for (let i = 0; i < name.length; i++) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return palette[Math.abs(hash) % palette.length];
}

export function getMemberInitials(name: string): string {
  if (!name) return "UE";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}
