import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Trash2, Upload } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { formatRoleLabel, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';

const ALLOWED_AVATAR_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deletingAvatar, setDeletingAvatar] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setPhoneNumber(user.phoneNumber || '');
    setDateOfBirth(user.dateOfBirth || '');
  }, [user?.id, user?.fullName, user?.phoneNumber, user?.dateOfBirth]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      toast.warning('Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP');
      return;
    }
    if (file.size <= 0 || file.size > MAX_AVATAR_SIZE_BYTES) {
      toast.warning('Dung lượng ảnh tối đa 5 MB');
      return;
    }

    setUploadingAvatar(true);
    try {
      const updated = await authApi.uploadMyAvatar(file);
      setUser(updated);
      toast.success('Đã cập nhật ảnh đại diện');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarDelete = async () => {
    if (!user?.avatarUrl) return;
    setDeletingAvatar(true);
    try {
      const updated = await authApi.deleteMyAvatar();
      setUser(updated);
      toast.success('Đã xóa ảnh đại diện');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingAvatar(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingAvatar || deletingAvatar) return;
    setSavingProfile(true);
    try {
      const latestAvatarUrl = useAuthStore.getState().user?.avatarUrl;
      const updated = await authApi.updateMe({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        avatarUrl: latestAvatarUrl || undefined,
      });
      setUser(updated);
      toast.success('Đã lưu hồ sơ');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.warning('Mật khẩu mới tối thiểu 8 ký tự');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.warning('Mật khẩu xác nhận không khớp');
      return;
    }

    setSavingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      clearSession();
      queryClient.clear();
      toast.success('Đã đổi mật khẩu');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-[20px] font-semibold text-[#202124]">Hồ sơ cá nhân</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Card>
          <CardHeader title="Thông tin chung" />
          <form onSubmit={handleProfileSave} className="p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative group">
                <UserAvatar
                  src={user?.avatarUrl}
                  name={fullName || user?.fullName}
                  size="xl"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar || deletingAvatar || savingProfile}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Đổi ảnh đại diện"
                  className="absolute inset-0 flex items-center justify-center rounded-full bg-[#0F172A]/45 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer disabled:cursor-not-allowed"
                >
                  <Camera className="h-5 w-5" strokeWidth={1.85} />
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={uploadingAvatar}
                    disabled={deletingAvatar || savingProfile}
                    onClick={() => fileInputRef.current?.click()}
                    icon={<Upload className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  >
                    Tải ảnh
                  </Button>
                  {user?.avatarUrl && (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={deletingAvatar}
                      disabled={uploadingAvatar || savingProfile}
                      onClick={handleAvatarDelete}
                      className="text-[#C5221F] hover:bg-[#FCE8E6] hover:text-[#C5221F]"
                      icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    >
                      Xóa ảnh
                    </Button>
                  )}
                  <Badge tone="blue">{formatRoleLabel(user?.role)}</Badge>
                  <Badge tone="success">{formatStatusLabel(user?.status)}</Badge>
                </div>
                <p className="text-[12px] text-[#5F6368]">
                  PNG, JPG hoặc WEBP · Tối đa 5 MB
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Tên đăng nhập"
                value={user?.username || ''}
                disabled
              />
              <Input label="Email" value={user?.email || ''} disabled />
            </div>

            <Input
              label="Họ và tên"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Số điện thoại"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
              <Input
                label="Ngày sinh"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                variant="primary"
                loading={savingProfile}
                disabled={uploadingAvatar || deletingAvatar}
              >
                Lưu thay đổi
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="Đổi mật khẩu" />
          <form onSubmit={handlePasswordChange} className="p-4 space-y-4">
            <Input
              label="Mật khẩu hiện tại"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label="Mật khẩu mới"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Xác nhận mật khẩu"
              type="password"
              required
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
            />

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="primary" loading={savingPassword}>
                Cập nhật
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
