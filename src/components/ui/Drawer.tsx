import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  headerExtra?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<'md' | 'lg' | 'xl', string> = {
  md: 'max-w-[540px]',
  lg: 'max-w-[760px]',
  xl: 'max-w-[940px]',
};

export function Drawer({
  open,
  onClose,
  title,
  headerExtra,
  children,
  footer,
  size = 'lg',
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#202124]/25"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'flex h-full w-full flex-col border-l border-[#DADCE0] bg-white shadow-[0_4px_16px_rgba(60,64,67,0.18)]',
          SIZE_CLASSES[size],
        )}
      >
        <div className="flex h-[56px] shrink-0 items-center justify-between gap-3 border-b border-[#DADCE0] px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <h2 className="truncate text-[16px] font-semibold text-[#202124]">
              {title}
            </h2>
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

        <div className="flex-1 overflow-y-auto p-5">{children}</div>

        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#DADCE0] bg-[#F8F9FA] px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
