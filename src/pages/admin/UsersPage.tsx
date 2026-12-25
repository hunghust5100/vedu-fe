import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Pencil, Plus, Trash2, Unlock } from 'lucide-react';
import { usersApi } from '@/api/users.api';
import { ActionBar } from '@/components/ui/ActionBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import {
  formatDateTime,
  formatInitials,
  formatRoleLabel,
  formatStatusLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { UserResponse, UserRole, UserStatus } from '@/types/auth';

export function UsersPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const setCurrentUser = useAuthStore((s) => s.setUser);

  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [page, setPage] = useState(0);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: '',
    email: '',
    password: '',
    fullName: '',
    phoneNumber: '',
    role: 'STUDENT' as UserRole,
  });
  const [creating, setCreating] = useState(false);

  // Edit modal
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phoneNumber: '',
    dateOfBirth: '',
    role: 'STUDENT' as UserRole,
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<UserResponse | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resettingPwd, setResettingPwd] = useState(false);

  // Delete dialog
  const [deletingUser, setDeletingUser] = useState<UserResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const usersQuery = useQuery({
    queryKey: ['users', keyword, roleFilter, statusFilter, page],
    queryFn: () =>
      usersApi.searchUsers({
        keyword: keyword.trim() || undefined,
        role: roleFilter,
        status: statusFilter,
        page,
        size: 15,
        sortBy: 'createdAt',
        sortDir: 'DESC',
      }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['users'] });

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await usersApi.createUser({
        username: createForm.username.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        fullName: createForm.fullName.trim(),
        phoneNumber: createForm.phoneNumber.trim() || undefined,
        role: createForm.role,
      });
      setCreateOpen(false);
      setCreateForm({
        username: '',
        email: '',
        password: '',
        fullName: '',
        phoneNumber: '',
        role: 'STUDENT',
      });
      toast.success('Đã tạo người dùng');
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (user: UserResponse) => {
    setEditingUser(user);
    setEditForm({
      fullName: user.fullName,
      phoneNumber: user.phoneNumber || '',
      dateOfBirth: user.dateOfBirth || '',
      role: user.role,
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingEdit(true);
    try {
      const updated = await usersApi.updateUser(editingUser.id, {
        fullName: editForm.fullName.trim(),
        phoneNumber: editForm.phoneNumber.trim() || undefined,
        avatarUrl: editingUser.avatarUrl || undefined,
        dateOfBirth: editForm.dateOfBirth || undefined,
        role: editingUser.id === currentUser?.id ? editingUser.role : editForm.role,
      });
      if (editingUser.id === currentUser?.id) {
        setCurrentUser(updated);
      }
      setEditingUser(null);
      toast.success('Đã cập nhật người dùng');
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (user: UserResponse, nextStatus: UserStatus) => {
    try {
      await usersApi.updateStatus(user.id, { status: nextStatus });
      toast.success(`Đã chuyển trạng thái ${user.username}`);
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleUnlock = async (user: UserResponse) => {
    try {
      await usersApi.unlockUser(user.id);
      toast.success(`Đã mở khóa ${user.username}`);
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleResetPwdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResettingPwd(true);
    try {
      await usersApi.resetPassword(resetTarget.id, { newPassword });
      setResetTarget(null);
      setNewPassword('');
      toast.success('Đã đặt lại mật khẩu');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setResettingPwd(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingUser) return;
    setDeletingBusy(true);
    try {
      await usersApi.deleteUser(deletingUser.id);
      setDeletingUser(null);
      if (page > 0 && usersQuery.data && usersQuery.data.items.length === 1) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa người dùng');
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Người dùng</h1>
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => setCreateOpen(true)}
        >
          Tạo người dùng
        </Button>
      </div>

      <SearchFilterBar
        value={keyword}
        onChange={(val) => {
          setKeyword(val);
          setPage(0);
        }}
        placeholder="Tìm theo tên, username hoặc email..."
        filterCount={[roleFilter, statusFilter].filter(Boolean).length}
        onResetFilters={() => {
          setRoleFilter('');
          setStatusFilter('');
          setPage(0);
        }}
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as UserRole | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả vai trò</option>
              <option value="ADMIN">Quản trị viên</option>
              <option value="TEACHER">Giáo viên</option>
              <option value="STUDENT">Học sinh</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as UserStatus | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Tạm ngưng</option>
              <option value="LOCKED">Đã khóa</option>
              <option value="PENDING_VERIFICATION">Chờ xác minh</option>
              <option value="DELETED">Đã xóa</option>
            </Select>
          </div>
        }
      />

      <Card className="overflow-hidden">
        {usersQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : usersQuery.isError ? (
          <QueryErrorState
            error={usersQuery.error}
            onRetry={() => void usersQuery.refetch()}
          />
        ) : !usersQuery.data || usersQuery.data.items.length === 0 ? (
          <>
            <EmptyState title="Không tìm thấy người dùng" />
            {usersQuery.data && page > 0 && usersQuery.data.totalElements > 0 && (
              <Pagination
                page={usersQuery.data.page}
                totalPages={usersQuery.data.totalPages}
                totalElements={usersQuery.data.totalElements}
                onPageChange={setPage}
              />
            )}
          </>
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Tài khoản</TableHeaderCell>
                  <TableHeaderCell>Email</TableHeaderCell>
                  <TableHeaderCell>Vai trò</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Đăng nhập cuối</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {usersQuery.data.items.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[12px] font-semibold text-[#1A73E8]">
                          {formatInitials(u.fullName)}
                        </span>
                        <div>
                          <div className="font-medium text-[#202124]">
                            {u.fullName}
                          </div>
                          <div className="font-mono text-[12px] text-[#5F6368]">
                            @{u.username}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[#5F6368]">{u.email}</TableCell>
                    <TableCell>
                      <Badge tone={u.role === 'ADMIN' ? 'blue' : 'neutral'}>
                        {formatRoleLabel(u.role)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {u.status === 'DELETED' ? (
                        <Badge tone="danger">{formatStatusLabel('DELETED')}</Badge>
                      ) : (
                        <Select
                          containerClassName="w-36"
                          value={u.status}
                          disabled={u.id === currentUser?.id}
                          onChange={(e) =>
                            handleStatusChange(u, e.target.value as UserStatus)
                          }
                          className="h-7 text-[12px]"
                        >
                          <option value="ACTIVE">{formatStatusLabel('ACTIVE')}</option>
                          <option value="INACTIVE">{formatStatusLabel('INACTIVE')}</option>
                          <option value="LOCKED">{formatStatusLabel('LOCKED')}</option>
                          <option value="PENDING_VERIFICATION">
                            {formatStatusLabel('PENDING_VERIFICATION')}
                          </option>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell className="text-[#5F6368] text-[12px] whitespace-nowrap">
                      {formatDateTime(u.lastLoginAt)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {u.status === 'DELETED' ? (
                        <span className="text-[12px] text-[#5F6368]">—</span>
                      ) : (
                        <ActionBar
                          actions={[
                            {
                              id: 'edit',
                              label: 'Chỉnh sửa',
                              icon: <Pencil className="h-4 w-4" strokeWidth={1.75} />,
                              onClick: () => openEdit(u),
                            },
                            {
                              id: 'reset-pwd',
                              label: 'Đặt lại mật khẩu',
                              icon: <KeyRound className="h-4 w-4" strokeWidth={1.75} />,
                              onClick: () => {
                                setResetTarget(u);
                                setNewPassword('');
                              },
                            },
                            {
                              id: 'unlock',
                              label: 'Mở khóa tài khoản',
                              icon: <Unlock className="h-4 w-4" strokeWidth={1.75} />,
                              onClick: () => void handleUnlock(u),
                              hidden: u.status !== 'LOCKED',
                            },
                            {
                              id: 'delete',
                              label:
                                u.id === currentUser?.id
                                  ? 'Không thể tự xóa tài khoản'
                                  : 'Xóa tài khoản',
                              icon: <Trash2 className="h-4 w-4" strokeWidth={1.75} />,
                              onClick: () => setDeletingUser(u),
                              tone: 'danger',
                              disabled: u.id === currentUser?.id,
                            },
                          ]}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={usersQuery.data.page}
              totalPages={usersQuery.data.totalPages}
              totalElements={usersQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo người dùng mới"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3.5">
          <Input
            label="Họ và tên"
            required
            value={createForm.fullName}
            onChange={(e) =>
              setCreateForm({ ...createForm, fullName: e.target.value })
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Tên đăng nhập"
              required
              value={createForm.username}
              onChange={(e) =>
                setCreateForm({ ...createForm, username: e.target.value })
              }
            />
            <Select
              label="Vai trò"
              value={createForm.role}
              onChange={(e) =>
                setCreateForm({
                  ...createForm,
                  role: e.target.value as UserRole,
                })
              }
            >
              <option value="STUDENT">Học sinh</option>
              <option value="TEACHER">Giáo viên</option>
              <option value="ADMIN">Quản trị viên</option>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Email"
              type="email"
              required
              value={createForm.email}
              onChange={(e) =>
                setCreateForm({ ...createForm, email: e.target.value })
              }
            />
            <Input
              label="Số điện thoại"
              value={createForm.phoneNumber}
              onChange={(e) =>
                setCreateForm({ ...createForm, phoneNumber: e.target.value })
              }
            />
          </div>
          <Input
            label="Mật khẩu"
            type="password"
            required
            minLength={8}
            value={createForm.password}
            onChange={(e) =>
              setCreateForm({ ...createForm, password: e.target.value })
            }
          />
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Tạo tài khoản
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Cập nhật ${editingUser?.username ?? ''}`}
      >
        <form onSubmit={handleEditSubmit} className="space-y-3.5">
          <Input
            label="Họ và tên"
            required
            value={editForm.fullName}
            onChange={(e) =>
              setEditForm({ ...editForm, fullName: e.target.value })
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Số điện thoại"
              value={editForm.phoneNumber}
              onChange={(e) =>
                setEditForm({ ...editForm, phoneNumber: e.target.value })
              }
            />
            <Input
              label="Ngày sinh"
              type="date"
              value={editForm.dateOfBirth}
              onChange={(e) =>
                setEditForm({ ...editForm, dateOfBirth: e.target.value })
              }
            />
          </div>
          <Select
            label="Vai trò"
            value={editForm.role}
            disabled={editingUser?.id === currentUser?.id}
            onChange={(e) =>
              setEditForm({ ...editForm, role: e.target.value as UserRole })
            }
          >
            <option value="STUDENT">Học sinh</option>
            <option value="TEACHER">Giáo viên</option>
            <option value="ADMIN">Quản trị viên</option>
          </Select>
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setEditingUser(null)}
              disabled={savingEdit}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingEdit}>
              Lưu
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Đặt lại mật khẩu (${resetTarget?.username ?? ''})`}
      >
        <form onSubmit={handleResetPwdSubmit} className="space-y-3.5">
          <Input
            label="Mật khẩu mới"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
          />
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setResetTarget(null)}
              disabled={resettingPwd}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={resettingPwd}>
              Cập nhật
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa người dùng"
        message={`Xóa vĩnh viễn tài khoản "${deletingUser?.username}"?`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
