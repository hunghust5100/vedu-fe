import { useId } from 'react';
import { cn } from '@/lib/cn';

export type VeduLogoVariant = 'mark' | 'app-icon' | 'horizontal' | 'stacked';
export type VeduLogoSize = 'sm' | 'md' | 'lg';

interface VeduLogoProps {
  variant?: VeduLogoVariant;
  size?: VeduLogoSize;
  showTagline?: boolean;
  inverted?: boolean;
  className?: string;
}

const SIZE_MAP: Record<
  VeduLogoSize,
  {
    iconPx: number;
    appIconPx: number;
    wordmarkClass: string;
    dividerClass: string;
    taglineHClass: string;
    taglineSClass: string;
    gapClass: string;
  }
> = {
  sm: {
    iconPx: 32,
    appIconPx: 32,
    wordmarkClass: 'text-[20px] leading-none',
    dividerClass: 'h-6',
    taglineHClass: 'text-[8.5px] leading-[1.3] tracking-[0.06em]',
    taglineSClass: 'text-[10px] leading-[1.3] tracking-[0.08em]',
    gapClass: 'gap-2',
  },
  md: {
    iconPx: 40,
    appIconPx: 40,
    wordmarkClass: 'text-[25px] leading-none',
    dividerClass: 'h-7',
    taglineHClass: 'text-[10px] leading-[1.3] tracking-[0.06em]',
    taglineSClass: 'text-[11px] leading-[1.35] tracking-[0.09em]',
    gapClass: 'gap-2.5',
  },
  lg: {
    iconPx: 54,
    appIconPx: 56,
    wordmarkClass: 'text-[34px] leading-none',
    dividerClass: 'h-9',
    taglineHClass: 'text-[11px] leading-[1.35] tracking-[0.07em]',
    taglineSClass: 'text-[12px] leading-[1.4] tracking-[0.11em]',
    gapClass: 'gap-3',
  },
};

function EmblemSvg({
  width,
  height,
  inverted,
}: {
  width: number;
  height: number;
  inverted: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const gradMain = `vedu-grad-${uid}`;
  const gradCap = `vedu-cap-${uid}`;
  const gradCheck = `vedu-check-${uid}`;
  const goldColor = inverted ? '#FCD34D' : '#F59E0B';

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id={gradMain}
          x1="8"
          y1="26"
          x2="56"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={inverted ? '#FFFFFF' : '#1D5CE5'} />
          <stop offset="55%" stopColor={inverted ? '#F0F9FF' : '#0EA5E9'} />
          <stop offset="100%" stopColor={inverted ? '#E0F2FE' : '#06B6D4'} />
        </linearGradient>
        <linearGradient
          id={gradCap}
          x1="18"
          y1="6"
          x2="46"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={inverted ? '#FFFFFF' : '#1D5CE5'} />
          <stop offset="100%" stopColor={inverted ? '#E0F2FE' : '#06B6D4'} />
        </linearGradient>
        <linearGradient
          id={gradCheck}
          x1="20"
          y1="40"
          x2="54"
          y2="16"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={inverted ? '#FFFFFF' : '#1D5CE5'} />
          <stop offset="60%" stopColor={inverted ? '#FFFFFF' : '#0284C7'} />
          <stop offset="100%" stopColor={inverted ? '#E0F2FE' : '#06B6D4'} />
        </linearGradient>
      </defs>

      {/* Open book outer covers */}
      <path
        d="M9 28.5C9 26.8 10.3 25.5 12 25.5H14.5C15.6 25.5 16.5 26.4 16.5 27.5V48C16.5 48 23.5 48 27.2 50.2C29.4 51.5 31 53.2 32 54.4C33 53.2 34.6 51.5 36.8 50.2C40.5 48 47.5 48 47.5 48V27.5C47.5 26.4 48.4 25.5 49.5 25.5H52C53.7 25.5 55 26.8 55 28.5V49.2C55 51.2 53.4 52.8 51.4 52.8C45.7 52.8 39.7 53.9 35.1 57.1C33.2 58.4 30.8 58.4 28.9 57.1C24.3 53.9 18.3 52.8 12.6 52.8C10.6 52.8 9 51.2 9 49.2V28.5Z"
        fill={`url(#${gradMain})`}
      />

      {/* Open book inner page contour */}
      <path
        d="M16.5 28.2C16.5 27 17.5 26.1 18.7 26.1C22.2 26.1 25.7 27 28.5 28.5L26.9 31.3C24.4 30 21.8 29.4 19.3 29.3V46.1C23.5 46.2 27.7 47.4 31.1 50.1L32 50.8L32.9 50.1C36.3 47.4 40.5 46.2 44.7 46.1V31.5L47.5 28.7V47.6C47.5 48.4 46.9 49.1 46.1 49.1C41.8 49.2 37.3 50.5 33.8 53.3C32.7 54.1 31.3 54.1 30.2 53.3C26.7 50.5 22.2 49.2 17.9 49.1C17.1 49.1 16.5 48.4 16.5 47.6V28.2Z"
        fill={`url(#${gradMain})`}
        opacity={inverted ? 0.92 : 0.88}
      />

      {/* Bold checkmark forming a subtle V */}
      <path
        d="M21.8 31.2C23.3 29.9 25.6 30.1 26.8 31.6L31.9 38.4C37.2 30.8 44.8 23.1 54.8 18.1C55.7 17.6 56.2 18.8 55.3 19.5C45.8 26.5 38.5 36.1 33.4 46.1C32.6 47.6 30.4 47.6 29.5 46.2L21.3 35.6C20.2 34.2 20.4 32.3 21.8 31.2Z"
        fill={`url(#${gradCheck})`}
      />

      {/* Graduation cap diamond top */}
      <path
        d="M32 6.8L46.6 13.4C47.4 13.8 47.4 14.9 46.6 15.3L32 21.9L17.4 15.3C16.6 14.9 16.6 13.8 17.4 13.4L32 6.8Z"
        fill={`url(#${gradCap})`}
      />

      {/* Graduation cap base */}
      <path
        d="M23.5 19.7L32 23.6L40.5 19.7V24.6C40.5 25.2 40.2 25.7 39.7 26L33.1 29.7C32.4 30.1 31.6 30.1 30.9 29.7L24.3 26C23.8 25.7 23.5 25.2 23.5 24.6V19.7Z"
        fill={`url(#${gradCap})`}
      />

      {/* Cap gold tassel */}
      <path
        d="M32 14.1L42.2 16.7V23.2"
        stroke={goldColor}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="42.2" cy="24.2" r="1.65" fill={goldColor} />

      {/* 4-point sparkle star */}
      <path
        d="M52.5 5.2L53.6 8.6L57 9.7L53.6 10.8L52.5 14.2L51.4 10.8L48 9.7L51.4 8.6L52.5 5.2Z"
        fill={goldColor}
      />
    </svg>
  );
}

function AppIconSvg({ size }: { size: number }) {
  const uid = useId().replace(/:/g, '');
  const bgGrad = `vedu-bg-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id={bgGrad}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1D5CE5" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" rx="14" fill={`url(#${bgGrad})`} />

      <g transform="translate(8, 8) scale(0.75)">
        {/* Open book */}
        <path
          d="M9 28.5C9 26.8 10.3 25.5 12 25.5H14.5C15.6 25.5 16.5 26.4 16.5 27.5V48C16.5 48 23.5 48 27.2 50.2C29.4 51.5 31 53.2 32 54.4C33 53.2 34.6 51.5 36.8 50.2C40.5 48 47.5 48 47.5 48V27.5C47.5 26.4 48.4 25.5 49.5 25.5H52C53.7 25.5 55 26.8 55 28.5V49.2C55 51.2 53.4 52.8 51.4 52.8C45.7 52.8 39.7 53.9 35.1 57.1C33.2 58.4 30.8 58.4 28.9 57.1C24.3 53.9 18.3 52.8 12.6 52.8C10.6 52.8 9 51.2 9 49.2V28.5Z"
          fill="#FFFFFF"
        />
        {/* Checkmark V */}
        <path
          d="M21.2 31.4C22.8 30 25.3 30.2 26.6 31.8L31.9 38.6C37.4 30.7 45.2 22.8 55.4 17.8C56.4 17.3 56.9 18.6 56 19.4C46.2 26.6 38.7 36.4 33.5 46.6C32.7 48.2 30.3 48.2 29.4 46.7L20.8 35.9C19.6 34.5 19.8 32.5 21.2 31.4Z"
          fill="#FFFFFF"
        />
        {/* Graduation cap */}
        <path
          d="M32 6.8L46.8 13.5C47.6 13.9 47.6 15 46.8 15.4L32 22.1L17.2 15.4C16.4 15 16.4 13.9 17.2 13.5L32 6.8Z"
          fill="#FFFFFF"
        />
        <path
          d="M23.5 19.8L32 23.7L40.5 19.8V24.6C40.5 25.2 40.2 25.7 39.7 26L33.1 29.7C32.4 30.1 31.6 30.1 30.9 29.7L24.3 26C23.8 25.7 23.5 25.2 23.5 24.6V19.7Z"
          fill="#FFFFFF"
          opacity="0.94"
        />
        {/* Gold tassel & star */}
        <path
          d="M32 14.2L42.4 16.8V23.4"
          stroke="#FCD34D"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="42.4" cy="24.5" r="1.9" fill="#FCD34D" />
        <path
          d="M52.8 4.8L54 8.6L57.8 9.8L54 11L52.8 14.8L51.6 11L47.8 9.8L51.6 8.6L52.8 4.8Z"
          fill="#FCD34D"
        />
      </g>
    </svg>
  );
}

export function VeduLogo({
  variant = 'horizontal',
  size = 'md',
  showTagline = false,
  inverted = false,
  className,
}: VeduLogoProps) {
  const s = SIZE_MAP[size];

  if (variant === 'mark') {
    return (
      <span className={cn('inline-flex items-center', className)}>
        <EmblemSvg width={s.iconPx} height={s.iconPx} inverted={inverted} />
      </span>
    );
  }

  if (variant === 'app-icon') {
    return (
      <span className={cn('inline-flex items-center', className)}>
        <AppIconSvg size={s.appIconPx} />
      </span>
    );
  }

  const wordmark = (
    <span
      className={cn(
        'font-bold tracking-[-0.03em] select-none',
        s.wordmarkClass,
      )}
    >
      <span
        className={
          inverted
            ? 'text-[#E0F2FE]'
            : 'bg-gradient-to-br from-[#1D5CE5] via-[#0EA5E9] to-[#06B6D4] bg-clip-text text-transparent'
        }
      >
        v
      </span>
      <span className={inverted ? 'text-white' : 'text-[#0F172A]'}>Edu</span>
    </span>
  );

  if (variant === 'stacked') {
    return (
      <div className={cn('inline-flex flex-col items-center text-center', className)}>
        <EmblemSvg
          width={Math.round(s.iconPx * 1.45)}
          height={Math.round(s.iconPx * 1.45)}
          inverted={inverted}
        />
        <div className="mt-1.5">{wordmark}</div>
        {showTagline && (
          <p
            className={cn(
              'mt-1.5 font-semibold uppercase',
              s.taglineSClass,
              inverted ? 'text-white/85' : 'text-[#0F172A]/75',
            )}
          >
            Lớp học • Thi &amp; Luyện đề trực tuyến
          </p>
        )}
      </div>
    );
  }

  return (
    <span className={cn('inline-flex items-center', s.gapClass, className)}>
      <EmblemSvg width={s.iconPx} height={s.iconPx} inverted={inverted} />
      {wordmark}
      {showTagline && (
        <span className="hidden sm:inline-flex items-center gap-2.5 ml-1">
          <span
            className={cn(
              'w-px shrink-0',
              s.dividerClass,
              inverted ? 'bg-white/30' : 'bg-[#CBD5E1]',
            )}
          />
          <span
            className={cn(
              'font-semibold uppercase whitespace-nowrap',
              s.taglineHClass,
              inverted ? 'text-white/85' : 'text-[#334155]',
            )}
          >
            <span className="block">Lớp học</span>
            <span className="block">Thi &amp; Luyện đề trực tuyến</span>
          </span>
        </span>
      )}
    </span>
  );
}
