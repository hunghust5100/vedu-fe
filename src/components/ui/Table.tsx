import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface TableProps {
  children: ReactNode;
  className?: string;
}

export function TableContainer({ children, className }: TableProps) {
  return (
    <div className={cn('w-full overflow-x-auto', className)}>
      <table className="w-full border-collapse text-left text-[13px]">
        {children}
      </table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return (
    <thead className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0]">
      {children}
    </thead>
  );
}

export function TableHeaderCell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <th className={cn('px-3 py-2.5 text-[12px] font-medium whitespace-nowrap', className)}>
      {children}
    </th>
  );
}

export function TableRow({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        'border-b border-[#DADCE0] last:border-b-0 transition-colors hover:bg-[#F8F9FA]',
        onClick && 'cursor-pointer',
        className,
      )}
    >
      {children}
    </tr>
  );
}

export function TableCell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <td className={cn('px-3 py-2.5 text-[#202124] align-middle', className)}>{children}</td>;
}
