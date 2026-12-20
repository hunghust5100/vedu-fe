import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    { label, error, containerClassName, className, id, children, ...props },
    ref,
  ) => {
    const selectId = id || props.name;

    return (
      <div className={containerClassName ?? 'w-full'}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-[13px] font-medium text-[#202124] mb-1.5"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'w-full h-9 rounded-[6px] border bg-white px-3 text-[14px] text-[#202124] transition-colors',
            'focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]',
            'disabled:bg-[#F8F9FA] disabled:text-[#5F6368] disabled:cursor-not-allowed',
            error ? 'border-[#C5221F]' : 'border-[#DADCE0]',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="mt-1 text-[12px] text-[#C5221F]">{error}</p>}
      </div>
    );
  },
);

Select.displayName = 'Select';
