import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { VeduLogo } from '@/components/brand/VeduLogo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';

export function RegisterPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setSession = useAuthStore((s) => s.setSession);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (password.length < 8) {
      setFieldErrors({ password: 'Mật khẩu tối thiểu 8 ký tự.' });
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: 'Mật khẩu xác nhận không khớp.' });
      return;
    }

    setLoading(true);
    try {
      const auth = await authApi.register({
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        password,
      });
      setSession(auth);
      toast.success('Tạo tài khoản thành công', {
        detail: `Chào mừng ${auth.user.fullName} đến với vEdu`,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const apiErr = toAppApiError(err);
      setFieldErrors(apiErr.fieldErrors);
      setFormError(apiErr.message);
      toast.error(apiErr.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
      <div className="flex flex-1">
        {/* Left Visual Brand Panel */}
        <aside className="hidden md:flex md:w-[45%] lg:w-[48%] relative overflow-hidden bg-gradient-to-br from-[#1648B8] via-[#1D5CE5] to-[#0891B2] p-8 lg:p-12 xl:p-14 flex-col justify-between text-white">
          <div className="relative z-10">
            <Link to="/" className="inline-flex no-underline">
              <VeduLogo variant="horizontal" size="md" inverted />
            </Link>
          </div>

          <div className="relative z-10 flex flex-col items-center my-auto py-6">
            <div className="w-full max-w-[376px] rounded-[20px] bg-white/10 p-2 ring-1 ring-white/25 shadow-[0_24px_54px_rgba(15,23,42,0.26)] backdrop-blur-xs">
              <img
                src="/images/auth-showcase.jpg"
                alt="vEdu"
                className="block w-full h-auto rounded-[14px] object-cover"
              />
            </div>
          </div>

          <p className="relative z-10 text-center text-[13px] font-medium tracking-[0.06em] uppercase text-white/90">
            Lớp học • Thi &amp; Luyện đề trực tuyến
          </p>
        </aside>

        {/* Right Form Panel */}
        <main
          className="relative flex-1 flex flex-col justify-between p-5 sm:p-8 overflow-hidden bg-[#E8F1FD]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 88% 12%, rgba(6, 182, 212, 0.22) 0%, transparent 45%), radial-gradient(circle at 12% 88%, rgba(245, 158, 11, 0.13) 0%, transparent 40%), radial-gradient(circle at 50% 50%, rgba(29, 92, 229, 0.16) 0%, transparent 65%)',
          }}
        >
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 opacity-65"
            viewBox="0 0 320 320"
            fill="none"
          >
            <circle cx="200" cy="120" r="140" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="200" cy="120" r="92" stroke="#FFFFFF" strokeWidth="1.5" />
          </svg>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 opacity-55"
            viewBox="0 0 320 320"
            fill="none"
          >
            <circle cx="120" cy="200" r="130" stroke="#FFFFFF" strokeWidth="2" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/60 px-3 py-1.5 text-[13px] font-medium text-[#334155] hover:bg-white hover:text-[#1D5CE5] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              Trang chủ
            </Link>
            <div className="md:hidden">
              <Link to="/" className="inline-flex no-underline">
                <VeduLogo variant="horizontal" size="sm" />
              </Link>
            </div>
          </div>

          <div className="relative z-10 flex flex-1 items-center justify-center py-6">
            <div className="w-full max-w-[436px] rounded-2xl border border-white/90 bg-white p-6 sm:p-8 shadow-[0_20px_50px_rgba(29,92,229,0.12)]">
              {/* Segmented Tab Switcher */}
                <div className="mb-6 grid grid-cols-2 rounded-[10px] bg-[#F1F5F9] p-1">
                  <Link
                    to="/login"
                    className="flex h-9 items-center justify-center rounded-[7px] text-[13px] font-medium text-[#64748B] hover:text-[#0F172A] transition-colors"
                  >
                    Đăng nhập
                  </Link>
                  <span className="flex h-9 items-center justify-center rounded-[7px] bg-white text-[13px] font-semibold text-[#1D5CE5] shadow-xs">
                    Đăng ký
                  </span>
                </div>

                <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#0F172A] mb-5">
                  Tạo tài khoản mới
                </h1>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <Input
                    name="fullName"
                    label="Họ và tên"
                    required
                    placeholder="Ví dụ: Nguyễn Minh Anh"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    error={fieldErrors.fullName}
                    className="h-10 rounded-[8px] bg-[#F8FAFC] focus:bg-white"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      name="username"
                      label="Tên đăng nhập"
                      required
                      placeholder="minhanh2026"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      error={fieldErrors.username}
                      className="h-10 rounded-[8px] bg-[#F8FAFC] focus:bg-white"
                    />
                    <Input
                      name="phoneNumber"
                      label="Số điện thoại"
                      placeholder="Không bắt buộc"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      error={fieldErrors.phoneNumber}
                      className="h-10 rounded-[8px] bg-[#F8FAFC] focus:bg-white"
                    />
                  </div>

                  <Input
                    name="email"
                    label="Email"
                    type="email"
                    required
                    placeholder="ban@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={fieldErrors.email}
                    className="h-10 rounded-[8px] bg-[#F8FAFC] focus:bg-white"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      name="password"
                      label="Mật khẩu"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Tối thiểu 8 ký tự"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      error={fieldErrors.password}
                      className="h-10 rounded-[8px] bg-[#F8FAFC] focus:bg-white"
                      rightElement={
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#64748B] hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={1.75} />
                          )}
                        </button>
                      }
                    />
                    <Input
                      name="confirmPassword"
                      label="Xác nhận mật khẩu"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Nhập lại mật khẩu"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      error={fieldErrors.confirmPassword}
                      className="h-10 rounded-[8px] bg-[#F8FAFC] focus:bg-white"
                    />
                  </div>

                  {formError && Object.keys(fieldErrors).length === 0 && (
                    <div className="rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] text-[#B91C1C]">
                      {formError}
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={loading}
                    className="w-full h-11 rounded-[8px] text-[14px] font-semibold mt-2 shadow-[0_6px_16px_rgba(29,92,229,0.2)]"
                  >
                    Tạo tài khoản
                  </Button>
                </form>
            </div>
          </div>

          <div className="relative z-10 h-2" />
        </main>
      </div>
    </div>
  );
}
