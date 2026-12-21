import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { gradingApi } from '@/api/grading.api';
import { overviewApi } from '@/api/overview.api';
import { NAV_SECTIONS } from '@/config/navigation';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/store/authStore';
import { useLayoutStore } from '@/store/layoutStore';

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const collapsed = useLayoutStore((s) => s.sidebarCollapsed);

  const canModerate = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const { data: inboxPage } = useQuery({
    queryKey: ['overview', 'inbox-count', user?.id],
    queryFn: () => overviewApi.getInboxUnresolved(),
    enabled: Boolean(user && canModerate),
    staleTime: 30_000,
    retry: false,
  });

  const unresolvedCount = inboxPage?.totalElements ?? 0;

  const { data: gradingPage } = useQuery({
    queryKey: ['overview', 'grading-count', user?.id],
    queryFn: () =>
      gradingApi.listGradingQueue({
        status: 'PENDING_MANUAL_GRADING',
        page: 0,
        size: 1,
      }),
    enabled: Boolean(user && canModerate),
    staleTime: 30_000,
    retry: false,
  });

  const pendingGradingCount = gradingPage?.totalElements ?? 0;

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => user?.role && item.roles.includes(user.role),
    ),
  })).filter((section) => section.items.length > 0);

  const navContent = (isCompact: boolean) => (
    <nav className="flex flex-col gap-1 p-2.5">
      {visibleSections.map((section, idx) => (
        <div
          key={section.id}
          className={cn(idx > 0 && 'mt-2 pt-2.5 border-t border-[#DADCE0]')}
        >
          {section.title && !isCompact && (
            <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#5F6368]">
              {section.title}
            </p>
          )}
          <div className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  onClick={onMobileClose}
                  title={isCompact ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-[6px] px-2.5 h-9 text-[13px] transition-colors',
                      isCompact && 'justify-center px-0',
                      isActive
                        ? 'bg-[#EBF2FF] text-[#1D5CE5] font-medium'
                        : 'text-[#202124] hover:bg-[#ECEEF1]',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-[#1D5CE5]' : 'text-[#5F6368]',
                        )}
                        strokeWidth={1.75}
                      />
                      {!isCompact && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge === 'inbox' && unresolvedCount > 0 && (
                            <span className="rounded-[4px] bg-[#EBF2FF] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[#1D5CE5]">
                              {unresolvedCount}
                            </span>
                          )}
                          {item.badge === 'grading' && pendingGradingCount > 0 && (
                            <span className="rounded-[4px] bg-[#FEF7E0] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[#B06000]">
                              {pendingGradingCount}
                            </span>
                          )}
                        </>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden lg:flex shrink-0 flex-col border-r border-[#DADCE0] bg-[#F8F9FA] overflow-y-auto transition-[width] duration-150',
          collapsed ? 'w-[64px]' : 'w-[240px]',
        )}
      >
        {navContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-x-0 top-[60px] bottom-0 z-40 flex lg:hidden bg-[#202124]/30"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && onMobileClose) {
              onMobileClose();
            }
          }}
        >
          <aside className="w-[240px] h-full border-r border-[#DADCE0] bg-[#F8F9FA] overflow-y-auto">
            {navContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
