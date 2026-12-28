import React from 'react';

interface IconProps {
  className?: string;
  disabled?: boolean;
}

export function WithdrawServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Coin */}
      <circle cx="35" cy="20" r="12" fill="#BAE6FD" stroke="#0369A1" strokeWidth="2.4" />
      <text
        x="35"
        y="25.2"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        fill="#0F2B5B"
        fontFamily="sans-serif"
      >
        ৳
      </text>
      {/* Motion Rays */}
      <line x1="25" y1="6" x2="27" y2="10" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
      <line x1="35" y1="3" x2="35" y2="7.5" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
      <line x1="45" y1="6" x2="43" y2="10" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
      {/* Cuff */}
      <rect x="9" y="38" width="11" height="17" rx="2.5" fill="#7DD3FC" stroke="#0369A1" strokeWidth="2.4" />
      {/* Palm */}
      <path
        d="M20 41H30C33.5 41 36 42.5 39 44.5L51.5 40.5C54 39.8 56 41.2 55.6 43.3C55.2 45.2 53.7 46.8 51.3 48L39.5 54C36.8 55.2 33.8 55.6 30.8 55.2L20 53.5V41Z"
        fill="#E0F2FE"
        stroke="#0369A1"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SeatBookingServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Smartphone Body */}
      <rect x="13" y="8" width="28" height="48" rx="5.5" fill="#0F2B5B" />
      <rect x="16.5" y="13.5" width="21" height="35" rx="2" fill="#0EA5E9" />
      <rect x="23" y="10.2" width="8" height="1.8" rx="0.9" fill="#64748B" />
      <circle cx="27" cy="52" r="1.8" fill="#94A3B8" />
      {/* Screen Lines */}
      <rect x="20" y="19" width="14" height="3" rx="1.5" fill="#E0F2FE" />
      <rect x="20" y="25" width="10" height="2.4" rx="1.2" fill="#BAE6FD" />
      <rect x="20" y="30.5" width="13" height="2.4" rx="1.2" fill="#BAE6FD" />
      <rect x="20" y="36" width="8" height="2.4" rx="1.2" fill="#BAE6FD" />
      {/* Confirmed Seat Badge */}
      <circle cx="43" cy="40" r="12" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.8" />
      <path
        d="M38 40.3L41.4 43.7L48.2 36.8"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Top accent pill ticket corner */}
      <rect x="37" y="12" width="17" height="12" rx="3" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.2" />
      <circle cx="42" cy="18" r="1.6" fill="#FFFFFF" />
      <rect x="45.5" y="16.8" width="5.5" height="2.4" rx="1.2" fill="#FFFFFF" />
    </svg>
  );
}

export function SureShotServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Stopwatch Top Button */}
      <rect x="27" y="7" width="10" height="4.5" rx="2" fill="#EA580C" />
      <rect x="30" y="11" width="4" height="4" fill="#C2410C" />
      <path d="M46 15L50 11" stroke="#EA580C" strokeWidth="3.2" strokeLinecap="round" />
      {/* Outer Ring */}
      <circle cx="32" cy="36" r="20" fill="#FFF7ED" stroke="#EA580C" strokeWidth="3" />
      {/* Inner Gradient Ring */}
      <circle cx="32" cy="36" r="14.5" fill="#FFEDD5" />
      {/* Lightning Bolt */}
      <path
        d="M34.5 23L24.5 37H31.8L29.5 49L40 34H32.6L34.5 23Z"
        fill="#F97316"
        stroke="#9A3412"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HistoryServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Device Back */}
      <rect x="11" y="9" width="29" height="46" rx="5" fill="#1E293B" />
      <rect x="15" y="15" width="21" height="31" rx="2" fill="#334155" />
      {/* Tiny PAY text */}
      <text
        x="25.5"
        y="29"
        textAnchor="middle"
        fontSize="8"
        fontWeight="800"
        fill="#E2E8F0"
        fontFamily="sans-serif"
      >
        LOG
      </text>
      <circle cx="25.5" cy="50.5" r="1.6" fill="#94A3B8" />
      {/* Yellow Slip */}
      <path
        d="M29 14H50C51.6 14 53 15.4 53 17V47C53 49.5 51 51.5 48.5 51.5H27C27 48.8 29 47.5 29 44.5V14Z"
        fill="#FDE047"
        stroke="#0F172A"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect x="33.5" y="21" width="14" height="3" rx="1.5" fill="#0F172A" />
      <rect x="33.5" y="28" width="11" height="2.6" rx="1.3" fill="#475569" />
      <rect x="33.5" y="34" width="13.5" height="2.6" rx="1.3" fill="#475569" />
      <rect x="33.5" y="40" width="9" height="2.6" rx="1.3" fill="#475569" />
    </svg>
  );
}

export function LeadNameServiceIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
  disabled = false,
}: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* ID Card */}
      <rect x="8" y="13" width="42" height="30" rx="5" fill="#DCFCE7" stroke="#16A34A" strokeWidth="2.2" />
      {/* Avatar */}
      <circle cx="20" cy="24" r="5" fill="#F97316" />
      <path
        d="M12.5 36.5C12.5 32.5 15.8 30 20 30C24.2 30 27.5 32.5 27.5 36.5"
        fill="#FB923C"
      />
      {/* Card Lines */}
      <rect x="30.5" y="21" width="14" height="3" rx="1.5" fill="#15803D" />
      <rect x="30.5" y="27.5" width="11" height="2.6" rx="1.3" fill="#4ADE80" />
      <rect x="30.5" y="33.5" width="8.5" height="2.6" rx="1.3" fill="#86EFAC" />
      {/* Action Gear / Plus or Lock Badge */}
      {disabled ? (
        <g>
          <circle cx="44" cy="43" r="12" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2.6" />
          <rect x="39.5" y="42.5" width="9" height="7" rx="1.8" fill="#FFFFFF" />
          <path
            d="M41.3 42.5V40.5C41.3 39 42.5 37.8 44 37.8C45.5 37.8 46.7 39 46.7 40.5V42.5"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g>
          <circle cx="44" cy="43" r="12" fill="#4338CA" stroke="#FFFFFF" strokeWidth="2.6" />
          <path
            d="M44 37.8V48.2M38.8 43H49.2"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

export function DemoReceiptServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Receipt Shadow Sheet */}
      <rect x="19" y="7" width="32" height="44" rx="4" fill="#CBD5E1" />
      {/* Main Receipt */}
      <path
        d="M14 11H46V53L42.5 50.2L39 53L35.5 50.2L32 53L28.5 50.2L25 53L21.5 50.2L18 53L14 50.2V11Z"
        fill="#FFFFFF"
        stroke="#0F2B5B"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Navy Top Header Bar */}
      <rect x="15.2" y="12.2" width="29.6" height="9" fill="#0F2B5B" />
      <rect x="19.5" y="15.4" width="13" height="2.6" rx="1.3" fill="#FFFFFF" />
      <rect x="35" y="15.4" width="6" height="2.6" rx="1.3" fill="#38BDF8" />
      {/* Rows */}
      <rect x="19.5" y="26.5" width="21" height="2.8" rx="1.4" fill="#64748B" />
      <rect x="19.5" y="32.5" width="15" height="2.6" rx="1.3" fill="#94A3B8" />
      <rect x="19.5" y="38.5" width="18" height="2.6" rx="1.3" fill="#CBD5E1" />
      {/* Verified Check Seal */}
      <circle cx="46" cy="43" r="10.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2.5" />
      <path
        d="M41.7 43.2L44.6 46.1L50.3 40.3"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MemberPickingServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Left Member Circle */}
      <circle cx="22" cy="24" r="8" fill="#8B5CF6" />
      <path
        d="M9 48C9 40.5 14.8 36 22 36C29.2 36 35 40.5 35 48"
        fill="#A78BFA"
      />
      {/* Right Member Circle */}
      <circle cx="40" cy="21" r="7.5" fill="#0F2B5B" />
      <path
        d="M27.5 46C27.5 38.8 33 34.5 40 34.5C47 34.5 52.5 38.8 52.5 46"
        fill="#3B82F6"
      />
      {/* Picking Check Emblem */}
      <circle cx="46" cy="45" r="11" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.6" />
      <path
        d="M41.6 45.2L44.5 48.1L50.5 42"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PaymentCheckerServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Payment Card */}
      <rect x="8" y="15" width="40" height="28" rx="5" fill="#0D9488" stroke="#0F2B5B" strokeWidth="2.2" />
      <rect x="8" y="21.5" width="40" height="6.5" fill="#0F2B5B" />
      <rect x="14" y="33" width="12" height="3.5" rx="1.5" fill="#99F6E4" />
      <circle cx="38" cy="35" r="3" fill="#FBBF24" />
      {/* Magnifier Lens */}
      <circle cx="42" cy="41" r="12" fill="#FFFFFF" stroke="#0F2B5B" strokeWidth="3" />
      <line x1="51" y1="50" x2="57" y2="56" stroke="#0F2B5B" strokeWidth="4.2" strokeLinecap="round" />
      {/* Green Check Inside Lens */}
      <path
        d="M37 41.2L40.3 44.5L47.2 37.5"
        stroke="#10B981"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MeetingTimeInvoiceServiceIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
}: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Calendar Base */}
      <rect x="9" y="14" width="38" height="38" rx="5.5" fill="#FFFFFF" stroke="#0F2B5B" strokeWidth="2.4" />
      <path
        d="M9 19.5C9 16.5 11.5 14 14.5 14H41.5C44.5 14 47 16.5 47 19.5V24.5H9V19.5Z"
        fill="#2563EB"
      />
      {/* Calendar Pins */}
      <rect x="17" y="9" width="4.2" height="9" rx="2.1" fill="#0F2B5B" />
      <rect x="35" y="9" width="4.2" height="9" rx="2.1" fill="#0F2B5B" />
      {/* Grid Dots */}
      <rect x="15" y="30" width="7" height="5" rx="1.2" fill="#BFDBFE" />
      <rect x="25" y="30" width="7" height="5" rx="1.2" fill="#BFDBFE" />
      <rect x="15" y="39" width="7" height="5" rx="1.2" fill="#DBEAFE" />
      {/* Clock Badge */}
      <circle cx="44" cy="43" r="12.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.6" />
      <circle cx="44" cy="43" r="8.2" fill="#FFFFFF" />
      <path
        d="M44 38.2V43.3L47.5 45.4"
        stroke="#0F2B5B"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PremiumWorkServiceIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
}: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Shield Backdrop */}
      <rect x="10" y="10" width="44" height="44" rx="12" fill="#EEF2FF" stroke="#4338CA" strokeWidth="2.2" />
      {/* Crown */}
      <path
        d="M19 41L17 24L26 31L32 20L38 31L47 24L45 41H19Z"
        fill="#FBBF24"
        stroke="#B45309"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Base Bar */}
      <rect x="19" y="42" width="26" height="5" rx="2.5" fill="#F59E0B" stroke="#B45309" strokeWidth="1.8" />
      {/* Crown Jewels */}
      <circle cx="32" cy="34" r="2.2" fill="#FFFFFF" />
      <circle cx="25" cy="36" r="1.7" fill="#FEF3C7" />
      <circle cx="39" cy="36" r="1.7" fill="#FEF3C7" />
      {/* Sparkle Accent */}
      <path
        d="M50 11L51.2 14.3L54.5 15.5L51.2 16.7L50 20L48.8 16.7L45.5 15.5L48.8 14.3L50 11Z"
        fill="#4F46E5"
      />
    </svg>
  );
}

export function RulesServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Rulebook Body */}
      <rect x="11" y="9" width="34" height="46" rx="5" fill="#FFFFFF" stroke="#0F2B5B" strokeWidth="2.4" />
      {/* Spine */}
      <rect x="11" y="9" width="9" height="46" rx="3" fill="#0F2B5B" />
      {/* Header Line */}
      <rect x="25" y="17" width="14" height="3.2" rx="1.6" fill="#2563EB" />
      {/* Bullet Rows */}
      <circle cx="26.5" cy="27" r="1.6" fill="#0F2B5B" />
      <rect x="30.5" y="25.7" width="9.5" height="2.6" rx="1.3" fill="#64748B" />
      <circle cx="26.5" cy="34.5" r="1.6" fill="#0F2B5B" />
      <rect x="30.5" y="33.2" width="10.5" height="2.6" rx="1.3" fill="#94A3B8" />
      <circle cx="26.5" cy="42" r="1.6" fill="#0F2B5B" />
      <rect x="30.5" y="40.7" width="7.5" height="2.6" rx="1.3" fill="#CBD5E1" />
      {/* Shield Check Badge */}
      <path
        d="M45 31L55 34.5V42.2C55 47.6 50.8 51.8 45 53.8C39.2 51.8 35 47.6 35 42.2V34.5L45 31Z"
        fill="#10B981"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M40.8 42.3L43.7 45.2L49.4 39.2"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LogoMakerServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Artboard Tile */}
      <rect x="9" y="10" width="46" height="44" rx="10" fill="#FDF2F8" stroke="#BE185D" strokeWidth="2.2" />
      {/* Palette Dots */}
      <circle cx="20" cy="21" r="3.4" fill="#EF4444" />
      <circle cx="30" cy="19" r="3.4" fill="#F59E0B" />
      <circle cx="40" cy="21" r="3.4" fill="#10B981" />
      {/* Pen Nib */}
      <path
        d="M32 27L44 39L39 48H25L20 39L32 27Z"
        fill="#FFFFFF"
        stroke="#0F2B5B"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <line x1="32" y1="27" x2="32" y2="39" stroke="#0F2B5B" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="32" cy="40.5" r="2.6" fill="#EC4899" stroke="#0F2B5B" strokeWidth="1.8" />
      {/* Base Collar */}
      <rect x="23.5" y="47" width="17" height="5" rx="2.2" fill="#0F2B5B" />
    </svg>
  );
}

export function OfferPortfolioServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Portfolio Folder Back */}
      <path
        d="M8 20C8 16.6863 10.6863 14 14 14H24L29 19H50C53.3137 19 56 21.6863 56 25V47C56 50.3137 53.3137 53 50 53H14C10.6863 53 8 50.3137 8 47V20Z"
        fill="#FFF7ED"
        stroke="#C2410C"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Inner Document Card */}
      <rect x="16" y="24" width="26" height="21" rx="3" fill="#FFFFFF" stroke="#0F2B5B" strokeWidth="1.9" />
      <line x1="21" y1="30" x2="36" y2="30" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="21" y1="35" x2="33" y2="35" stroke="#CBD5E1" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="21" y1="40" x2="29" y2="40" stroke="#CBD5E1" strokeWidth="2.2" strokeLinecap="round" />
      {/* Offer Percentage Tag Badge */}
      <circle cx="44" cy="40" r="10.5" fill="#EA580C" stroke="#FFFFFF" strokeWidth="2.2" />
      <circle cx="40.6" cy="36.8" r="1.6" fill="#FFFFFF" />
      <circle cx="47.4" cy="43.2" r="1.6" fill="#FFFFFF" />
      <line x1="47.2" y1="36.8" x2="40.8" y2="43.2" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function SubAdminApplyServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* ID / Application Card */}
      <rect x="8" y="13" width="40" height="38" rx="7" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="2.2" />
      {/* User Avatar inside Card */}
      <circle cx="23" cy="27" r="6" fill="#BFDBFE" stroke="#0F2B5B" strokeWidth="2" />
      <path
        d="M14.5 41.5C15.8 36.8 19 34.5 23 34.5C27 34.5 30.2 36.8 31.5 41.5"
        stroke="#0F2B5B"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Form Lines */}
      <line x1="34" y1="24" x2="42" y2="24" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="34" y1="30" x2="41" y2="30" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
      {/* Shield Check Badge */}
      <path
        d="M46 28L56 31.8V39.5C56 46 51.5 50.8 46 53C40.5 50.8 36 46 36 39.5V31.8L46 28Z"
        fill="#0F2B5B"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M41.8 40.3L44.7 43.2L50.4 37.3"
        stroke="#34D399"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RefundRequestServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Receipt / Refund Card */}
      <rect x="10" y="11" width="38" height="42" rx="6" fill="#FFF1F2" stroke="#BE123C" strokeWidth="2.2" />
      <line x1="17" y1="21" x2="36" y2="21" stroke="#0F2B5B" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="17" y1="28" x2="31" y2="28" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="17" y1="35" x2="27" y2="35" stroke="#CBD5E1" strokeWidth="2.2" strokeLinecap="round" />
      {/* Return / Refund Circular Arrow Badge */}
      <circle cx="44" cy="41" r="11" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2.2" />
      <path
        d="M48.5 39.2C47.7 36.7 45.4 35.1 42.8 35.5C40.1 35.9 38.2 38.3 38.5 41.1C38.8 43.9 41.2 46 44 46C46.1 46 47.9 44.8 48.8 43"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M46.2 35.2L49 39.4L44.2 39.7"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DownloadAppServiceIcon({ className = 'w-12 h-12 sm:w-14 sm:h-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Cloud / App Frame */}
      <rect x="10" y="10" width="44" height="44" rx="12" fill="#F0F9FF" stroke="#0284C7" strokeWidth="2.2" />
      {/* Download Arrow */}
      <line x1="32" y1="19" x2="32" y2="37" stroke="#0F2B5B" strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M23.5 30L32 38.5L40.5 30"
        stroke="#0F2B5B"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Download Tray */}
      <path
        d="M19 39V43C19 44.6569 20.3431 46 22 46H42C43.6569 46 45 44.6569 45 43V39"
        stroke="#0284C7"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}


