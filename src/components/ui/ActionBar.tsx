import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Loader2, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface ActionItem {
  id: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  tone?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  hidden?: boolean;
}

interface ActionBarProps {
  actions: ActionItem[];
  maxVisible?: number;
  className?: string;
}

export function ActionBar({
  actions,
  maxVisible = 3,
  className,
}: ActionBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const active = actions.filter((a) => !a.hidden);
  const visible = active.slice(0, maxVisible);
  const overflow = active.slice(maxVisible);

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 184;
    const estimatedHeight = overflow.length * 36 + 12;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const top = openUp
      ? Math.max(8, rect.top - estimatedHeight - 4)
      : rect.bottom + 4;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth),
    );
    setMenuPos({ top, left });
  };

  useLayoutEffect(() => {
    if (!menuOpen) return;
    updatePosition();
  }, [menuOpen, overflow.length]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const handleScrollOrResize = () => setMenuOpen(false);

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [menuOpen]);

  if (active.length === 0) return null;

  return (
    <div
      className={cn('inline-flex items-center gap-0.5', className)}
      onClick={(e) => e.stopPropagation()}
    >
      {visible.map((item) => (
        <button
          key={item.id}
          type="button"
          title={item.label}
          aria-label={item.label}
          disabled={item.disabled || item.loading}
          onClick={(e) => {
            e.stopPropagation();
            item.onClick();
          }}
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-[6px] transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none',
            item.tone === 'danger'
              ? 'text-[#C5221F] hover:bg-[#FCE8E6]'
              : item.tone === 'primary'
                ? 'text-[#1D5CE5] hover:bg-[#EBF2FF]'
                : 'text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124]',
          )}
        >
          {item.loading ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
          ) : (
            item.icon
          )}
        </button>
      ))}

      {overflow.length > 0 && (
        <>
          <button
            ref={triggerRef}
            type="button"
            title="Thêm chức năng"
            aria-label="Thêm chức năng"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            className={cn(
              'inline-flex h-8 w-8 items-center justify-center rounded-[6px] transition-colors cursor-pointer',
              menuOpen
                ? 'bg-[#EBF2FF] text-[#1D5CE5]'
                : 'text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124]',
            )}
          >
            <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
          </button>

          {menuOpen &&
            createPortal(
              <div
                ref={menuRef}
                role="menu"
                style={{ top: menuPos.top, left: menuPos.left }}
                onClick={(e) => e.stopPropagation()}
                className="fixed z-[70] min-w-[184px] rounded-[8px] border border-[#DADCE0] bg-white py-1 shadow-[0_6px_18px_rgba(60,64,67,0.18)]"
              >
                {overflow.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled || item.loading}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      item.onClick();
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none',
                      item.tone === 'danger'
                        ? 'text-[#C5221F] hover:bg-[#FCE8E6]/70'
                        : item.tone === 'primary'
                          ? 'text-[#1D5CE5] hover:bg-[#EBF2FF]'
                          : 'text-[#202124] hover:bg-[#F8F9FA]',
                    )}
                  >
                    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
                      {item.loading ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          strokeWidth={1.75}
                        />
                      ) : (
                        item.icon
                      )}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>,
              document.body,
            )}
        </>
      )}
    </div>
  );
}
