import React, { useEffect, useState } from 'react';
import { Award, Shield } from 'lucide-react';
import { getMemberBadgeTheme, getMemberInitials } from '../constants';

interface MemberDesignBadgeProps {
  name: string;
  role?: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  colorIndex?: number;
  className?: string;
  ringClassName?: string;
}

function isSafeAvatarSrc(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return (
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)
  );
}

export const MemberDesignBadge: React.FC<MemberDesignBadgeProps> = ({
  name,
  role = 'leader',
  avatarUrl,
  size = 'md',
  colorIndex,
  className = '',
  ringClassName = 'ring-[#111216]',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const theme = getMemberBadgeTheme(name || 'Member', role, colorIndex);
  const initials = getMemberInitials(name || 'Member');
  const isLeader = role === 'leader';
  const showImage = Boolean(avatarUrl && isSafeAvatarSrc(avatarUrl) && !imgError);
  const isLightRing = ringClassName.includes('white');

  const sizeClasses = {
    sm: 'w-9 h-9 text-[11px]',
    md: 'w-11 h-11 text-xs',
    lg: 'w-12 h-12 text-sm',
    xl: 'w-14 h-14 text-base',
    '2xl': 'w-20 h-20 text-xl',
  };

  const badgeSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-4.5 h-4.5',
    xl: 'w-5 h-5',
    '2xl': 'w-6 h-6',
  };

  const iconSizes = {
    sm: 8,
    md: 9,
    lg: 10,
    xl: 11,
    '2xl': 13,
  };

  return (
    <div className={`relative rounded-full shrink-0 ${sizeClasses[size]} ${className} select-none`}>
      <div
        className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center font-semibold tracking-wider border ${
          showImage
            ? isLightRing
              ? 'bg-slate-100 border-slate-200'
              : 'bg-zinc-900 border-zinc-700/90'
            : `${theme.bgClass} ${theme.borderClass} ${theme.textClass}`
        } ring-1 ring-inset ${isLightRing ? 'ring-black/5' : 'ring-white/10'}`}
      >
        {showImage ? (
          <img
            src={avatarUrl}
            alt={name || 'Member'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-sans font-bold tracking-wider">{initials}</span>
        )}
      </div>

      <div
        className={`absolute -bottom-0.5 -right-0.5 ${badgeSizes[size]} rounded-full border ${
          isLightRing ? 'border-slate-200' : 'border-zinc-700'
        } ring-2 ${ringClassName} flex items-center justify-center ${theme.accentBg} ${theme.accentText} z-10`}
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
