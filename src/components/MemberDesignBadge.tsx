import React from 'react';
import { Award, Shield } from 'lucide-react';
import { getMemberBadgeTheme, getMemberInitials } from '../constants';

interface MemberDesignBadgeProps {
  name: string;
  role?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  colorIndex?: number;
  className?: string;
}

export const MemberDesignBadge: React.FC<MemberDesignBadgeProps> = ({
  name,
  role = 'leader',
  size = 'md',
  colorIndex,
  className = '',
}) => {
  const theme = getMemberBadgeTheme(name || 'Member', role, colorIndex);
  const initials = getMemberInitials(name || 'Member');
  const isLeader = role === 'leader';

  const sizeClasses = {
    sm: 'w-9 h-9 text-[11px]',
    md: 'w-11 h-11 text-xs',
    lg: 'w-12 h-12 text-sm',
    xl: 'w-14 h-14 text-base',
  };

  const badgeSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-4.5 h-4.5',
    xl: 'w-5 h-5',
  };

  const iconSizes = {
    sm: 8,
    md: 9,
    lg: 10,
    xl: 11,
  };

  return (
    <div
      className={`relative rounded-full flex items-center justify-center font-semibold tracking-wider shrink-0 border ${theme.bgClass} ${theme.borderClass} ${theme.textClass} ${sizeClasses[size]} ${className} select-none ring-1 ring-inset ring-white/10`}
    >
      {/* Subtle formal executive portrait collar watermark */}
      <svg
        viewBox="0 0 40 40"
        className="absolute inset-0 w-full h-full rounded-full pointer-events-none opacity-[0.14]"
        aria-hidden="true"
      >
        <path
          d="M8 38c1.5-6.5 6.5-10 12-10s10.5 3.5 12 10"
          fill="currentColor"
        />
      </svg>

      <span className="relative z-10 font-sans font-bold tracking-wider">{initials}</span>

      <div
        className={`absolute -bottom-0.5 -right-0.5 ${badgeSizes[size]} rounded-full border border-zinc-700 ring-2 ring-[#111216] flex items-center justify-center ${theme.accentBg} ${theme.accentText} z-10`}
        title={isLeader ? 'Team Leader' : 'Team Trainer'}
      >
        {isLeader ? (
          <Shield size={iconSizes[size]} />
        ) : (
          <Award size={iconSizes[size]} />
        )}
      </div>
    </div>
  );
};
