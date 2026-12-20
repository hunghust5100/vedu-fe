import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
      <div className="mb-2 text-[#5F6368]">
        {icon ?? <Inbox className="h-7 w-7" strokeWidth={1.5} />}
      </div>
      <p className="text-[14px] font-medium text-[#202124]">{title}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
