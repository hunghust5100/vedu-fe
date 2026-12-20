import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[8px] border border-[#DADCE0] bg-white',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, action, className }: CardHeaderProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-b border-[#DADCE0] px-4 py-3',
        className,
      )}
    >
      <h2 className="text-[15px] font-semibold text-[#202124] truncate">{title}</h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
