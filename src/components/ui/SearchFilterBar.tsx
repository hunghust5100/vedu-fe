import { useState, type ReactNode } from 'react';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';

interface SearchFilterBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hideSearch?: boolean;
  filterCount?: number;
  onResetFilters?: () => void;
  filters?: ReactNode;
  extraRight?: ReactNode;
  defaultFiltersOpen?: boolean;
  className?: string;
}

export function SearchFilterBar({
  value,
  onChange,
  placeholder = 'Tìm kiếm theo nội dung hoặc ID...',
  hideSearch = false,
  filterCount = 0,
  onResetFilters,
  filters,
  extraRight,
  defaultFiltersOpen = false,
  className,
}: SearchFilterBarProps) {
  const [filtersOpen, setFiltersOpen] = useState(defaultFiltersOpen);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChange(value.trim());
  };

  const hasFilters = Boolean(filters);
  const filterActive = filtersOpen || filterCount > 0;

  return (
    <Card className={cn('p-3 space-y-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        {!hideSearch && (
          <form
            onSubmit={handleSubmit}
            className="flex min-w-[200px] flex-1 items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6368]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="h-9 w-full rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] pl-9 pr-8 text-[13px] text-[#202124] placeholder:text-[#5F6368] focus:border-[#1D5CE5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EBF2FF]"
              />
              {value && (
                <button
                  type="button"
                  onClick={() => onChange('')}
                  aria-label="Xóa từ khóa"
                  title="Xóa từ khóa"
                  className="absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[#5F6368] hover:bg-[#E8EAED] hover:text-[#202124] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>
          </form>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            title={filtersOpen ? 'Ẩn bộ lọc' : 'Bộ lọc'}
            aria-label="Bộ lọc"
            aria-expanded={filtersOpen}
            className={cn(
              'relative inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] border px-2.5 text-[13px] font-medium transition-colors cursor-pointer shrink-0',
              filterActive
                ? 'border-[#AECBFA] bg-[#EBF2FF] text-[#1D5CE5]'
                : 'border-[#DADCE0] bg-white text-[#5F6368] hover:bg-[#F8F9FA] hover:text-[#202124]',
            )}
          >
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
            {filterCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1D5CE5] px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
                {filterCount}
              </span>
            )}
          </button>
        )}

        {extraRight && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {extraRight}
          </div>
        )}
      </div>

      {hasFilters && filtersOpen && (
        <div className="border-t border-[#DADCE0] pt-3 space-y-2.5">
          {filters}
          {filterCount > 0 && onResetFilters && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                Đặt lại bộ lọc
              </button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
