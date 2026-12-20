import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BookOpenCheck } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { Footer } from '@/components/layout/Footer';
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
      setFieldErrors({ password: 'Mật khẩu tối thiểu 8 ký tự' });
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: 'Mật khẩu xác nhận không khớp' });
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
      toast.success('Đã tạo tài khoản', {
        detail: auth.user.fullName,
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
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#202124]">
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-[440px] rounded-[8px] border border-[#DADCE0] bg-white p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#E8F0FE] text-[#1A73E8]">
              <BookOpenCheck className="h-4.5 w-4.5" strokeWidth={1.9} />
            </span>
            <span className="text-[16px] font-semibold text-[#202124]">
              ExamOcr
            </span>
          </div>

          <h1 className="text-[20px] font-semibold text-[#202124] mb-5">
            Đăng ký
          </h1>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Input
              name="fullName"
              label="Họ và tên"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={fieldErrors.fullName}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                name="username"
                label="Tên đăng nhập"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                error={fieldErrors.username}
              />
              <Input
                name="phoneNumber"
                label="Số điện thoại"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                error={fieldErrors.phoneNumber}
              />
            </div>

            <Input
              name="email"
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                name="password"
                label="Mật khẩu"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
              />
              <Input
                name="confirmPassword"
                label="Xác nhận mật khẩu"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={fieldErrors.confirmPassword}
              />
            </div>

            {formError && Object.keys(fieldErrors).length === 0 && (
              <div className="rounded-[6px] border border-[#FCE8E6] bg-[#FCE8E6] px-3 py-2 text-[13px] text-[#C5221F]">
                {formError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="w-full"
            >
              Tạo tài khoản
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between text-[13px]">
            <span className="text-[#5F6368]">Đã có tài khoản?</span>
            <Link
              to="/login"
              className="font-medium text-[#1A73E8] hover:text-[#1557B0]"
            >
              Đăng nhập
            </Link>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
