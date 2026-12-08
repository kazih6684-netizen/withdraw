import React from 'react';
import { getMemberBadgeTheme, getMemberInitials } from '../constants';
import { Shield, Zap } from 'lucide-react';

interface MemberDesignBadgeProps {
  name: string;
  role?: string;
  size?: 'sm' | 'md' | 'lg';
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
    sm: 'w-9 h-9 text-xs rounded-lg',
    md: 'w-11 h-11 text-sm rounded-xl',
    lg: 'w-12 h-12 text-sm rounded-xl',
  };

  const badgeSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-4.5 h-4.5',
  };

  const iconSizes = {
    sm: 9,
    md: 10,
    lg: 11,
  };

  return (
    <div
      className={`relative flex items-center justify-center font-bold tracking-wider shrink-0 border ${theme.bgClass} ${theme.borderClass} ${theme.textClass} ${sizeClasses[size]} ${className} select-none`}
    >
      <div className="absolute inset-x-1 top-0 h-px bg-white/15 pointer-events-none" />
      <span className="font-mono font-bold">{initials}</span>

      <div
        className={`absolute -bottom-1 -right-1 ${badgeSizes[size]} rounded-md border border-[#111216] flex items-center justify-center ${theme.accentBg} ${theme.accentText}`}
        title={isLeader ? 'Team Leader' : 'Team Trainer'}
      >
        {isLeader ? (
          <Shield size={iconSizes[size]} className="fill-current" />
        ) : (
          <Zap size={iconSizes[size]} className="fill-current" />
        )}
      </div>
    </div>
  );
};
