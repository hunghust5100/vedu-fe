import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalElements?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  totalElements,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1 && (totalElements === undefined || totalElements === 0)) {
    return null;
  }

  return (
    <div className="flex items-center justify-between border-t border-[#DADCE0] px-4 py-2.5 text-[13px] text-[#5F6368]">
      <span>
        {totalElements !== undefined ? `${totalElements} mục` : ''}
      </span>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
          icon={<ChevronLeft className="h-4 w-4" strokeWidth={1.75} />}
        >
          Trước
        </Button>
        <span className="tabular-nums text-[12px]">
          {page + 1} / {Math.max(1, totalPages)}
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={page + 1 >= totalPages}
          onClick={() => onPageChange(page + 1)}
          icon={<ChevronRight className="h-4 w-4" strokeWidth={1.75} />}
        >
          Sau
        </Button>
      </div>
    </div>
  );
}
