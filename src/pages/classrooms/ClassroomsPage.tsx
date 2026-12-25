import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, KeyRound, Plus, Users } from 'lucide-react';
import { classroomsApi } from '@/api/classrooms.api';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ClassroomMemberRole, ClassroomStatus } from '@/types/classroom';

function classroomTone(status: ClassroomStatus): BadgeTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'ARCHIVED':
      return 'neutral';
    case 'DELETED':
      return 'danger';
  }
}

function memberRoleLabel(role: ClassroomMemberRole | null): string {
  switch (role) {
    case 'OWNER':
      return 'Chủ nhiệm';
    case 'CO_TEACHER':
      return 'Đồng GV';
    case 'STUDENT':
      return 'Học sinh';
    default:
      return '';
  }
}

export function ClassroomsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canCreate = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const [keyword, setKeyword] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [schoolYear, setSchoolYear] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClassroomStatus | ''>('');
  const [page, setPage] = useState(0);

  // Join modal
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    code: '',
    subject: '',
    grade: '',
    schoolYear: '',
    description: '',
    maxStudents: '',
    joinCodeEnabled: true,
    approvalRequired: true,
  });

  const classroomsQuery = useQuery({
    queryKey: [
      'classrooms',
      keyword,
      subject,
      grade,
      schoolYear,
      statusFilter,
      page,
    ],
    queryFn: () =>
      classroomsApi.searchClassrooms({
        keyword: keyword.trim() || undefined,
        subject: subject.trim() || undefined,
        grade: grade.trim() || undefined,
        schoolYear: schoolYear.trim() || undefined,
        status: statusFilter,
        page,
        size: 12,
        sortBy: 'numericId',
        sortDir: 'DESC',
      }),
  });

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim();
    if (!clean) {
      toast.warning('Vui lòng nhập mã tham gia lớp');
      return;
    }
    setJoining(true);
    try {
      const member = await classroomsApi.joinClassroom(clean);
      setJoinOpen(false);
      setJoinCode('');
      await queryClient.invalidateQueries({ queryKey: ['classrooms'] });
      if (member.status === 'ACTIVE') {
        toast.success('Đã tham gia lớp học thành công');
        navigate(`/classrooms/${member.classroomId}`);
      } else {
        toast.info('Đã gửi yêu cầu tham gia, vui lòng chờ giáo viên duyệt');
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setJoining(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim()) {
      toast.warning('Vui lòng nhập tên lớp học');
      return;
    }
    setCreating(true);
    try {
      const created = await classroomsApi.createClassroom({
        name: createForm.name.trim(),
        code: createForm.code.trim() || null,
        subject: createForm.subject.trim() || null,
        grade: createForm.grade.trim() || null,
        schoolYear: createForm.schoolYear.trim() || null,
        description: createForm.description.trim() || null,
        maxStudents: createForm.maxStudents
          ? Number(createForm.maxStudents)
          : null,
        joinCodeEnabled: createForm.joinCodeEnabled,
        approvalRequired: createForm.approvalRequired,
      });
      setCreateOpen(false);
      setCreateForm({
        name: '',
        code: '',
        subject: '',
        grade: '',
        schoolYear: '',
        description: '',
        maxStudents: '',
        joinCodeEnabled: true,
        approvalRequired: true,
      });
      toast.success(`Đã tạo lớp học ID ${created.numericId}`);
      await queryClient.invalidateQueries({ queryKey: ['classrooms'] });
      navigate(`/classrooms/${created.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Lớp học</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            icon={<KeyRound className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setJoinOpen(true)}
          >
            Tham gia lớp bằng mã
          </Button>
          {canCreate && (
            <Button
              variant="primary"
              icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setCreateOpen(true)}
            >
              Tạo lớp học
            </Button>
          )}
        </div>
      </div>

      <SearchFilterBar
        value={keyword}
        onChange={(val) => {
          setKeyword(val);
          setPage(0);
        }}
        placeholder="Tìm theo tên, mã lớp hoặc ID..."
        filterCount={[
          subject.trim(),
          grade.trim(),
          schoolYear.trim(),
          statusFilter,
        ].filter(Boolean).length}
        onResetFilters={() => {
          setSubject('');
          setGrade('');
          setSchoolYear('');
          setStatusFilter('');
          setPage(0);
        }}
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              placeholder="Môn học"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setPage(0);
              }}
            />
            <Input
              placeholder="Khối / Lớp"
              value={grade}
              onChange={(e) => {
                setGrade(e.target.value);
                setPage(0);
              }}
            />
            <Input
              placeholder="Năm học (VD: 2026-2027)"
              value={schoolYear}
              onChange={(e) => {
                setSchoolYear(e.target.value);
                setPage(0);
              }}
            />
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ClassroomStatus | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
          </div>
        }
      />

      {classroomsQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : classroomsQuery.isError ? (
        <Card className="p-4">
          <QueryErrorState
            error={classroomsQuery.error}
            onRetry={() => void classroomsQuery.refetch()}
          />
        </Card>
      ) : !classroomsQuery.data || classroomsQuery.data.items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            title="Chưa có lớp học nào"
            icon={<GraduationCap className="h-7 w-7" strokeWidth={1.5} />}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {classroomsQuery.data.items.map((c) => {
              const showPending =
                c.pendingCount > 0 &&
                (user?.role === 'ADMIN' ||
                  c.myRole === 'OWNER' ||
                  c.myRole === 'CO_TEACHER');
              return (
                <Card
                  key={c.id}
                  className="p-4 flex flex-col justify-between gap-3 cursor-pointer hover:border-[#1A73E8] transition-colors"
                  onClick={() => navigate(`/classrooms/${c.id}`)}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral" className="font-mono">
                          ID {c.numericId}
                        </Badge>
                        {c.myRole && (
                          <Badge tone={c.myRole === 'STUDENT' ? 'neutral' : 'blue'}>
                            {memberRoleLabel(c.myRole)}
                          </Badge>
                        )}
                      </div>
                      <Badge tone={classroomTone(c.status)}>
                        {formatStatusLabel(c.status)}
                      </Badge>
                    </div>

                    <div>
                      <h2 className="text-[15px] font-semibold text-[#202124] line-clamp-2">
                        {c.name}
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[#5F6368]">
                        {[c.subject, c.grade && `Khối ${c.grade}`, c.schoolYear]
                          .filter(Boolean)
                          .join(' · ') || 'Chưa phân môn/khối'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#DADCE0] pt-2.5 text-[12px] text-[#5F6368]">
                    <div className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>
                        {c.studentCount} HS · {c.teacherCount} GV
                      </span>
                    </div>
                    {showPending && (
                      <Badge tone="warning">{c.pendingCount} chờ duyệt</Badge>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="overflow-hidden">
            <Pagination
              page={classroomsQuery.data.page}
              totalPages={classroomsQuery.data.totalPages}
              totalElements={classroomsQuery.data.totalElements}
              onPageChange={setPage}
            />
          </Card>
        </div>
      )}

      {/* Join modal */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Tham gia lớp học bằng mã"
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <Input
            label="Mã tham gia lớp (Join Code)"
            required
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="VD: VEDU8K3M"
            maxLength={16}
          />
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setJoinOpen(false)}
              disabled={joining}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={joining}>
              Gửi yêu cầu
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo lớp học mới"
        className="max-w-[600px]"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input
            label="Tên lớp học"
            required
            value={createForm.name}
            onChange={(e) =>
              setCreateForm({ ...createForm, name: e.target.value })
            }
            placeholder="VD: Toán 12A1 - Luyện thi THPT"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Mã lớp nội bộ"
              value={createForm.code}
              onChange={(e) =>
                setCreateForm({ ...createForm, code: e.target.value })
              }
              placeholder="12A1-TOAN"
            />
            <Input
              label="Sĩ số tối đa"
              type="number"
              min="1"
              max="5000"
              value={createForm.maxStudents}
              onChange={(e) =>
                setCreateForm({ ...createForm, maxStudents: e.target.value })
              }
              placeholder="Không giới hạn"
            />
            <Input
              label="Môn học"
              value={createForm.subject}
              onChange={(e) =>
                setCreateForm({ ...createForm, subject: e.target.value })
              }
              placeholder="Toán"
            />
            <Input
              label="Khối / Lớp"
              value={createForm.grade}
              onChange={(e) =>
                setCreateForm({ ...createForm, grade: e.target.value })
              }
              placeholder="12"
            />
            <Input
              label="Năm học"
              value={createForm.schoolYear}
              onChange={(e) =>
                setCreateForm({ ...createForm, schoolYear: e.target.value })
              }
              placeholder="2026-2027"
            />
          </div>
          <Textarea
            label="Mô tả lớp học"
            rows={2}
            value={createForm.description}
            onChange={(e) =>
              setCreateForm({ ...createForm, description: e.target.value })
            }
          />
          <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#202124]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={createForm.joinCodeEnabled}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    joinCodeEnabled: e.target.checked,
                  })
                }
              />
              Cho phép tham gia bằng mã
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={createForm.approvalRequired}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    approvalRequired: e.target.checked,
                  })
                }
              />
              Cần giáo viên duyệt
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Tạo lớp
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
