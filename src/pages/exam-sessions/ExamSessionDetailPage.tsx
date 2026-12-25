import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Pencil,
  Play,
  Send,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { attemptsApi } from '@/api/attempts.api';
import { classroomsApi } from '@/api/classrooms.api';
import { examSessionsApi } from '@/api/examSessions.api';
import { gradingApi } from '@/api/grading.api';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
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
import {
  formatDateTime,
  formatDifficultyLabel,
  formatQuestionType,
  formatStatusLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type {
  ExamSessionAssigneeResponse,
  ExamSessionStatus,
  ResultVisibilityWhen,
  ScoreAggregationPolicy,
} from '@/types/examSession';
import { scopeLabel } from './ExamSessionsPage';

function sessionTone(status: ExamSessionStatus): BadgeTone {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'DRAFT':
      return 'blue';
    case 'CLOSED':
      return 'warning';
    case 'ARCHIVED':
      return 'neutral';
    case 'DELETED':
      return 'danger';
  }
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ExamSessionDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [tab, setTab] = useState<
    'overview' | 'assignees' | 'scoreboard' | 'analytics'
  >('overview');
  const [accessPassword, setAccessPassword] = useState('');
  const [starting, setStarting] = useState(false);
  const [publishGradesConfirm, setPublishGradesConfirm] = useState(false);
  const [publishingGrades, setPublishingGrades] = useState(false);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    openAt: '',
    closeAt: '',
    durationMinutes: '60',
    lateGraceSeconds: '30',
    maxAttempts: '1',
    scoreAggregation: 'HIGHEST' as ScoreAggregationPolicy,
    shuffleQuestions: false,
    shuffleOptions: false,
    accessPassword: '',
    clearPassword: false,
    resultWhen: 'AFTER_GRADED' as ResultVisibilityWhen,
    showScore: true,
    showCorrectness: false,
    showCorrectAnswer: false,
    showSolution: false,
  });

  // Status / delete confirms
  const [publishConfirm, setPublishConfirm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Assignees state (session-scoped list from assignUsers response)
  const [assignees, setAssignees] = useState<ExamSessionAssigneeResponse[]>([]);
  const [assigneeUserId, setAssigneeUserId] = useState('');
  const [extraTime, setExtraTime] = useState('0');
  const [extraAttempts, setExtraAttempts] = useState('0');
  const [assigning, setAssigning] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ['exam-session', id],
    queryFn: () => examSessionsApi.getSession(id),
    enabled: Boolean(id),
  });

  const session = sessionQuery.data;
  const classroomQuery = useQuery({
    queryKey: ['classroom', session?.classroomId],
    queryFn: () => classroomsApi.getClassroom(session!.classroomId!),
    enabled: Boolean(
      session?.classroomId &&
        user?.role !== 'ADMIN' &&
        session.ownerId !== user?.id,
    ),
    retry: false,
  });

  const isClassroomManager =
    classroomQuery.data?.myRole === 'OWNER' ||
    classroomQuery.data?.myRole === 'CO_TEACHER' ||
    (classroomQuery.data?.ownerId !== undefined &&
      classroomQuery.data.ownerId === user?.id);

  const canManage = Boolean(
    session &&
      (user?.role === 'ADMIN' ||
        session.ownerId === user?.id ||
        isClassroomManager),
  );

  useEffect(() => {
    setTab('overview');
    setAccessPassword('');
    setAssignees([]);
    setAssigneeUserId('');
    setExtraTime('0');
    setExtraAttempts('0');
    setEditOpen(false);
    setPublishConfirm(false);
    setDeleteConfirm(false);
    setPublishGradesConfirm(false);
  }, [id]);

  useEffect(() => {
    if (session && !canManage && tab !== 'overview') {
      setTab('overview');
    }
  }, [session, canManage, tab]);

  const eligibilityQuery = useQuery({
    queryKey: ['exam-session', id, 'eligibility'],
    queryFn: () => examSessionsApi.checkEligibility(id),
    enabled: Boolean(id && session),
    retry: false,
  });

  const classMembersQuery = useQuery({
    queryKey: ['classroom', session?.classroomId, 'members-picker'],
    queryFn: () =>
      classroomsApi.listMembers(session!.classroomId!, {
        status: 'ACTIVE',
        page: 0,
        size: 100,
      }),
    enabled: Boolean(session?.classroomId && canManage && tab === 'assignees'),
  });

  const scoreboardQuery = useQuery({
    queryKey: ['exam-session', id, 'scoreboard'],
    queryFn: () => analyticsApi.getScoreboard(id),
    enabled: Boolean(id && canManage && tab === 'scoreboard'),
  });

  const analyticsQuery = useQuery({
    queryKey: ['exam-session', id, 'analytics'],
    queryFn: () => analyticsApi.getExamSessionAnalytics(id),
    enabled: Boolean(id && canManage && tab === 'analytics'),
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['exam-session', id] }),
      queryClient.invalidateQueries({
        queryKey: ['exam-session', id, 'eligibility'],
      }),
      queryClient.invalidateQueries({ queryKey: ['exam-sessions'] }),
    ]);
  };

  const openEdit = () => {
    if (!session) return;
    setEditForm({
      title: session.title,
      description: session.description || '',
      openAt: toDatetimeLocal(session.openAt),
      closeAt: toDatetimeLocal(session.closeAt),
      durationMinutes: String(session.durationMinutes),
      lateGraceSeconds: String(session.lateGraceSeconds),
      maxAttempts: String(session.maxAttempts),
      scoreAggregation: session.scoreAggregation,
      shuffleQuestions: session.shuffleQuestions,
      shuffleOptions: session.shuffleOptions,
      accessPassword: '',
      clearPassword: false,
      resultWhen: session.resultVisibilityPolicy?.when || 'AFTER_GRADED',
      showScore: session.resultVisibilityPolicy?.showScore ?? true,
      showCorrectness: session.resultVisibilityPolicy?.showCorrectness ?? false,
      showCorrectAnswer:
        session.resultVisibilityPolicy?.showCorrectAnswer ?? false,
      showSolution: session.resultVisibilityPolicy?.showSolution ?? false,
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await examSessionsApi.updateSession(id, {
        title: editForm.title.trim(),
        description: editForm.description.trim() || null,
        openAt: editForm.openAt
          ? new Date(editForm.openAt).toISOString()
          : null,
        closeAt: editForm.closeAt
          ? new Date(editForm.closeAt).toISOString()
          : null,
        durationMinutes: Number(editForm.durationMinutes) || 60,
        lateGraceSeconds: Number(editForm.lateGraceSeconds) || 0,
        maxAttempts: Number(editForm.maxAttempts) || 0,
        scoreAggregation: editForm.scoreAggregation,
        shuffleQuestions: editForm.shuffleQuestions,
        shuffleOptions: editForm.shuffleOptions,
        accessPassword: editForm.accessPassword.trim() || null,
        clearPassword: editForm.clearPassword,
        resultVisibilityPolicy: {
          when: editForm.resultWhen,
          showScore: editForm.showScore,
          showCorrectness: editForm.showCorrectness,
          showCorrectAnswer: editForm.showCorrectAnswer,
          showSolution: editForm.showSolution,
        },
      });
      setEditOpen(false);
      toast.success('Đã cập nhật kỳ thi');
      await refresh();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (status: ExamSessionStatus) => {
    setBusyAction(true);
    try {
      await examSessionsApi.updateSessionStatus(id, status);
      toast.success(`Đã chuyển trạng thái kỳ thi sang ${formatStatusLabel(status)}`);
      await refresh();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyAction(false);
      setPublishConfirm(false);
    }
  };

  const handleDelete = async () => {
    setBusyAction(true);
    try {
      await examSessionsApi.deleteSession(id);
      toast.success('Đã xóa kỳ thi');
      await queryClient.invalidateQueries({ queryKey: ['exam-sessions'] });
      navigate('/exam-sessions', { replace: true });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyAction(false);
      setDeleteConfirm(false);
    }
  };

  const handleStartAttempt = async () => {
    const elig = eligibilityQuery.data;
    if (elig?.resumableAttemptId) {
      navigate(`/attempts/${elig.resumableAttemptId}/take`);
      return;
    }
    setStarting(true);
    try {
      const paper = await attemptsApi.startSessionAttempt(id, {
        accessPassword: accessPassword.trim() || null,
        courseId: session?.courseId || null,
        lessonId: session?.lessonId || null,
      });
      navigate(`/attempts/${paper.id}/take`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setStarting(false);
    }
  };

  const handleAssignUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigneeUserId.trim()) return;
    setAssigning(true);
    try {
      const list = await examSessionsApi.assignUsers(id, {
        assignees: [
          {
            userId: assigneeUserId.trim(),
            extraTimeMinutes: Number(extraTime) || 0,
            extraAttempts: Number(extraAttempts) || 0,
          },
        ],
      });
      setAssignees((prev) => {
        const map = new Map(prev.map((a) => [a.userId, a]));
        for (const item of list) {
          map.set(item.userId, item);
        }
        return Array.from(map.values());
      });
      setAssigneeUserId('');
      setExtraTime('0');
      setExtraAttempts('0');
      toast.success('Đã cập nhật danh sách giao riêng / cộng giờ-lượt');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAssigning(false);
    }
  };

  const handleUnassign = async (userId: string) => {
    try {
      await examSessionsApi.unassignUser(id, userId);
      setAssignees((prev) => prev.filter((a) => a.userId !== userId));
      toast.success('Đã gỡ học sinh khỏi danh sách giao riêng');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handlePublishGrades = async () => {
    setPublishingGrades(true);
    try {
      const res = await gradingApi.publishSessionGrades(id);
      const count = res.publishedCount ?? Object.values(res)[0] ?? 0;
      toast.success(`Đã công bố điểm cho ${count} bài làm`);
      setPublishGradesConfirm(false);
      await queryClient.invalidateQueries({
        queryKey: ['exam-session', id, 'scoreboard'],
      });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setPublishingGrades(false);
    }
  };

  if (sessionQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (sessionQuery.isError) {
    return (
      <QueryErrorState
        error={sessionQuery.error}
        onRetry={() => void sessionQuery.refetch()}
      />
    );
  }

  if (!session) {
    return <EmptyState title="Không tìm thấy kỳ thi" />;
  }

  const elig = eligibilityQuery.data;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate('/exam-sessions')}
            >
              Kỳ thi
            </Button>
            <Badge tone="neutral" className="font-mono">
              ID {session.numericId}
            </Badge>
            <Badge tone={sessionTone(session.status)}>
              {formatStatusLabel(session.status)}
            </Badge>
            <Badge tone="neutral">{scopeLabel(session.scopeType)}</Badge>
            {session.hasSnapshot && (
              <Badge tone="success">Đã chốt đề snapshot</Badge>
            )}
            {session.passwordRequired && (
              <Badge tone="warning" className="gap-1">
                <Lock className="h-3 w-3" strokeWidth={2} />
                Có mật khẩu
              </Badge>
            )}
          </div>
          <h1 className="text-[22px] font-semibold text-[#202124]">
            {session.title}
          </h1>
          {session.description && (
            <p className="text-[13px] text-[#5F6368] max-w-[780px]">
              {session.description}
            </p>
          )}
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            {session.status === 'DRAFT' && (
              <Button
                variant="primary"
                icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => setPublishConfirm(true)}
              >
                Xuất bản & Chốt đề
              </Button>
            )}
            {session.status === 'PUBLISHED' && (
              <Button
                variant="secondary"
                loading={busyAction}
                onClick={() => handleStatusChange('CLOSED')}
              >
                Đóng kỳ thi
              </Button>
            )}
            {session.status === 'CLOSED' && (
              <Button
                variant="secondary"
                loading={busyAction}
                onClick={() => handleStatusChange('ARCHIVED')}
              >
                Lưu trữ
              </Button>
            )}
            <Button
              variant="secondary"
              icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />}
              onClick={openEdit}
            >
              Sửa
            </Button>
            <Button
              variant="secondary"
              className="text-[#C5221F] hover:bg-[#FCE8E6]"
              icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setDeleteConfirm(true)}
            >
              Xóa
            </Button>
          </div>
        )}
      </div>

      {/* Tabs */}
      {canManage && (
        <div className="flex flex-wrap items-center gap-1 border-b border-[#DADCE0]">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
              tab === 'overview'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />
            Tổng quan & Vào thi
          </button>
          <button
            type="button"
            onClick={() => setTab('assignees')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
              tab === 'assignees'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Users className="h-4 w-4" strokeWidth={1.75} />
            Giao đích danh / Cộng giờ
          </button>
          <button
            type="button"
            onClick={() => setTab('scoreboard')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
              tab === 'scoreboard'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Trophy className="h-4 w-4" strokeWidth={1.75} />
            Bảng điểm
          </button>
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
              tab === 'analytics'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
            Phân tích
          </button>
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Info cards */}
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader title="Thông tin tổ chức thi" />
              <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-[13px]">
                <div>
                  <div className="text-[11px] text-[#5F6368]">Số câu hỏi</div>
                  <div className="mt-0.5 font-semibold text-[#202124]">
                    {session.totalQuestions} câu
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5F6368]">Tổng điểm</div>
                  <div className="mt-0.5 font-semibold text-[#202124]">
                    {session.totalPoints ?? '—'} điểm
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5F6368]">Thời lượng</div>
                  <div className="mt-0.5 font-semibold text-[#202124]">
                    {session.durationMinutes} phút (+{session.lateGraceSeconds}s ân hạn)
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5F6368]">Mở đề</div>
                  <div className="mt-0.5 font-medium text-[#202124]">
                    {formatDateTime(session.openAt)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5F6368]">Đóng đề</div>
                  <div className="mt-0.5 font-medium text-[#202124]">
                    {formatDateTime(session.closeAt)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5F6368]">Số lượt tối đa</div>
                  <div className="mt-0.5 font-medium text-[#202124]">
                    {session.maxAttempts === 0
                      ? 'Không giới hạn'
                      : `${session.maxAttempts} lượt (${session.scoreAggregation})`}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5F6368]">Trộn đề</div>
                  <div className="mt-0.5 font-medium text-[#202124]">
                    {[
                      session.shuffleQuestions && 'Trộn câu',
                      session.shuffleOptions && 'Trộn đáp án',
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Không trộn'}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-[11px] text-[#5F6368]">Công bố kết quả</div>
                  <div className="mt-0.5 font-medium text-[#202124]">
                    {session.resultVisibilityPolicy?.when || 'AFTER_GRADED'} ·{' '}
                    {[
                      session.resultVisibilityPolicy?.showScore !== false && 'Điểm',
                      session.resultVisibilityPolicy?.showCorrectness && 'Đúng/sai',
                      session.resultVisibilityPolicy?.showCorrectAnswer && 'Đáp án',
                      session.resultVisibilityPolicy?.showSolution && 'Lời giải',
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Ẩn chi tiết'}
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Entry / Eligibility Card */}
          <Card className="p-4 space-y-4 h-fit">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[#202124]">
              <Clock className="h-4.5 w-4.5 text-[#1A73E8]" strokeWidth={1.75} />
              Vào phòng thi
            </div>

            {eligibilityQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : elig ? (
              <div className="space-y-3 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={elig.eligible ? 'success' : 'danger'}>
                    {elig.eligible ? 'Đủ điều kiện vào thi' : 'Chưa đủ điều kiện'}
                  </Badge>
                </div>
                {elig.reason && (
                  <p className="text-[12px] text-[#B06000]">{elig.reason}</p>
                )}
                <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-1.5 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-[#5F6368]">Thời lượng hiệu lực</span>
                    <span className="font-semibold">
                      {elig.effectiveDurationMinutes} phút
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5F6368]">Đã dùng / Tối đa</span>
                    <span className="font-semibold tabular-nums">
                      {elig.usedAttempts} /{' '}
                      {elig.maxAllowedAttempts === 0
                        ? '∞'
                        : elig.maxAllowedAttempts}
                    </span>
                  </div>
                  {elig.remainingAttempts !== null && (
                    <div className="flex justify-between">
                      <span className="text-[#5F6368]">Lượt còn lại</span>
                      <span className="font-semibold tabular-nums">
                        {elig.remainingAttempts}
                      </span>
                    </div>
                  )}
                </div>

                {elig.passwordRequired && !elig.resumableAttemptId && (
                  <Input
                    label="Mật khẩu phòng thi"
                    type="password"
                    value={accessPassword}
                    onChange={(e) => setAccessPassword(e.target.value)}
                    placeholder="Nhập mật khẩu để vào thi"
                  />
                )}

                <Button
                  variant="primary"
                  className="w-full"
                  disabled={!elig.eligible && !elig.resumableAttemptId}
                  loading={starting}
                  icon={<Play className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={handleStartAttempt}
                >
                  {elig.resumableAttemptId
                    ? 'Tiếp tục bài đang làm'
                    : 'Bắt đầu làm bài'}
                </Button>
              </div>
            ) : (
              <p className="text-[12px] text-[#5F6368]">
                Không thể kiểm tra điều kiện vào thi.
              </p>
            )}
          </Card>
        </div>
      )}

      {tab === 'assignees' && canManage && (
        <div className="space-y-4">
          <Card>
            <CardHeader title="Giao đích danh học sinh hoặc cộng thêm giờ / lượt" />
            <form
              onSubmit={handleAssignUser}
              className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              {session.classroomId && classMembersQuery.data?.items.length ? (
                <Select
                  label="Chọn học sinh trong lớp"
                  value={assigneeUserId}
                  onChange={(e) => setAssigneeUserId(e.target.value)}
                >
                  <option value="">Chọn học sinh...</option>
                  {classMembersQuery.data.items.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.fullName} (@{m.username})
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  label="User ID (UUID)"
                  required
                  value={assigneeUserId}
                  onChange={(e) => setAssigneeUserId(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-..."
                />
              )}
              <Input
                label="Cộng thời gian (phút)"
                type="number"
                min="0"
                max="300"
                value={extraTime}
                onChange={(e) => setExtraTime(e.target.value)}
              />
              <Input
                label="Cộng lượt thi"
                type="number"
                min="0"
                max="50"
                value={extraAttempts}
                onChange={(e) => setExtraAttempts(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                loading={assigning}
                icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}
              >
                Thêm / Cập nhật
              </Button>
            </form>
          </Card>

          <Card className="overflow-hidden">
            {assignees.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-[#5F6368]">
                Thêm học sinh ở biểu mẫu trên để hiển thị danh sách vừa giao/cập nhật trong phiên này.
              </div>
            ) : (
              <TableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Học sinh</TableHeaderCell>
                    <TableHeaderCell>Email</TableHeaderCell>
                    <TableHeaderCell>Cộng giờ</TableHeaderCell>
                    <TableHeaderCell>Cộng lượt</TableHeaderCell>
                    <TableHeaderCell>Giao lúc</TableHeaderCell>
                    <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {assignees.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <div className="font-medium text-[#202124]">
                          {a.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-[#5F6368]">
                          @{a.username}
                        </div>
                      </TableCell>
                      <TableCell className="text-[#5F6368]">{a.email}</TableCell>
                      <TableCell className="tabular-nums">
                        +{a.extraTimeMinutes} phút
                      </TableCell>
                      <TableCell className="tabular-nums">
                        +{a.extraAttempts} lượt
                      </TableCell>
                      <TableCell className="text-[12px] text-[#5F6368]">
                        {formatDateTime(a.assignedAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[#C5221F] hover:bg-[#FCE8E6]"
                          onClick={() => handleUnassign(a.userId)}
                        >
                          Gỡ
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

      {tab === 'scoreboard' && canManage && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13px] text-[#5F6368]">
              Tổng số thí sinh:{' '}
              <strong className="text-[#202124]">
                {scoreboardQuery.data?.totalParticipants ?? 0}
              </strong>{' '}
              · Quy tắc: {scoreboardQuery.data?.scoreAggregation ?? session.scoreAggregation}
            </div>
            <Button
              variant="primary"
              icon={<Send className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setPublishGradesConfirm(true)}
            >
              Công bố điểm hàng loạt
            </Button>
          </div>

          <Card className="overflow-hidden">
            {scoreboardQuery.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : scoreboardQuery.isError ? (
              <QueryErrorState
                error={scoreboardQuery.error}
                onRetry={() => void scoreboardQuery.refetch()}
              />
            ) : !scoreboardQuery.data || scoreboardQuery.data.rows.length === 0 ? (
              <EmptyState title="Chưa có học sinh nào nộp bài" />
            ) : (
              <TableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Học sinh</TableHeaderCell>
                    <TableHeaderCell>Email</TableHeaderCell>
                    <TableHeaderCell className="text-right">Số lượt</TableHeaderCell>
                    <TableHeaderCell className="text-right">Điểm tổng hợp</TableHeaderCell>
                    <TableHeaderCell>Trạng thái bài</TableHeaderCell>
                    <TableHeaderCell>Trạng thái chấm</TableHeaderCell>
                    <TableHeaderCell>Nộp cuối</TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {scoreboardQuery.data.rows.map((row) => (
                    <TableRow key={row.studentId}>
                      <TableCell>
                        <div className="font-medium text-[#202124]">
                          {row.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-[#5F6368]">
                          @{row.username}
                        </div>
                      </TableCell>
                      <TableCell className="text-[#5F6368]">{row.email}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.attemptCount}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-semibold text-[#1A73E8]">
                        {row.aggregatedScore !== null
                          ? `${row.aggregatedScore} / ${scoreboardQuery.data!.maxScore}`
                          : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge tone="neutral">
                          {formatStatusLabel(row.latestStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          tone={
                            row.latestGradingStatus === 'PUBLISHED'
                              ? 'success'
                              : row.latestGradingStatus === 'PENDING_MANUAL'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {formatStatusLabel(row.latestGradingStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                        {formatDateTime(row.lastSubmittedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </TableContainer>
            )}
          </Card>
        </div>
      )}

      {tab === 'analytics' && canManage && (
        <div className="space-y-4">
          {analyticsQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : analyticsQuery.isError ? (
            <Card className="p-4">
              <QueryErrorState
                error={analyticsQuery.error}
                onRetry={() => void analyticsQuery.refetch()}
              />
            </Card>
          ) : !analyticsQuery.data ? (
            <EmptyState title="Chưa có dữ liệu phân tích" />
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <Card className="p-3.5">
                  <div className="text-[11px] text-[#5F6368]">Tổng lượt</div>
                  <div className="text-[18px] font-semibold tabular-nums">
                    {analyticsQuery.data.totalAttempts}
                  </div>
                </Card>
                <Card className="p-3.5">
                  <div className="text-[11px] text-[#5F6368]">Đã chấm</div>
                  <div className="text-[18px] font-semibold tabular-nums">
                    {analyticsQuery.data.gradedAttempts}
                  </div>
                </Card>
                <Card className="p-3.5">
                  <div className="text-[11px] text-[#5F6368]">Thấp nhất</div>
                  <div className="text-[18px] font-semibold tabular-nums">
                    {analyticsQuery.data.minScore ?? '—'}
                  </div>
                </Card>
                <Card className="p-3.5">
                  <div className="text-[11px] text-[#5F6368]">Cao nhất</div>
                  <div className="text-[18px] font-semibold tabular-nums text-[#137333]">
                    {analyticsQuery.data.maxScore ?? '—'}
                  </div>
                </Card>
                <Card className="p-3.5">
                  <div className="text-[11px] text-[#5F6368]">Trung bình</div>
                  <div className="text-[18px] font-semibold tabular-nums text-[#1A73E8]">
                    {analyticsQuery.data.averageScore ?? '—'}
                  </div>
                </Card>
                <Card className="p-3.5">
                  <div className="text-[11px] text-[#5F6368]">Trung vị</div>
                  <div className="text-[18px] font-semibold tabular-nums">
                    {analyticsQuery.data.medianScore ?? '—'}
                  </div>
                </Card>
              </div>

              <Card>
                <CardHeader title="Phổ điểm (5 khoảng)" />
                <div className="p-4 space-y-2.5">
                  {(() => {
                    const maxCount = Math.max(
                      1,
                      ...analyticsQuery.data.histogram.map((b) => b.count),
                    );
                    return analyticsQuery.data.histogram.map((bucket) => (
                      <div
                        key={bucket.label}
                        className="flex items-center gap-3 text-[13px]"
                      >
                        <span className="w-20 font-mono text-[12px] text-[#5F6368]">
                          {bucket.label}
                        </span>
                        <div className="h-5 flex-1 overflow-hidden rounded-[4px] bg-[#F1F3F4]">
                          <div
                            className="h-full bg-[#1A73E8] transition-all"
                            style={{
                              width: `${Math.round((bucket.count / maxCount) * 100)}%`,
                            }}
                          />
                        </div>
                        <span className="w-10 text-right tabular-nums font-medium">
                          {bucket.count}
                        </span>
                      </div>
                    ));
                  })()}
                </div>
              </Card>

              <Card className="overflow-hidden">
                <CardHeader title="Phân tích từng câu hỏi (Item Analysis)" />
                <TableContainer>
                  <TableHead>
                    <tr>
                      <TableHeaderCell>Câu</TableHeaderCell>
                      <TableHeaderCell>Loại / Độ khó</TableHeaderCell>
                      <TableHeaderCell className="text-right">Lượt làm</TableHeaderCell>
                      <TableHeaderCell className="text-right">Tỷ lệ đúng</TableHeaderCell>
                      <TableHeaderCell className="text-right">Bỏ trống</TableHeaderCell>
                      <TableHeaderCell className="text-right">Điểm TB</TableHeaderCell>
                      <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                    </tr>
                  </TableHead>
                  <tbody>
                    {analyticsQuery.data.itemAnalysis.map((item) => (
                      <TableRow key={item.questionId}>
                        <TableCell className="font-semibold">
                          Câu {item.questionOrder}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge tone="blue">
                              {formatQuestionType(item.questionType)}
                            </Badge>
                            {item.difficultyLevel && (
                              <Badge tone="neutral">
                                {formatDifficultyLabel(null, item.difficultyLevel)}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {item.attemptCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <Badge
                            tone={
                              item.correctRatePercent >= 70
                                ? 'success'
                                : item.correctRatePercent >= 40
                                  ? 'warning'
                                  : 'danger'
                            }
                          >
                            {item.correctRatePercent.toFixed(1)}%
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-[12px] text-[#5F6368]">
                          {item.blankRatePercent.toFixed(1)}%
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {item.averageScore} / {item.maxPoints}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              navigate(
                                `/grading/sessions/${id}/questions/${item.questionId}`,
                              )
                            }
                          >
                            Chấm theo câu
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </tbody>
                </TableContainer>
              </Card>
            </>
          )}
        </div>
      )}

      {/* Edit modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Cập nhật kỳ thi"
        className="max-w-[700px]"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            label="Tên kỳ thi"
            required
            value={editForm.title}
            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
          />
          <Textarea
            label="Hướng dẫn / lưu ý"
            rows={2}
            value={editForm.description}
            onChange={(e) =>
              setEditForm({ ...editForm, description: e.target.value })
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Mở đề"
              type="datetime-local"
              value={editForm.openAt}
              onChange={(e) =>
                setEditForm({ ...editForm, openAt: e.target.value })
              }
            />
            <Input
              label="Đóng đề"
              type="datetime-local"
              value={editForm.closeAt}
              onChange={(e) =>
                setEditForm({ ...editForm, closeAt: e.target.value })
              }
            />
            <Input
              label="Thời lượng (phút)"
              type="number"
              min="1"
              max="600"
              value={editForm.durationMinutes}
              onChange={(e) =>
                setEditForm({ ...editForm, durationMinutes: e.target.value })
              }
            />
            <Input
              label="Ân hạn nộp trễ (giây)"
              type="number"
              min="0"
              max="600"
              value={editForm.lateGraceSeconds}
              onChange={(e) =>
                setEditForm({ ...editForm, lateGraceSeconds: e.target.value })
              }
            />
            <Input
              label="Số lượt tối đa"
              type="number"
              min="0"
              max="100"
              value={editForm.maxAttempts}
              onChange={(e) =>
                setEditForm({ ...editForm, maxAttempts: e.target.value })
              }
            />
            <Select
              label="Tổng hợp điểm"
              value={editForm.scoreAggregation}
              onChange={(e) =>
                setEditForm({
                  ...editForm,
                  scoreAggregation: e.target.value as ScoreAggregationPolicy,
                })
              }
            >
              <option value="HIGHEST">Cao nhất</option>
              <option value="LATEST">Gần nhất</option>
              <option value="FIRST">Đầu tiên</option>
              <option value="AVERAGE">Trung bình</option>
            </Select>
            <Input
              label="Đổi mật khẩu mới (để trống = giữ nguyên)"
              type="password"
              value={editForm.accessPassword}
              onChange={(e) =>
                setEditForm({ ...editForm, accessPassword: e.target.value })
              }
            />
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={editForm.clearPassword}
                  onChange={(e) =>
                    setEditForm({ ...editForm, clearPassword: e.target.checked })
                  }
                />
                Xóa mật khẩu phòng thi
              </label>
            </div>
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
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={publishConfirm}
        onClose={() => setPublishConfirm(false)}
        onConfirm={() => handleStatusChange('PUBLISHED')}
        title="Xuất bản & Chốt đề thi"
        message="Khi xuất bản, hệ thống sẽ đóng băng toàn bộ nội dung đề thi và đáp án gốc vào exam_snapshot. Chỉnh sửa đề gốc sau đó sẽ không ảnh hưởng kỳ thi này."
        confirmLabel="Xuất bản & Chốt đề"
        danger={false}
        loading={busyAction}
      />

      <ConfirmDialog
        open={publishGradesConfirm}
        onClose={() => setPublishGradesConfirm(false)}
        onConfirm={() => void handlePublishGrades()}
        title="Công bố điểm hàng loạt"
        message="Hệ thống sẽ công bố điểm cho toàn bộ bài làm đã hoàn tất chấm điểm trong kỳ thi này. Học sinh sẽ nhìn thấy điểm theo cấu hình hiển thị."
        confirmLabel="Công bố điểm"
        danger={false}
        loading={publishingGrades}
      />

      <ConfirmDialog
        open={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Xóa kỳ thi"
        message={`Xóa kỳ thi "${session.title}"? Chỉ xóa được nếu chưa có bài làm hoặc gắn vào bài học.`}
        confirmLabel="Xóa"
        loading={busyAction}
      />
    </div>
  );
}
