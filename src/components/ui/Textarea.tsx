import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className, id, rows = 3, ...props }, ref) => {
    const textareaId = id || props.name;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-[13px] font-medium text-[#202124] mb-1.5"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          className={cn(
            'w-full rounded-[6px] border bg-white px-3 py-2 text-[14px] text-[#202124] placeholder:text-[#9AA0A6] transition-colors',
            'focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]',
            'disabled:bg-[#F8F9FA] disabled:text-[#5F6368] disabled:cursor-not-allowed',
            error
              ? 'border-[#C5221F] focus:border-[#C5221F] focus:ring-[#FCE8E6]'
              : 'border-[#DADCE0]',
            className,
          )}
          {...props}
        />
        {error && <p className="mt-1 text-[12px] text-[#C5221F]">{error}</p>}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';
