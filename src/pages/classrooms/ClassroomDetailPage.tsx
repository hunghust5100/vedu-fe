import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { classroomsApi } from '@/api/classrooms.api';
import { coursesApi } from '@/api/courses.api';
import { examSessionsApi } from '@/api/examSessions.api';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import { Textarea } from '@/components/ui/Textarea';
import { formatDateTime, formatInitials, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type {
  ClassroomMemberResponse,
  ClassroomMemberRole,
  ClassroomMemberStatus,
  ClassroomStatus,
} from '@/types/classroom';
import type { CourseStatus, CourseSummaryResponse } from '@/types/course';

function memberRoleLabel(role: ClassroomMemberRole | null): string {
  switch (role) {
    case 'OWNER':
      return 'Chủ nhiệm';
    case 'CO_TEACHER':
      return 'Đồng GV';
    case 'STUDENT':
      return 'Học sinh';
    default:
      return '—';
  }
}

function memberStatusTone(status: ClassroomMemberStatus): BadgeTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'REJECTED':
    case 'REMOVED':
      return 'danger';
  }
}

function courseTone(status: CourseStatus): BadgeTone {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'DRAFT':
      return 'blue';
    case 'ARCHIVED':
      return 'neutral';
    case 'DELETED':
      return 'danger';
  }
}

export function ClassroomDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [tab, setTab] = useState<'courses' | 'members' | 'sessions' | 'gradebook'>('courses');

  // Edit classroom modal
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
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

  // Delete / Leave classroom
  const [deleteClassOpen, setDeleteClassOpen] = useState(false);
  const [leaveClassOpen, setLeaveClassOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Course modals
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [courseForm, setCourseForm] = useState({ title: '', description: '' });
  const [savingCourse, setSavingCourse] = useState(false);
  const [cloneSource, setCloneSource] = useState<CourseSummaryResponse | null>(
    null,
  );
  const [cloneTargetClassId, setCloneTargetClassId] = useState('');
  const [cloneTitle, setCloneTitle] = useState('');
  const [cloneCopyPublished, setCloneCopyPublished] = useState(false);
  const [cloningCourse, setCloningCourse] = useState(false);
  const [deletingCourse, setDeletingCourse] =
    useState<CourseSummaryResponse | null>(null);

  // Members filters & modals
  const [memberKeyword, setMemberKeyword] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState<
    ClassroomMemberRole | ''
  >('');
  const [memberStatusFilter, setMemberStatusFilter] = useState<
    ClassroomMemberStatus | ''
  >('');
  const [memberPage, setMemberPage] = useState(0);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [memberIdentifier, setMemberIdentifier] = useState('');
  const [memberNewRole, setMemberNewRole] =
    useState<ClassroomMemberRole>('STUDENT');
  const [addingMember, setAddingMember] = useState(false);
  const [removingMember, setRemovingMember] =
    useState<ClassroomMemberResponse | null>(null);
  const [reorderingCourse, setReorderingCourse] = useState(false);

  const classroomQuery = useQuery({
    queryKey: ['classroom', id],
    queryFn: () => classroomsApi.getClassroom(id),
    enabled: Boolean(id),
  });

  const classroom = classroomQuery.data;
  const canManage = Boolean(
    classroom &&
      (user?.role === 'ADMIN' ||
        classroom.myRole === 'OWNER' ||
        classroom.myRole === 'CO_TEACHER'),
  );
  const isOwnerOrAdmin = Boolean(
    classroom &&
      (user?.role === 'ADMIN' ||
        classroom.myRole === 'OWNER' ||
        classroom.ownerId === user?.id),
  );
  const canLeave = Boolean(
    classroom &&
      (classroom.myRole === 'STUDENT' || classroom.myRole === 'CO_TEACHER'),
  );

  useEffect(() => {
    setTab('courses');
    setEditOpen(false);
    setDeleteClassOpen(false);
    setLeaveClassOpen(false);
    setCourseModalOpen(false);
    setCloneSource(null);
    setDeletingCourse(null);
    setMemberKeyword('');
    setMemberRoleFilter('');
    setMemberStatusFilter('');
    setMemberPage(0);
    setAddMemberOpen(false);
    setMemberIdentifier('');
    setMemberNewRole('STUDENT');
    setRemovingMember(null);
  }, [id]);

  useEffect(() => {
    if (classroom && !canManage && tab === 'gradebook') {
      setTab('courses');
    }
  }, [classroom, canManage, tab]);

  const coursesQuery = useQuery({
    queryKey: ['classroom', id, 'courses'],
    queryFn: () => coursesApi.listCoursesByClassroom(id),
    enabled: Boolean(id && classroom),
  });

  const membersQuery = useQuery({
    queryKey: [
      'classroom',
      id,
      'members',
      memberKeyword,
      memberRoleFilter,
      memberStatusFilter,
      memberPage,
    ],
    queryFn: () =>
      classroomsApi.listMembers(id, {
        keyword: memberKeyword.trim() || undefined,
        memberRole: memberRoleFilter,
        status: memberStatusFilter,
        page: memberPage,
        size: 15,
        sortBy: 'createdAt',
        sortDir: 'DESC',
      }),
    enabled: Boolean(id && classroom && tab === 'members'),
  });

  const targetClassesQuery = useQuery({
    queryKey: ['classrooms', 'clone-targets'],
    queryFn: () => classroomsApi.searchClassrooms({ page: 0, size: 50 }),
    enabled: Boolean(cloneSource),
  });

  const sessionsQuery = useQuery({
    queryKey: ['classroom', id, 'exam-sessions'],
    queryFn: () =>
      examSessionsApi.searchSessions({ classroomId: id, page: 0, size: 50 }),
    enabled: Boolean(id && classroom && tab === 'sessions'),
  });

  const gradebookQuery = useQuery({
    queryKey: ['classroom', id, 'gradebook'],
    queryFn: () => analyticsApi.getClassroomGradebook(id),
    enabled: Boolean(id && classroom && canManage && tab === 'gradebook'),
  });

  const refreshClassroom = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['classroom', id] }),
      queryClient.invalidateQueries({ queryKey: ['classrooms'] }),
    ]);
  };

  const openEdit = () => {
    if (!classroom) return;
    setEditForm({
      name: classroom.name,
      code: classroom.code || '',
      subject: classroom.subject || '',
      grade: classroom.grade || '',
      schoolYear: classroom.schoolYear || '',
      description: classroom.description || '',
      maxStudents: classroom.maxStudents ? String(classroom.maxStudents) : '',
      joinCodeEnabled: classroom.joinCodeEnabled,
      approvalRequired: classroom.approvalRequired,
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.name.trim()) return;
    setSavingEdit(true);
    try {
      await classroomsApi.updateClassroom(id, {
        name: editForm.name.trim(),
        code: editForm.code.trim() || null,
        subject: editForm.subject.trim() || null,
        grade: editForm.grade.trim() || null,
        schoolYear: editForm.schoolYear.trim() || null,
        description: editForm.description.trim() || null,
        maxStudents: editForm.maxStudents
          ? Number(editForm.maxStudents)
          : null,
        joinCodeEnabled: editForm.joinCodeEnabled,
        approvalRequired: editForm.approvalRequired,
      });
      setEditOpen(false);
      toast.success('Đã cập nhật lớp học');
      await refreshClassroom();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (next: ClassroomStatus) => {
    try {
      await classroomsApi.updateClassroomStatus(id, next);
      toast.success(`Đã chuyển trạng thái sang ${formatStatusLabel(next)}`);
      await refreshClassroom();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleRotateJoinCode = async () => {
    try {
      const res = await classroomsApi.rotateJoinCode(id);
      toast.success(`Mã tham gia mới: ${res.joinCode}`);
      await refreshClassroom();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleCopyJoinCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // ignore
    }
    toast.info(`Đã sao chép mã ${code}`);
  };

  const handleDeleteClassroom = async () => {
    setBusyAction(true);
    try {
      await classroomsApi.deleteClassroom(id);
      toast.success('Đã xóa lớp học');
      await queryClient.invalidateQueries({ queryKey: ['classrooms'] });
      navigate('/classrooms', { replace: true });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyAction(false);
      setDeleteClassOpen(false);
    }
  };

  const handleLeaveClassroom = async () => {
    setBusyAction(true);
    try {
      await classroomsApi.leaveClassroom(id);
      toast.success('Đã rời khỏi lớp học');
      await queryClient.invalidateQueries({ queryKey: ['classrooms'] });
      navigate('/classrooms', { replace: true });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyAction(false);
      setLeaveClassOpen(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title.trim()) return;
    setSavingCourse(true);
    try {
      const created = await coursesApi.createCourse(id, {
        title: courseForm.title.trim(),
        description: courseForm.description.trim() || null,
      });
      setCourseModalOpen(false);
      setCourseForm({ title: '', description: '' });
      toast.success(`Đã tạo khóa học ID ${created.numericId}`);
      await queryClient.invalidateQueries({ queryKey: ['classroom', id, 'courses'] });
      navigate(`/courses/${created.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleReorderCourse = async (index: number, dir: -1 | 1) => {
    if (reorderingCourse) return;
    const list = coursesQuery.data;
    if (!list) return;
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const orderedIds = list.map((c) => c.id);
    const [moved] = orderedIds.splice(index, 1);
    orderedIds.splice(target, 0, moved);
    setReorderingCourse(true);
    try {
      await coursesApi.reorderCourses(id, orderedIds);
      await queryClient.invalidateQueries({ queryKey: ['classroom', id, 'courses'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setReorderingCourse(false);
    }
  };

  const handleCourseStatus = async (courseId: string, status: CourseStatus) => {
    try {
      await coursesApi.updateCourseStatus(courseId, status);
      toast.success(`Đã chuyển trạng thái khóa học`);
      await queryClient.invalidateQueries({ queryKey: ['classroom', id, 'courses'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleCloneCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneSource || !cloneTargetClassId) return;
    setCloningCourse(true);
    try {
      const cloned = await coursesApi.cloneCourse(cloneSource.id, {
        targetClassroomId: cloneTargetClassId,
        newTitle: cloneTitle.trim() || null,
        copyPublishedStatus: cloneCopyPublished,
      });
      setCloneSource(null);
      toast.success(`Đã nhân bản khóa học ID ${cloned.numericId}`);
      await queryClient.invalidateQueries({
        queryKey: ['classroom', cloneTargetClassId, 'courses'],
      });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCloningCourse(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!deletingCourse) return;
    setBusyAction(true);
    try {
      await coursesApi.deleteCourse(deletingCourse.id);
      setDeletingCourse(null);
      toast.success('Đã xóa khóa học');
      await queryClient.invalidateQueries({ queryKey: ['classroom', id, 'courses'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberIdentifier.trim()) return;
    setAddingMember(true);
    try {
      await classroomsApi.addMember(id, {
        identifier: memberIdentifier.trim(),
        memberRole: memberNewRole,
      });
      setAddMemberOpen(false);
      setMemberIdentifier('');
      toast.success('Đã thêm thành viên vào lớp');
      await refreshClassroom();
      await queryClient.invalidateQueries({ queryKey: ['classroom', id, 'members'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAddingMember(false);
    }
  };

  const handleUpdateMember = async (
    memberId: string,
    payload: { status?: ClassroomMemberStatus; memberRole?: ClassroomMemberRole },
  ) => {
    try {
      await classroomsApi.updateMember(id, memberId, payload);
      toast.success('Đã cập nhật thành viên');
      await refreshClassroom();
      await queryClient.invalidateQueries({ queryKey: ['classroom', id, 'members'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleRemoveMember = async () => {
    if (!removingMember) return;
    setBusyAction(true);
    try {
      await classroomsApi.removeMember(id, removingMember.id);
      setRemovingMember(null);
      toast.success('Đã gỡ thành viên khỏi lớp');
      await refreshClassroom();
      await queryClient.invalidateQueries({ queryKey: ['classroom', id, 'members'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyAction(false);
    }
  };

  if (classroomQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (classroomQuery.isError) {
    return (
      <QueryErrorState
        error={classroomQuery.error}
        onRetry={() => void classroomQuery.refetch()}
      />
    );
  }

  if (!classroom) {
    return <EmptyState title="Không tìm thấy lớp học" />;
  }

  const courses = coursesQuery.data ?? [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate('/classrooms')}
            >
              Lớp học
            </Button>
            <Badge tone="neutral" className="font-mono">
              ID {classroom.numericId}
            </Badge>
            <Badge tone={classroom.status === 'ACTIVE' ? 'success' : 'neutral'}>
              {formatStatusLabel(classroom.status)}
            </Badge>
            {classroom.myRole && (
              <Badge tone={classroom.myRole === 'STUDENT' ? 'neutral' : 'blue'}>
                {memberRoleLabel(classroom.myRole)}
              </Badge>
            )}
          </div>
          <h1 className="text-[22px] font-semibold text-[#202124]">
            {classroom.name}
          </h1>
          <p className="text-[13px] text-[#5F6368]">
            {[
              classroom.code && `Mã: ${classroom.code}`,
              classroom.subject,
              classroom.grade && `Khối ${classroom.grade}`,
              classroom.schoolYear,
              `${classroom.studentCount} học sinh`,
              `${classroom.teacherCount} giáo viên`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {classroom.description && (
            <p className="text-[13px] text-[#202124] max-w-[780px]">
              {classroom.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              {isOwnerOrAdmin && (
                <Select
                  containerClassName="w-36"
                  value={classroom.status}
                  onChange={(e) =>
                    handleStatusChange(e.target.value as ClassroomStatus)
                  }
                  className="h-9 text-[13px]"
                >
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="ARCHIVED">Lưu trữ</option>
                </Select>
              )}
              <Button
                variant="secondary"
                icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />}
                onClick={openEdit}
              >
                Sửa
              </Button>
            </>
          )}
          {canLeave && (
            <Button
              variant="secondary"
              icon={<LogOut className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setLeaveClassOpen(true)}
            >
              Rời lớp
            </Button>
          )}
          {isOwnerOrAdmin && (
            <Button
              variant="secondary"
              className="text-[#C5221F] hover:bg-[#FCE8E6]"
              icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setDeleteClassOpen(true)}
            >
              Xóa
            </Button>
          )}
        </div>
      </div>

      {/* Join code banner for teachers/admins */}
      {canManage && (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#F8F9FA]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[13px] font-medium text-[#5F6368]">
              Mã tham gia lớp:
            </span>
            {classroom.joinCode ? (
              <span className="inline-flex items-center gap-2 rounded-[6px] border border-[#DADCE0] bg-white px-3 py-1 font-mono text-[15px] font-semibold text-[#1A73E8]">
                {classroom.joinCode}
                <button
                  type="button"
                  onClick={() => handleCopyJoinCode(classroom.joinCode!)}
                  className="text-[#5F6368] hover:text-[#1A73E8] cursor-pointer"
                  aria-label="Sao chép mã"
                >
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </span>
            ) : (
              <span className="text-[13px] text-[#5F6368]">Chưa cấp mã</span>
            )}
            <Badge tone={classroom.joinCodeEnabled ? 'success' : 'neutral'}>
              {classroom.joinCodeEnabled ? 'Đang mở' : 'Đang tắt'}
            </Badge>
            <Badge tone={classroom.approvalRequired ? 'warning' : 'neutral'}>
              {classroom.approvalRequired ? 'Cần duyệt' : 'Vào thẳng'}
            </Badge>
          </div>
          <Button
            size="sm"
            variant="secondary"
            icon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />}
            onClick={handleRotateJoinCode}
          >
            Đổi mã mới
          </Button>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#DADCE0]">
        <button
          type="button"
          onClick={() => setTab('courses')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
            tab === 'courses'
              ? 'border-[#1A73E8] text-[#1A73E8]'
              : 'border-transparent text-[#5F6368] hover:text-[#202124]'
          }`}
        >
          <BookOpen className="h-4 w-4" strokeWidth={1.75} />
          Khóa học ({courses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('members')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
            tab === 'members'
              ? 'border-[#1A73E8] text-[#1A73E8]'
              : 'border-transparent text-[#5F6368] hover:text-[#202124]'
          }`}
        >
          <Users className="h-4 w-4" strokeWidth={1.75} />
          Thành viên ({classroom.studentCount + classroom.teacherCount})
          {canManage && classroom.pendingCount > 0 && (
            <Badge tone="warning">{classroom.pendingCount}</Badge>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('sessions')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
            tab === 'sessions'
              ? 'border-[#1A73E8] text-[#1A73E8]'
              : 'border-transparent text-[#5F6368] hover:text-[#202124]'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />
          Kỳ thi
        </button>
        {canManage && (
          <button
            type="button"
            onClick={() => setTab('gradebook')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
              tab === 'gradebook'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
            Sổ điểm lớp
          </button>
        )}
      </div>

      {/* Courses Tab */}
      {tab === 'courses' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <Button
                variant="primary"
                icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => setCourseModalOpen(true)}
              >
                Tạo khóa học
              </Button>
            </div>
          )}

          {coursesQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : coursesQuery.isError ? (
            <Card className="p-4">
              <QueryErrorState
                error={coursesQuery.error}
                onRetry={() => void coursesQuery.refetch()}
              />
            </Card>
          ) : courses.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                title="Chưa có khóa học nào trong lớp"
                icon={<BookOpen className="h-7 w-7" strokeWidth={1.5} />}
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {courses.map((course, idx) => (
                <Card
                  key={course.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:border-[#1A73E8] transition-colors"
                >
                  <div
                    className="min-w-0 flex-1 space-y-1.5 cursor-pointer"
                    onClick={() => navigate(`/courses/${course.id}`)}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="neutral" className="font-mono">
                        ID {course.numericId}
                      </Badge>
                      <Badge tone={courseTone(course.status)}>
                        {formatStatusLabel(course.status)}
                      </Badge>
                      <span className="text-[12px] text-[#5F6368]">
                        {course.chapterCount} chương · {course.lessonCount} bài học
                      </span>
                    </div>
                    <h3 className="text-[15px] font-semibold text-[#202124]">
                      {course.title}
                    </h3>
                    {course.description && (
                      <p className="text-[13px] text-[#5F6368] line-clamp-2">
                        {course.description}
                      </p>
                    )}
                    <div className="flex items-center gap-3 pt-1 max-w-[340px]">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E8EAED]">
                        <div
                          className="h-full bg-[#1A73E8] transition-all"
                          style={{ width: `${course.progressPercent}%` }}
                        />
                      </div>
                      <span className="text-[12px] tabular-nums text-[#5F6368]">
                        {course.completedLessonCount}/{course.lessonCount} (
                        {course.progressPercent}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canManage && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          disabled={idx === 0 || reorderingCourse}
                          onClick={() => handleReorderCourse(idx, -1)}
                          icon={<ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          disabled={idx === courses.length - 1 || reorderingCourse}
                          onClick={() => handleReorderCourse(idx, 1)}
                          icon={<ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Select
                          containerClassName="w-32"
                          value={course.status}
                          onChange={(e) =>
                            handleCourseStatus(
                              course.id,
                              e.target.value as CourseStatus,
                            )
                          }
                          className="h-8 text-[12px]"
                        >
                          <option value="DRAFT">Bản nháp</option>
                          <option value="PUBLISHED">Đã xuất bản</option>
                          <option value="ARCHIVED">Lưu trữ</option>
                        </Select>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          title="Nhân bản sang lớp khác"
                          icon={<Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => {
                            setCloneSource(course);
                            setCloneTargetClassId(id);
                            setCloneTitle(`${course.title} (Bản sao)`);
                            setCloneCopyPublished(false);
                          }}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                          title="Xóa khóa học"
                          icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => setDeletingCourse(course)}
                        />
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={() => navigate(`/courses/${course.id}`)}
                    >
                      Mở khóa học
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Members Tab */}
      {tab === 'sessions' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <Button
                variant="primary"
                icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => navigate(`/exam-sessions?classroomId=${id}`)}
              >
                Tạo kỳ thi cho lớp
              </Button>
            </div>
          )}

          <Card className="overflow-hidden">
            {sessionsQuery.isLoading ? (
              <div className="p-4 space-y-2">
                <Skeleton className="h-10 w-full" />
              </div>
            ) : sessionsQuery.isError ? (
              <QueryErrorState
                error={sessionsQuery.error}
                onRetry={() => void sessionsQuery.refetch()}
              />
            ) : !sessionsQuery.data || sessionsQuery.data.items.length === 0 ? (
              <EmptyState
                title="Lớp học chưa có kỳ thi nào"
                icon={<ClipboardCheck className="h-7 w-7" strokeWidth={1.5} />}
              />
            ) : (
              <TableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>ID</TableHeaderCell>
                    <TableHeaderCell>Kỳ thi</TableHeaderCell>
                    <TableHeaderCell>Thời lượng</TableHeaderCell>
                    <TableHeaderCell>Lịch mở / đóng</TableHeaderCell>
                    <TableHeaderCell>Trạng thái</TableHeaderCell>
                    <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {sessionsQuery.data.items.map((s) => (
                    <TableRow
                      key={s.id}
                      onClick={() => navigate(`/exam-sessions/${s.id}`)}
                    >
                      <TableCell className="font-mono text-[12px]">
                        {s.numericId}
                      </TableCell>
                      <TableCell className="font-medium text-[#202124]">
                        {s.title}
                      </TableCell>
                      <TableCell className="text-[12px]">
                        {s.durationMinutes} phút
                      </TableCell>
                      <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                        {formatDateTime(s.openAt)} → {formatDateTime(s.closeAt)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          tone={s.status === 'PUBLISHED' ? 'success' : 'neutral'}
                        >
                          {formatStatusLabel(s.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/exam-sessions/${s.id}`);
                          }}
                        >
                          {canManage ? 'Quản lý' : 'Vào thi'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </TableContainer>
            )}
          </Card>
        </div>
      )}

      {tab === 'gradebook' && canManage && (
        <Card className="overflow-hidden">
          {gradebookQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : gradebookQuery.isError ? (
            <QueryErrorState
              error={gradebookQuery.error}
              onRetry={() => void gradebookQuery.refetch()}
            />
          ) : !gradebookQuery.data || gradebookQuery.data.students.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu sổ điểm cho lớp này"
              icon={<BarChart3 className="h-7 w-7" strokeWidth={1.5} />}
            />
          ) : (
            <div className="overflow-x-auto">
              <TableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell className="min-w-[200px]">
                      Học sinh
                    </TableHeaderCell>
                    {gradebookQuery.data.sessions.map((col) => (
                      <TableHeaderCell
                        key={col.examSessionId}
                        className="text-right whitespace-nowrap"
                      >
                        <div>ID {col.numericId} · {col.title}</div>
                        <div className="text-[10px] font-normal text-[#5F6368]">
                          /{col.maxScore}đ · {col.scoreAggregation}
                        </div>
                      </TableHeaderCell>
                    ))}
                    <TableHeaderCell className="text-right whitespace-nowrap">
                      TB (%)
                    </TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {gradebookQuery.data.students.map((st) => (
                    <TableRow key={st.studentId}>
                      <TableCell>
                        <div className="font-medium text-[#202124]">
                          {st.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-[#5F6368]">
                          @{st.username}
                        </div>
                      </TableCell>
                      {gradebookQuery.data!.sessions.map((col) => {
                        const score = st.scoresBySessionId?.[col.examSessionId];
                        return (
                          <TableCell
                            key={col.examSessionId}
                            className="text-right tabular-nums"
                          >
                            {score !== undefined && score !== null ? score : '—'}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right tabular-nums font-semibold text-[#1A73E8]">
                        {Number(st.averagePercent ?? 0).toFixed(1)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </TableContainer>
            </div>
          )}
        </Card>
      )}

      {tab === 'members' && (
        <div className="space-y-4">
          <Card className="p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid flex-1 grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  placeholder="Tìm tên, username, email..."
                  value={memberKeyword}
                  onChange={(e) => {
                    setMemberKeyword(e.target.value);
                    setMemberPage(0);
                  }}
                />
                <Select
                  value={memberRoleFilter}
                  onChange={(e) => {
                    setMemberRoleFilter(
                      e.target.value as ClassroomMemberRole | '',
                    );
                    setMemberPage(0);
                  }}
                >
                  <option value="">Tất cả vai trò</option>
                  <option value="OWNER">Chủ nhiệm</option>
                  <option value="CO_TEACHER">Đồng GV</option>
                  <option value="STUDENT">Học sinh</option>
                </Select>
                <Select
                  value={memberStatusFilter}
                  onChange={(e) => {
                    setMemberStatusFilter(
                      e.target.value as ClassroomMemberStatus | '',
                    );
                    setMemberPage(0);
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="PENDING">Chờ duyệt</option>
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="REJECTED">Đã từ chối</option>
                  <option value="REMOVED">Đã gỡ</option>
                </Select>
              </div>
              {canManage && (
                <Button
                  variant="primary"
                  icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() => setAddMemberOpen(true)}
                >
                  Thêm thành viên
                </Button>
              )}
            </div>
          </Card>

          <Card className="overflow-hidden">
            {membersQuery.isLoading ? (
              <div className="p-4 space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : membersQuery.isError ? (
              <QueryErrorState
                error={membersQuery.error}
                onRetry={() => void membersQuery.refetch()}
              />
            ) : !membersQuery.data || membersQuery.data.items.length === 0 ? (
              <EmptyState title="Không tìm thấy thành viên" />
            ) : (
              <>
                <TableContainer>
                  <TableHead>
                    <tr>
                      <TableHeaderCell>Thành viên</TableHeaderCell>
                      <TableHeaderCell>Email</TableHeaderCell>
                      <TableHeaderCell>Vai trò</TableHeaderCell>
                      <TableHeaderCell>Trạng thái</TableHeaderCell>
                      <TableHeaderCell>Tham gia lúc</TableHeaderCell>
                      {canManage && (
                        <TableHeaderCell className="text-right">
                          Thao tác
                        </TableHeaderCell>
                      )}
                    </tr>
                  </TableHead>
                  <tbody>
                    {membersQuery.data.items.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[12px] font-semibold text-[#1A73E8]">
                              {formatInitials(m.fullName)}
                            </span>
                            <div>
                              <div className="font-medium text-[#202124]">
                                {m.fullName}
                              </div>
                              <div className="font-mono text-[11px] text-[#5F6368]">
                                @{m.username}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-[#5F6368]">
                          {m.email}
                        </TableCell>
                        <TableCell>
                          {isOwnerOrAdmin &&
                          m.status === 'ACTIVE' &&
                          m.memberRole !== 'OWNER' &&
                          m.userId !== user?.id ? (
                            <Select
                              containerClassName="w-28"
                              value={m.memberRole}
                              onChange={(e) =>
                                handleUpdateMember(m.id, {
                                  memberRole: e.target
                                    .value as ClassroomMemberRole,
                                })
                              }
                              className="h-7 text-[12px]"
                            >
                              <option value="STUDENT">Học sinh</option>
                              <option value="CO_TEACHER">Đồng GV</option>
                            </Select>
                          ) : (
                            <Badge
                              tone={m.memberRole === 'STUDENT' ? 'neutral' : 'blue'}
                            >
                              {memberRoleLabel(m.memberRole)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge tone={memberStatusTone(m.status)}>
                            {formatStatusLabel(m.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                          {formatDateTime(m.joinedAt || m.createdAt)}
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {m.status === 'PENDING' && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="soft"
                                    icon={<Check className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                    onClick={() =>
                                      handleUpdateMember(m.id, {
                                        status: 'ACTIVE',
                                      })
                                    }
                                  >
                                    Duyệt
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-[#C5221F] hover:bg-[#FCE8E6]"
                                    icon={<X className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                    onClick={() =>
                                      handleUpdateMember(m.id, {
                                        status: 'REJECTED',
                                      })
                                    }
                                  >
                                    Từ chối
                                  </Button>
                                </>
                              )}
                              {m.status === 'ACTIVE' &&
                                m.memberRole !== 'OWNER' &&
                                m.userId !== user?.id &&
                                (isOwnerOrAdmin || m.memberRole !== 'CO_TEACHER') && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                                    title="Gỡ khỏi lớp"
                                    icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                    onClick={() => setRemovingMember(m)}
                                  />
                                )}
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </tbody>
                </TableContainer>
                <Pagination
                  page={membersQuery.data.page}
                  totalPages={membersQuery.data.totalPages}
                  totalElements={membersQuery.data.totalElements}
                  onPageChange={setMemberPage}
                />
              </>
            )}
          </Card>
        </div>
      )}

      {/* Edit classroom modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Cập nhật lớp học"
        className="max-w-[600px]"
      >
        <form onSubmit={handleSaveEdit} className="space-y-3.5">
          <Input
            label="Tên lớp học"
            required
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Mã lớp nội bộ"
              value={editForm.code}
              onChange={(e) =>
                setEditForm({ ...editForm, code: e.target.value })
              }
            />
            <Input
              label="Sĩ số tối đa"
              type="number"
              min="1"
              max="5000"
              value={editForm.maxStudents}
              onChange={(e) =>
                setEditForm({ ...editForm, maxStudents: e.target.value })
              }
            />
            <Input
              label="Môn học"
              value={editForm.subject}
              onChange={(e) =>
                setEditForm({ ...editForm, subject: e.target.value })
              }
            />
            <Input
              label="Khối / Lớp"
              value={editForm.grade}
              onChange={(e) =>
                setEditForm({ ...editForm, grade: e.target.value })
              }
            />
            <Input
              label="Năm học"
              value={editForm.schoolYear}
              onChange={(e) =>
                setEditForm({ ...editForm, schoolYear: e.target.value })
              }
            />
          </div>
          <Textarea
            label="Mô tả lớp học"
            rows={2}
            value={editForm.description}
            onChange={(e) =>
              setEditForm({ ...editForm, description: e.target.value })
            }
          />
          <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#202124]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={editForm.joinCodeEnabled}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    joinCodeEnabled: e.target.checked,
                  })
                }
              />
              Cho phép tham gia bằng mã
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={editForm.approvalRequired}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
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
              onClick={() => setEditOpen(false)}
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

      {/* Create course modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title="Tạo khóa học mới"
      >
        <form onSubmit={handleCreateCourse} className="space-y-3.5">
          <Input
            label="Tên khóa học"
            required
            value={courseForm.title}
            onChange={(e) =>
              setCourseForm({ ...courseForm, title: e.target.value })
            }
            placeholder="VD: Chuyên đề Hàm số 12"
          />
          <Textarea
            label="Mô tả khóa học"
            rows={3}
            value={courseForm.description}
            onChange={(e) =>
              setCourseForm({ ...courseForm, description: e.target.value })
            }
          />
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setCourseModalOpen(false)}
              disabled={savingCourse}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingCourse}>
              Tạo khóa học
            </Button>
          </div>
        </form>
      </Modal>

      {/* Clone course modal */}
      <Modal
        open={Boolean(cloneSource)}
        onClose={() => setCloneSource(null)}
        title="Nhân bản khóa học sang lớp khác"
      >
        <form onSubmit={handleCloneCourse} className="space-y-3.5">
          <Select
            label="Lớp học đích"
            required
            value={cloneTargetClassId}
            onChange={(e) => setCloneTargetClassId(e.target.value)}
          >
            <option value="">Chọn lớp học đích</option>
            {(targetClassesQuery.data?.items ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                ID {c.numericId} · {c.name}
              </option>
            ))}
          </Select>
          <Input
            label="Tên khóa học mới"
            value={cloneTitle}
            onChange={(e) => setCloneTitle(e.target.value)}
          />
          <label className="inline-flex items-center gap-2 text-[13px] text-[#202124]">
            <input
              type="checkbox"
              checked={cloneCopyPublished}
              onChange={(e) => setCloneCopyPublished(e.target.checked)}
            />
            Giữ nguyên trạng thái đã xuất bản (nếu tắt sẽ tạo bản nháp)
          </label>
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setCloneSource(null)}
              disabled={cloningCourse}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={cloningCourse}>
              Nhân bản
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add member modal */}
      <Modal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        title="Thêm thành viên vào lớp"
      >
        <form onSubmit={handleAddMember} className="space-y-3.5">
          <Input
            label="Email hoặc tên đăng nhập"
            required
            value={memberIdentifier}
            onChange={(e) => setMemberIdentifier(e.target.value)}
            placeholder="hocsinh@email.com"
          />
          <Select
            label="Vai trò trong lớp"
            value={memberNewRole}
            onChange={(e) =>
              setMemberNewRole(e.target.value as ClassroomMemberRole)
            }
          >
            <option value="STUDENT">Học sinh</option>
            {isOwnerOrAdmin && <option value="CO_TEACHER">Đồng giáo viên</option>}
          </Select>
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setAddMemberOpen(false)}
              disabled={addingMember}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={addingMember}>
              Thêm
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm dialogs */}
      <ConfirmDialog
        open={deleteClassOpen}
        onClose={() => setDeleteClassOpen(false)}
        onConfirm={handleDeleteClassroom}
        title="Xóa lớp học"
        message={`Xóa lớp "${classroom.name}"? Chỉ xóa được khi không còn khóa học đang hoạt động bên trong.`}
        confirmLabel="Xóa"
        loading={busyAction}
      />
      <ConfirmDialog
        open={leaveClassOpen}
        onClose={() => setLeaveClassOpen(false)}
        onConfirm={handleLeaveClassroom}
        title="Rời khỏi lớp học"
        message={`Bạn chắc chắn muốn rời khỏi lớp "${classroom.name}"?`}
        confirmLabel="Rời lớp"
        loading={busyAction}
      />
      <ConfirmDialog
        open={Boolean(deletingCourse)}
        onClose={() => setDeletingCourse(null)}
        onConfirm={handleDeleteCourse}
        title="Xóa khóa học"
        message={`Xóa khóa học "${deletingCourse?.title}" cùng các chương và bài học bên trong?`}
        confirmLabel="Xóa"
        loading={busyAction}
      />
      <ConfirmDialog
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        onConfirm={handleRemoveMember}
        title="Gỡ thành viên"
        message={`Gỡ "${removingMember?.fullName}" khỏi lớp học?`}
        confirmLabel="Gỡ"
        loading={busyAction}
      />
    </div>
  );
}
