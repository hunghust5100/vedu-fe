import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { authApi } from '@/api/auth.api';
import { filesApi } from '@/api/files.api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatInitials, formatRoleLabel, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const uploaded = await filesApi.uploadFile(file, 'USER_AVATAR', 'PUBLIC');
      const presigned = await filesApi.getPresignedDownload(uploaded.id, true);
      if (presigned.downloadUrl.length <= 500) {
        setAvatarUrl(presigned.downloadUrl);
        toast.success('Đã tải ảnh đại diện');
      } else {
        toast.warning('URL ảnh vượt giới hạn 500 ký tự');
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await authApi.updateMe({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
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
            <div className="flex items-center gap-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="h-14 w-14 rounded-full border border-[#DADCE0] object-cover"
                />
              ) : (
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F0FE] text-[18px] font-semibold text-[#1A73E8]">
                  {formatInitials(fullName || user?.fullName)}
                </span>
              )}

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
                  onClick={() => fileInputRef.current?.click()}
                  icon={<Upload className="h-3.5 w-3.5" strokeWidth={1.75} />}
                >
                  Tải ảnh
                </Button>
                <Badge tone="blue">{formatRoleLabel(user?.role)}</Badge>
                <Badge tone="success">{formatStatusLabel(user?.status)}</Badge>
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
              <Button type="submit" variant="primary" loading={savingProfile}>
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
