import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { topicsApi } from '@/api/topics.api';
import { cn } from '@/lib/cn';
import type { EducationLevel, TopicTreeNodeResponse } from '@/types/topic';

interface TopicTreeSelectProps {
  label?: string;
  value: string;
  onChange: (topicId: string) => void;
  educationLevel?: EducationLevel | '';
  subject?: string;
  placeholder?: string;
  disabled?: boolean;
  includeArchived?: boolean;
  excludeIds?: string[];
  className?: string;
  variant?: 'field' | 'pill';
  showCount?: boolean;
}

interface FlatOption {
  id: string;
  name: string;
  fullPath: string;
  searchKey: string;
  level: number;
  questionCount: number;
}

function normalizeVi(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function flattenTree(
  nodes: TopicTreeNodeResponse[],
  excludeSet?: Set<string>,
): FlatOption[] {
  const result: FlatOption[] = [];
  const walk = (list: TopicTreeNodeResponse[], level: number) => {
    for (const node of list) {
      if (excludeSet?.has(node.id)) {
        continue;
      }
      result.push({
        id: node.id,
        name: node.name,
        fullPath: node.fullPath,
        searchKey: normalizeVi(`${node.name} ${node.fullPath} ${node.code}`),
        level,
        questionCount: node.questionCount,
      });
      if (node.children?.length) {
        walk(node.children, level + 1);
      }
    }
  };
  walk(nodes, 0);
  return result;
}

export function TopicTreeSelect({
  label,
  value,
  onChange,
  educationLevel,
  subject,
  placeholder = 'Tất cả topic',
  disabled,
  includeArchived = false,
  excludeIds,
  className,
  variant = 'field',
  showCount,
}: TopicTreeSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 320 });

  const { data: tree = [], isLoading } = useQuery({
    queryKey: [
      'topics',
      'tree',
      educationLevel ?? '',
      subject ?? '',
      includeArchived,
    ],
    queryFn: () =>
      topicsApi.getTopicTree({
        educationLevel: educationLevel || undefined,
        subject: subject || undefined,
        includeArchived,
      }),
    staleTime: 60_000,
  });

  const excludeKey = (excludeIds ?? []).join(',');
  const options = useMemo(
    () =>
      flattenTree(tree, excludeIds?.length ? new Set(excludeIds) : undefined),
    [tree, excludeKey],
  );

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value) ?? null,
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeVi(search);
    if (!q) return options;
    return options.filter((opt) => opt.searchKey.includes(q));
  }, [options, search]);

  const effectiveShowCount = showCount ?? variant === 'field';
  const menuItems = useMemo(
    () => [
      { id: '', label: placeholder, isEmptyOption: true, questionCount: 0 },
      ...filteredOptions.map((opt) => ({
        id: opt.id,
        label: opt.fullPath,
        isEmptyOption: false,
        questionCount: opt.questionCount,
      })),
    ],
    [filteredOptions, placeholder],
  );

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.max(rect.width, variant === 'pill' ? 320 : 280);
    const estimatedHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    const top = openUp
      ? Math.max(8, rect.top - Math.min(estimatedHeight, rect.top - 12))
      : rect.bottom + 4;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - width - 8, rect.left),
    );
    setMenuPos({ top, left, width: Math.min(width, window.innerWidth - 16) });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, filteredOptions.length]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    requestAnimationFrame(() => searchInputRef.current?.focus());

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setOpen(false);
      }
    };
    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      updatePosition();
    };

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  const handleSelect = (topicId: string) => {
    onChange(topicId);
    setOpen(false);
    setSearch('');
  };

  const displayText = isLoading
    ? 'Đang tải...'
    : selectedOption
      ? selectedOption.fullPath
      : placeholder;

  return (
    <div
      className={cn(variant === 'field' ? 'w-full' : 'inline-flex', className)}
      onClick={(e) => {
        if (variant === 'pill') e.stopPropagation();
      }}
    >
      {label && variant === 'field' && (
        <label className="mb-1.5 block text-[13px] font-medium text-[#202124]">
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || isLoading}
        title={selectedOption?.fullPath || placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => {
            if (!prev) setSearch('');
            return !prev;
          });
        }}
        className={cn(
          'inline-flex items-center justify-between gap-1.5 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
          variant === 'field'
            ? 'h-9 w-full rounded-[6px] border border-[#DADCE0] bg-white px-3 text-[13px] hover:border-[#C6C9CD] focus:border-[#1D5CE5] focus:outline-none focus:ring-2 focus:ring-[#EBF2FF]'
            : 'max-w-[300px] rounded-[4px] bg-[#F1F3F4] px-2 py-0.5 text-[11px] font-medium text-[#3C4043] hover:bg-[#E8EAED] focus:outline-none focus:ring-2 focus:ring-[#EBF2FF]',
          variant === 'field' && !selectedOption && 'text-[#5F6368]',
          variant === 'field' && selectedOption && 'text-[#202124]',
        )}
      >
        <span className="min-w-0 flex-1 truncate">{displayText}</span>
        <ChevronDown
          className={cn(
            'shrink-0 text-[#5F6368] transition-transform',
            variant === 'pill' ? 'h-3 w-3' : 'h-4 w-4',
            open && 'rotate-180',
          )}
          strokeWidth={2}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
            }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[80] overflow-hidden rounded-[8px] border border-[#DADCE0] bg-white shadow-[0_8px_24px_rgba(60,64,67,0.2)]"
          >
            <div className="border-b border-[#EAECEF] p-2">
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5F6368]"
                  strokeWidth={1.75}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setActiveIndex((i) =>
                        Math.min(i + 1, Math.max(0, menuItems.length - 1)),
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setActiveIndex((i) => Math.max(i - 1, 0));
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const picked = menuItems[activeIndex];
                      if (picked) handleSelect(picked.id);
                    }
                  }}
                  placeholder="Tìm chuyên đề..."
                  className="h-8 w-full rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] pl-8 pr-7 text-[12px] text-[#202124] placeholder:text-[#80868B] focus:border-[#1D5CE5] focus:bg-white focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Xóa tìm kiếm"
                    className="absolute right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[#5F6368] hover:bg-[#EAECEF] cursor-pointer"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[250px] overflow-y-auto py-1">
              {menuItems.map((item, idx) => {
                const isSelected = item.id === value;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id || '__empty__'}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12px] transition-colors cursor-pointer',
                      isActive ? 'bg-[#EBF2FF]' : 'hover:bg-[#F8F9FA]',
                      isSelected
                        ? 'font-semibold text-[#1D5CE5]'
                        : item.isEmptyOption
                          ? 'text-[#5F6368]'
                          : 'text-[#202124]',
                    )}
                  >
                    <span className="min-w-0 flex-1 break-words leading-snug">
                      {item.label}
                      {effectiveShowCount && !item.isEmptyOption && (
                        <span className="ml-1 text-[11px] font-normal text-[#80868B]">
                          ({item.questionCount})
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-[#1D5CE5]"
                        strokeWidth={2.2}
                      />
                    )}
                  </button>
                );
              })}

              {filteredOptions.length === 0 && search.trim() && (
                <div className="px-3 py-4 text-center text-[12px] text-[#80868B]">
                  Không tìm thấy chuyên đề
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
