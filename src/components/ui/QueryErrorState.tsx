import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { toAppApiError } from '@/lib/http';

interface QueryErrorStateProps {
  error?: unknown;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}

export function QueryErrorState({
  error,
  message,
  onRetry,
  compact = false,
  className,
}: QueryErrorStateProps) {
  const displayMessage =
    message ||
    (error ? toAppApiError(error).message : 'Không thể tải dữ liệu từ máy chủ');

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 text-center',
        compact ? 'px-4 py-6' : 'px-4 py-12',
        className,
      )}
    >
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE8E6] text-[#C5221F]">
        <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <div className="space-y-1 max-w-[420px]">
        <p className="text-[14px] font-medium text-[#202124]">
          Không thể tải dữ liệu
        </p>
        <p className="text-[13px] text-[#5F6368]">{displayMessage}</p>
      </div>
      {onRetry && (
        <Button
          size="sm"
          variant="secondary"
          icon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />}
          onClick={onRetry}
        >
          Thử lại
        </Button>
      )}
    </div>
  );
}
