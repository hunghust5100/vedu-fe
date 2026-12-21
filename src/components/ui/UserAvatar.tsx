import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatInitials } from '@/lib/format';
import { resolveMediaUrl } from '@/lib/media';

export type UserAvatarSize = 'sm' | 'md' | 'lg' | 'xl';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: UserAvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-[13px]',
  lg: 'h-12 w-12 text-[16px]',
  xl: 'h-16 w-16 text-[20px]',
};

export function UserAvatar({
  src,
  name,
  size = 'sm',
  className,
}: UserAvatarProps) {
  const resolvedSrc = resolveMediaUrl(src);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [resolvedSrc]);

  if (resolvedSrc && !imgError) {
    return (
      <img
        src={resolvedSrc}
        alt={name || 'Ảnh đại diện'}
        onError={() => setImgError(true)}
        className={cn(
          'rounded-full border border-[#DADCE0] object-cover shrink-0 bg-[#F8FAFC]',
          SIZE_CLASSES[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      aria-label={name || 'Ảnh đại diện'}
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-[#EBF2FF] font-semibold text-[#1D5CE5] shrink-0 select-none',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {formatInitials(name)}
    </span>
  );
}
