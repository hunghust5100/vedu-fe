import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-[420px]',
  md: 'max-w-[540px]',
  lg: 'max-w-[720px]',
  xl: 'max-w-[900px]',
  '2xl': 'max-w-[1060px]',
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  headerExtra?: ReactNode;
  size?: ModalSize;
  className?: string;
  bodyClassName?: string;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  headerExtra,
  size = 'md',
  className,
  bodyClassName,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202124]/35 p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'flex max-h-[90vh] w-full flex-col rounded-[10px] border border-[#DADCE0] bg-white shadow-[0_8px_28px_rgba(60,64,67,0.22)]',
          SIZE_CLASSES[size],
          className,
        )}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DADCE0] px-5 py-3.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            <h3 className="truncate text-[15px] font-semibold text-[#202124]">
              {title}
            </h3>
            {headerExtra}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className={cn('min-h-0 flex-1 overflow-y-auto p-5', bodyClassName)}>
          {children}
        </div>
        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#DADCE0] px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
