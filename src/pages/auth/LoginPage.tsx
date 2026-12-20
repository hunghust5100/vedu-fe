import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BookOpenCheck, Eye, EyeOff } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';

interface LocationState {
  from?: string;
}

const DEMO_ACCOUNTS = [
  { label: 'Admin', identifier: 'admin', password: 'admin' },
  { label: 'Giáo viên', identifier: 'teacher', password: 'teacher' },
  { label: 'Học sinh', identifier: 'student', password: 'student' },
] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setSession = useAuthStore((s) => s.setSession);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const from = (location.state as LocationState | null)?.from || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim() || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ thông tin');
      return;
    }

    setLoading(true);
    try {
      const auth = await authApi.login({
        identifier: identifier.trim(),
        password,
      });
      setSession(auth);
      toast.success('Đã đăng nhập', {
        detail: `${auth.user.fullName} (${auth.user.role})`,
      });
      navigate(from, { replace: true });
    } catch (err) {
      const apiErr = toAppApiError(err);
      setErrorMessage(apiErr.message);
      toast.error(apiErr.message);
    } finally {
      setLoading(false);
    }
  };

  const applyDemoAccount = (id: string, pwd: string, label: string) => {
    setIdentifier(id);
    setPassword(pwd);
    setErrorMessage(null);
    toast.info(`Đã điền tài khoản ${label}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#202124]">
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-[396px] rounded-[8px] border border-[#DADCE0] bg-white">
          <div className="p-6">
            <div className="flex items-center gap-2.5 mb-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#E8F0FE] text-[#1A73E8]">
                <BookOpenCheck className="h-4.5 w-4.5" strokeWidth={1.9} />
              </span>
              <span className="text-[16px] font-semibold text-[#202124]">
                ExamOcr
              </span>
            </div>

            <h1 className="text-[20px] font-semibold text-[#202124] mb-5">
              Đăng nhập
            </h1>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                name="identifier"
                label="Tài khoản hoặc email"
                autoComplete="username"
                placeholder="teacher"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />

              <Input
                name="password"
                label="Mật khẩu"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                }
              />

              {errorMessage && (
                <div className="rounded-[6px] border border-[#FCE8E6] bg-[#FCE8E6] px-3 py-2 text-[13px] text-[#C5221F]">
                  {errorMessage}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                className="w-full"
              >
                Đăng nhập
              </Button>
            </form>

            <div className="mt-4 flex items-center justify-between text-[13px]">
              <span className="text-[#5F6368]">Chưa có tài khoản?</span>
              <Link
                to="/register"
                className="font-medium text-[#1A73E8] hover:text-[#1557B0]"
              >
                Đăng ký
              </Link>
            </div>
          </div>

          <div className="border-t border-[#DADCE0] bg-[#F8F9FA] px-6 py-3 rounded-b-[8px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] text-[#5F6368]">Tài khoản thử</span>
              <div className="flex items-center gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.identifier}
                    type="button"
                    onClick={() =>
                      applyDemoAccount(acc.identifier, acc.password, acc.label)
                    }
                    className="rounded-[4px] border border-[#DADCE0] bg-white px-2 py-1 text-[12px] font-medium text-[#202124] hover:border-[#AECBFA] hover:bg-[#E8F0FE] hover:text-[#1A73E8] transition-colors cursor-pointer"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
