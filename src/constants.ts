/**
 * Formal English UI labels & restrained enterprise badge palettes
 */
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
  NOTIFICATIONS: "Notifications",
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
    bgClass: "bg-gradient-to-br from-blue-600/35 to-indigo-900/60",
    borderClass: "border-blue-500/50",
    textClass: "text-blue-100",
    accentBg: "bg-amber-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-emerald-600/35 to-teal-950/60",
    borderClass: "border-emerald-500/50",
    textClass: "text-emerald-100",
    accentBg: "bg-amber-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-violet-600/35 to-purple-950/60",
    borderClass: "border-violet-500/50",
    textClass: "text-violet-100",
    accentBg: "bg-amber-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-rose-600/35 to-red-950/60",
    borderClass: "border-rose-500/50",
    textClass: "text-rose-100",
    accentBg: "bg-amber-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-amber-600/35 to-orange-950/60",
    borderClass: "border-amber-500/50",
    textClass: "text-amber-100",
    accentBg: "bg-amber-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-indigo-600/35 to-slate-900/70",
    borderClass: "border-indigo-400/50",
    textClass: "text-indigo-100",
    accentBg: "bg-amber-400",
    accentText: "text-zinc-950",
  },
];

export const TRAINER_BADGE_THEMES: BadgeTheme[] = [
  {
    bgClass: "bg-gradient-to-br from-cyan-600/35 to-sky-950/60",
    borderClass: "border-cyan-500/50",
    textClass: "text-cyan-100",
    accentBg: "bg-cyan-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-teal-600/35 to-emerald-950/60",
    borderClass: "border-teal-500/50",
    textClass: "text-teal-100",
    accentBg: "bg-cyan-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-fuchsia-600/35 to-purple-950/60",
    borderClass: "border-fuchsia-500/50",
    textClass: "text-fuchsia-100",
    accentBg: "bg-cyan-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-orange-600/35 to-amber-950/60",
    borderClass: "border-orange-500/50",
    textClass: "text-orange-100",
    accentBg: "bg-cyan-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-sky-600/35 to-blue-950/60",
    borderClass: "border-sky-500/50",
    textClass: "text-sky-100",
    accentBg: "bg-cyan-400",
    accentText: "text-zinc-950",
  },
  {
    bgClass: "bg-gradient-to-br from-lime-600/30 to-green-950/60",
    borderClass: "border-lime-500/45",
    textClass: "text-lime-100",
    accentBg: "bg-cyan-400",
    accentText: "text-zinc-950",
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
