import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpenCheck,
  ChevronDown,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { overviewApi } from '@/api/overview.api';
import { formatInitials, formatRoleLabel } from '@/lib/format';
import { useAuthStore } from '@/store/authStore';
import { useLayoutStore } from '@/store/layoutStore';
import { toast } from '@/store/toastStore';

interface HeaderProps {
  onMobileMenuToggle?: () => void;
}

export function Header({ onMobileMenuToggle }: HeaderProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearSession = useAuthStore((s) => s.clearSession);
  const sidebarCollapsed = useLayoutStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useLayoutStore((s) => s.toggleSidebar);

  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const canModerate = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const { data: inboxPage } = useQuery({
    queryKey: ['overview', 'inbox-count', user?.id],
    queryFn: () => overviewApi.getInboxUnresolved(),
    enabled: Boolean(user && canModerate),
    staleTime: 30_000,
    retry: false,
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      toast.info('Nhập từ khóa hoặc mã #ID để tìm');
      return;
    }
    const numMatch = clean.match(/^#(\d+)$/);
    if (numMatch) {
      navigate(`/exams?numericId=${numMatch[1]}`);
      return;
    }
    navigate(`/exams?keyword=${encodeURIComponent(clean)}`);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await authApi.logout(refreshToken);
    } catch {
      // ignore remote error, still clear local session
    } finally {
      clearSession();
      toast.info('Đã đăng xuất');
      navigate('/login', { replace: true });
    }
  };

  const unresolvedCount = inboxPage?.totalElements ?? 0;

  return (
    <header className="h-[60px] shrink-0 border-b border-[#DADCE0] bg-white px-4 flex items-center justify-between gap-4 z-30">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => {
            if (window.innerWidth < 1024 && onMobileMenuToggle) {
              onMobileMenuToggle();
            } else {
              toggleSidebar();
            }
          }}
          aria-label={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] cursor-pointer"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>

        <Link
          to="/dashboard"
          className="flex items-center gap-2.5 text-[#202124] no-underline"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#E8F0FE] text-[#1A73E8]">
            <BookOpenCheck className="h-4.5 w-4.5" strokeWidth={1.9} />
          </span>
          <span className="text-[16px] font-semibold tracking-tight text-[#202124]">
            ExamOcr
          </span>
        </Link>
      </div>

      <form
        onSubmit={handleSearch}
        className="hidden sm:flex flex-1 max-w-[440px] items-center"
      >
        <div className="relative w-full">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6368]"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm #ID, câu hỏi, đề thi..."
            className="h-9 w-full rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] pl-9 pr-3 text-[13px] text-[#202124] placeholder:text-[#5F6368] focus:bg-white focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#E8F0FE]"
          />
        </div>
      </form>

      <div className="flex items-center gap-1.5">
        {canModerate && (
          <Link
            to="/inbox"
            title="Hộp thư hỏi đáp"
            aria-label="Hộp thư hỏi đáp"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124]"
          >
            <MessageSquare className="h-4.5 w-4.5" strokeWidth={1.75} />
            {unresolvedCount > 0 && (
              <span className="absolute right-1 top-1 min-w-[16px] h-4 rounded-[4px] bg-[#E8F0FE] px-1 text-center text-[10px] font-semibold leading-4 text-[#1A73E8]">
                {unresolvedCount > 99 ? '99+' : unresolvedCount}
              </span>
            )}
          </Link>
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-[6px] px-2 py-1 hover:bg-[#F1F3F4] cursor-pointer"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-7 w-7 rounded-full border border-[#DADCE0] object-cover"
              />
            ) : (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#E8F0FE] text-[12px] font-semibold text-[#1A73E8]">
                {formatInitials(user?.fullName)}
              </span>
            )}
            <div className="hidden md:block text-left leading-tight">
              <p className="text-[13px] font-medium text-[#202124] max-w-[140px] truncate">
                {user?.fullName || user?.username}
              </p>
              <p className="text-[11px] text-[#5F6368]">
                {formatRoleLabel(user?.role)}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-[#5F6368]" strokeWidth={1.75} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-[8px] border border-[#DADCE0] bg-white py-1 shadow-[0_2px_6px_rgba(60,64,67,0.14)] z-50">
              <div className="border-b border-[#DADCE0] px-3 py-2">
                <p className="text-[13px] font-medium text-[#202124] truncate">
                  {user?.fullName}
                </p>
                <p className="text-[12px] text-[#5F6368] truncate">
                  {user?.email}
                </p>
              </div>
              <Link
                to="/profile"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-[#202124] hover:bg-[#F8F9FA]"
              >
                <UserIcon className="h-4 w-4 text-[#5F6368]" strokeWidth={1.75} />
                Hồ sơ cá nhân
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-[#C5221F] hover:bg-[#FCE8E6]/60 cursor-pointer"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
