import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  useToastStore,
  type ToastItem,
  type ToastVariant,
} from '@/store/toastStore';

const VARIANT_META: Record<
  ToastVariant,
  {
    icon: typeof Info;
    iconColor: string;
    chipText: string;
    chipClass: string;
  }
> = {
  success: {
    icon: CheckCircle2,
    iconColor: 'text-[#137333]',
    chipText: 'Thành công',
    chipClass: 'bg-[#E6F4EA] text-[#137333]',
  },
  info: {
    icon: Info,
    iconColor: 'text-[#1A73E8]',
    chipText: 'Thông báo',
    chipClass: 'bg-[#E8F0FE] text-[#1A73E8]',
  },
  warning: {
    icon: AlertTriangle,
    iconColor: 'text-[#B06000]',
    chipText: 'Lưu ý',
    chipClass: 'bg-[#FEF7E0] text-[#B06000]',
  },
  error: {
    icon: AlertCircle,
    iconColor: 'text-[#C5221F]',
    chipText: 'Lỗi',
    chipClass: 'bg-[#FCE8E6] text-[#C5221F]',
  },
};

function ToastRow({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      dismiss(item.id);
    }, item.durationMs);
    return () => window.clearTimeout(timer);
  }, [dismiss, item.durationMs, item.id, paused]);

  const meta = VARIANT_META[item.variant];
  const Icon = meta.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto flex items-start gap-2.5 rounded-[8px] border border-[#DADCE0] bg-white px-3.5 py-2.5 shadow-[0_2px_6px_rgba(60,64,67,0.14)]"
    >
      <Icon
        className={cn('h-4 w-4 mt-0.5 shrink-0', meta.iconColor)}
        strokeWidth={1.9}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium leading-none',
              meta.chipClass,
            )}
          >
            {meta.chipText}
          </span>
        </div>
        <p className="mt-1 text-[13px] font-medium text-[#202124] leading-snug break-words">
          {item.message}
        </p>
        {item.detail && (
          <p className="mt-0.5 text-[12px] text-[#5F6368] leading-snug break-words">
            {item.detail}
          </p>
        )}
        {item.actionLabel && item.onAction && (
          <button
            type="button"
            onClick={() => {
              item.onAction?.();
              dismiss(item.id);
            }}
            className="mt-1.5 text-[12px] font-medium text-[#1A73E8] hover:text-[#1557B0] cursor-pointer"
          >
            {item.actionLabel}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Đóng thông báo"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
    </div>
  );
}

export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Thông báo hành vi"
      className="pointer-events-none fixed bottom-12 right-4 z-50 flex w-[348px] max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {toasts.map((item) => (
        <ToastRow key={item.id} item={item} />
      ))}
    </div>
  );
}
