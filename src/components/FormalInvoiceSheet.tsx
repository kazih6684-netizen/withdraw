import React from 'react';
import { QRCodeSVG } from './SharedUI';

export interface InvoiceRow {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  emphasis?: 'default' | 'navy' | 'emerald';
}

export interface InvoiceSection {
  title: string;
  rows: InvoiceRow[];
}

export interface FormalInvoiceSheetProps {
  invoiceNumber: string;
  subtitle: string;
  badgeText: string;
  statusText: string;
  statusTone?: 'navy' | 'emerald' | 'amber' | 'rose';
  dateText: string;
  shortDateText?: string;
  appLogoUrl?: string;
  sections: InvoiceSection[];
  topSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  signatureName?: string;
  signatureLabel?: string;
  verifyDomain?: string;
  footerLeft?: string;
  footerRight?: string;
}

/** Fallback vector signature when no signer name is supplied */
function AdminSignatureSVG() {
  return (
    <svg
      width="112"
      height="32"
      viewBox="0 0 180 54"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Admin signature"
      className="mx-auto"
    >
      <path
        d="M12 39C20 35 30 14 35 10C37 8 33 34 25 45C22 49 17 47 22 41C27 35 36 27 42 26C44 26 42 36 45 36C48 36 53 26 57 18C60 11 56 35 58 36C61 37 66 28 69 29C71 30 70 35 73 35C76 35 80 27 83 28C86 29 84 35 88 34C92 33 98 20 100 13C101 10 96 34 99 35C102 36 106 32 109 32"
        stroke="#0F2B5B"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M112 33C116 26 123 12 127 11C128 11 121 31 119 36C122 36 129 29 133 29C135 29 134 35 137 34C140 33 144 28 147 29C150 30 149 34 152 34C156 34 162 29 167 30"
        stroke="#0F2B5B"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 42C52 39 108 36 164 38"
        stroke="#0F2B5B"
        strokeWidth="1.2"
        strokeOpacity="0.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function formatSignatureName(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

const STATUS_COLOR_MAP: Record<
  NonNullable<FormalInvoiceSheetProps['statusTone']>,
  string
> = {
  navy: 'text-[#0F2B5B]',
  emerald: 'text-emerald-700',
  amber: 'text-amber-700',
  rose: 'text-rose-700',
};

export function resolveStatusTone(status?: string): NonNullable<FormalInvoiceSheetProps['statusTone']> {
  const key = (status || '').toLowerCase();
  if (key === 'confirmed' || key === 'accepted' || key === 'approved' || key === 'active' || key === 'paid') {
    return 'emerald';
  }
  if (key === 'rejected' || key === 'expired') {
    return 'rose';
  }
  if (key === 'pending') {
    return 'amber';
  }
  return 'navy';
}

function shouldSpanFullRow(row: InvoiceRow): boolean {
  if (typeof row.value === 'string') {
    return row.value.length > 21 || row.value.includes('@');
  }
  return false;
}

export const FormalInvoiceSheet = React.forwardRef<HTMLDivElement, FormalInvoiceSheetProps>(
  (
    {
      invoiceNumber,
      subtitle,
      badgeText,
      statusText,
      statusTone = 'navy',
      dateText,
      shortDateText,
      appLogoUrl,
      sections,
      topSlot,
      bottomSlot,
      signatureName,
      signatureLabel = 'Admin',
      verifyDomain = 'unityearning.com',
      footerLeft = 'www.unityearning.com',
      footerRight = 'Unity Earning E-Learning Platform',
    },
    ref
  ) => {
    const displayStatusColor = STATUS_COLOR_MAP[statusTone] || STATUS_COLOR_MAP.navy;
    const cleanInvoiceNo = invoiceNumber.replace(/^#/, '');
    const formattedSigner = formatSignatureName(signatureName || '');
    const qrValue = `https://${verifyDomain}/verify?invoice=${encodeURIComponent(cleanInvoiceNo)}`;

    const signerSizeClass =
      formattedSigner.length > 24
        ? 'text-[17px] sm:text-[19px]'
        : formattedSigner.length > 18
        ? 'text-[19px] sm:text-[21px]'
        : formattedSigner.length > 13
        ? 'text-[21px] sm:text-[23px]'
        : 'text-[23px] sm:text-[26px]';

    return (
      <div
        ref={ref}
        className="w-full bg-white text-[#0F172A] rounded-xl overflow-hidden border border-[#CBD5E1] shadow-lg text-left font-sans"
      >
        {/* Corporate Navy Header */}
        <div className="bg-[#0F2B5B] px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white p-[1.5px] shrink-0 overflow-hidden flex items-center justify-center border border-white/40">
              <img
                src={appLogoUrl || '/pwa-192x192.png'}
                alt="Unity Earning"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-white leading-tight tracking-tight truncate">
                Unity Earning
              </h2>
              <p className="text-[11px] text-[#CBD5E1] font-normal truncate leading-tight mt-0.5">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="border border-white/80 rounded px-3 py-1.5 text-[9px] sm:text-[9.5px] font-bold tracking-[0.06em] uppercase text-white whitespace-nowrap shrink-0">
            {badgeText}
          </div>
        </div>

        {/* Balanced Official Document Body */}
        <div className="px-3.5 sm:px-6 py-4 sm:py-5 space-y-3.5 sm:space-y-4 bg-white">
          {/* Invoice Number Strip */}
          <div className="bg-[#F1F5F9] rounded-lg px-4 py-3 flex items-center justify-between gap-3 border border-[#E2E8F0]">
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[#64748B] leading-tight">
                Invoice number
              </p>
              <p className="text-[16.5px] sm:text-[18px] font-bold font-mono tracking-tight text-[#0F172A] tabular-nums leading-snug truncate mt-0.5">
                {cleanInvoiceNo}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider leading-tight ${displayStatusColor}`}
              >
                {statusText}
              </p>
              <p className="text-[10.5px] text-[#475569] font-medium leading-tight mt-1 whitespace-nowrap">
                {dateText}
              </p>
            </div>
          </div>

          {/* Optional Live Timer / Callout Slot */}
          {topSlot}

          {/* Structured 2-Column Sections */}
          <div className="space-y-4">
            {sections.map((section) => {
              const rowsWithSpan = section.rows.map((row) => ({
                row,
                full: shouldSpanFullRow(row),
              }));

              // Balance trailing lone half-width item so there is no empty gap
              let halfCount = 0;
              rowsWithSpan.forEach((item, idx) => {
                if (item.full) {
                  if (halfCount % 2 === 1 && idx > 0) {
                    rowsWithSpan[idx - 1].full = true;
                  }
                  halfCount = 0;
                } else {
                  halfCount += 1;
                }
              });
              if (halfCount % 2 === 1 && rowsWithSpan.length > 0) {
                rowsWithSpan[rowsWithSpan.length - 1].full = true;
              }

              return (
                <div key={section.title}>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#0F2B5B] pb-1.5 border-b border-[#CBD5E1]">
                    {section.title}
                  </h3>
                  <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 pt-2.5">
                    {rowsWithSpan.map(({ row, full }) => (
                      <div
                        key={row.label}
                        className={`min-w-0 pb-2 border-b border-[#F1F5F9] ${
                          full ? 'col-span-2 flex items-baseline justify-between gap-3' : ''
                        }`}
                      >
                        <p className="text-[9.5px] font-medium text-[#64748B] leading-tight shrink-0">
                          {row.label}
                        </p>
                        <p
                          className={`text-[11.5px] sm:text-[12px] leading-snug break-words min-w-0 ${
                            full ? 'text-right' : 'mt-0.5'
                          } ${row.mono ? 'font-mono tabular-nums' : ''} ${
                            row.emphasis === 'emerald'
                              ? 'font-bold text-emerald-700'
                              : row.emphasis === 'navy'
                              ? 'font-bold text-[#0F2B5B]'
                              : 'font-semibold text-[#0F172A]'
                          }`}
                        >
                          {row.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Scannable QR Verification & Authentic Handwritten Signature */}
          <div className="pt-3.5 pb-1 border-t border-[#CBD5E1] flex items-end justify-between gap-2 sm:gap-4">
            <div className="flex flex-row items-center gap-1.5 sm:gap-3 min-w-0">
              <div className="bg-white p-[3px] sm:p-1.5 rounded border border-[#CBD5E1] shrink-0">
                <div className="sm:hidden">
                  <QRCodeSVG
                    value={qrValue}
                    color="#0F2B5B"
                    bgColor="#FFFFFF"
                    size={44}
                  />
                </div>
                <div className="hidden sm:block">
                  <QRCodeSVG
                    value={qrValue}
                    color="#0F2B5B"
                    bgColor="#FFFFFF"
                    size={58}
                  />
                </div>
              </div>
              <div className="space-y-0.5 text-[8.5px] sm:text-[10px] leading-[1.3] min-w-0">
                <p className="text-[#475569] whitespace-nowrap">
                  Verify: <strong className="text-[#0F172A] font-semibold">{verifyDomain}</strong>
                </p>
                <p className="text-[#475569] font-mono tabular-nums whitespace-nowrap">
                  No: {cleanInvoiceNo}
                </p>
                <p className="text-[#64748B] whitespace-nowrap">{shortDateText || dateText}</p>
              </div>
            </div>

            <div className="text-center shrink-0 pb-0.5 min-w-[108px] sm:min-w-[138px]">
              {formattedSigner ? (
                <div className="flex items-end justify-center min-h-[28px] sm:min-h-[32px] px-1 pb-1">
                  <span
                    className={`font-signature ${signerSizeClass} text-[#0F2747] font-normal leading-[1.0] tracking-[-0.015em] whitespace-nowrap select-none inline-block`}
                  >
                    {formattedSigner}
                  </span>
                </div>
              ) : (
                <AdminSignatureSVG />
              )}
              <div className="w-28 sm:w-36 mx-auto border-t border-[#334155]/75 pt-1">
                <p className="text-[9.5px] sm:text-[10.5px] font-bold text-[#0F2B5B] tracking-[0.02em] whitespace-nowrap">
                  {signatureLabel}
                </p>
              </div>
            </div>
          </div>
          {/* Optional Bottom Notice Slot */}
          {bottomSlot}
        </div>

        {/* Corporate Footer Strip */}
        <div className="bg-[#F8FAFC] border-t border-[#E2E8F0] px-5 sm:px-6 py-2.5 flex items-center justify-between gap-2 text-[9.5px] text-[#64748B] font-medium">
          <span className="truncate">{footerLeft}</span>
          <span className="truncate text-right">{footerRight}</span>
        </div>
      </div>
    );
  }
);

FormalInvoiceSheet.displayName = 'FormalInvoiceSheet';
