import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightElement?: ReactNode;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      leftIcon,
      rightElement,
      containerClassName,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    const inputId = id || props.name;

    return (
      <div className={containerClassName ?? 'w-full'}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[13px] font-medium text-[#202124] mb-1.5"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 text-[#5F6368] inline-flex items-center">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full h-9 rounded-[6px] border bg-white text-[14px] text-[#202124] placeholder:text-[#9AA0A6] transition-colors',
              'focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]',
              'disabled:bg-[#F8F9FA] disabled:text-[#5F6368] disabled:cursor-not-allowed',
              error
                ? 'border-[#C5221F] focus:border-[#C5221F] focus:ring-[#FCE8E6]'
                : 'border-[#DADCE0]',
              leftIcon ? 'pl-9' : 'pl-3',
              rightElement ? 'pr-9' : 'pr-3',
              className,
            )}
            {...props}
          />
          {rightElement && (
            <span className="absolute right-2.5 inline-flex items-center">
              {rightElement}
            </span>
          )}
        </div>
        {error && (
          <p className="mt-1 text-[12px] text-[#C5221F]">{error}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
