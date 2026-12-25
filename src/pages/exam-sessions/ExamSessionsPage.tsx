import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Eye, Lock, Play, Plus } from 'lucide-react';
import { classroomsApi } from '@/api/classrooms.api';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { examSessionsApi } from '@/api/examSessions.api';
import { ActionBar } from '@/components/ui/ActionBar';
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
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import { Textarea } from '@/components/ui/Textarea';
import { formatDateTime, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type {
  DragAndDropGradingMode,
  ExamSessionScopeType,
  ExamSessionStatus,
  MultipleChoiceGradingMode,
  ResultVisibilityWhen,
  ScoreAggregationPolicy,
  TrueFalseMultiGradingMode,
} from '@/types/examSession';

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

export function scopeLabel(scope: ExamSessionScopeType): string {
  switch (scope) {
    case 'PUBLIC':
      return 'Công khai';
    case 'CLASSROOM':
      return 'Theo lớp';
    case 'COURSE':
      return 'Theo khóa học';
    case 'LESSON':
      return 'Theo bài học';
    case 'ASSIGNED_USERS':
      return 'Giao đích danh';
  }
}

export function ExamSessionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const canCreate = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const [keyword, setKeyword] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ExamSessionScopeType | ''>('');
  const [statusFilter, setStatusFilter] = useState<ExamSessionStatus | ''>('');
  const [page, setPage] = useState(0);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    examId: '',
    title: '',
    description: '',
    scopeType: 'PUBLIC' as ExamSessionScopeType,
    classroomId: '',
    courseId: '',
    lessonId: '',
    openAt: '',
    closeAt: '',
    durationMinutes: '60',
    lateGraceSeconds: '30',
    maxAttempts: '1',
    scoreAggregation: 'HIGHEST' as ScoreAggregationPolicy,
    shuffleQuestions: false,
    shuffleOptions: false,
    accessPassword: '',
    resultWhen: 'AFTER_GRADED' as ResultVisibilityWhen,
    showScore: true,
    showCorrectness: false,
    showCorrectAnswer: false,
    showSolution: false,
    multipleChoiceMode: 'EXACT_MATCH' as MultipleChoiceGradingMode,
    trueFalseMultiMode: 'MOET_2025' as TrueFalseMultiGradingMode,
    dragAndDropMode: 'EXACT_MATCH' as DragAndDropGradingMode,
  });

  useEffect(() => {
    const createExamId = searchParams.get('createExamId');
    const classroomId = searchParams.get('classroomId');
    if (canCreate && (createExamId || classroomId)) {
      setForm((prev) => ({
        ...prev,
        examId: createExamId || prev.examId,
        scopeType: classroomId ? 'CLASSROOM' : prev.scopeType,
        classroomId: classroomId || prev.classroomId,
      }));
      setCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('createExamId');
      next.delete('classroomId');
      setSearchParams(next, { replace: true });
    }
  }, [canCreate, searchParams, setSearchParams]);

  const sessionsQuery = useQuery({
    queryKey: ['exam-sessions', keyword, scopeFilter, statusFilter, page],
    queryFn: () =>
      examSessionsApi.searchSessions({
        keyword: keyword.trim() || undefined,
        scopeType: scopeFilter,
        status: statusFilter,
        page,
        size: 15,
        sortBy: 'createdAt',
        sortDir: 'DESC',
      }),
  });

  const examsQuery = useQuery({
    queryKey: ['exams', 'published-picker'],
    queryFn: () =>
      examsApi.searchExams({ status: 'PUBLISHED', page: 0, size: 50 }),
    enabled: createOpen,
  });

  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'session-picker'],
    queryFn: () => classroomsApi.searchClassrooms({ page: 0, size: 50 }),
    enabled: createOpen && form.scopeType !== 'PUBLIC' && form.scopeType !== 'ASSIGNED_USERS',
  });

  const coursesQuery = useQuery({
    queryKey: ['classroom-courses', 'session-picker', form.classroomId],
    queryFn: () => coursesApi.listCoursesByClassroom(form.classroomId),
    enabled:
      createOpen &&
      (form.scopeType === 'COURSE' || form.scopeType === 'LESSON') &&
      Boolean(form.classroomId),
  });

  const courseDetailQuery = useQuery({
    queryKey: ['course-detail', 'session-picker', form.courseId],
    queryFn: () => coursesApi.getCourse(form.courseId),
    enabled: createOpen && form.scopeType === 'LESSON' && Boolean(form.courseId),
  });

  const lessonOptions = (courseDetailQuery.data?.chapters ?? []).flatMap((ch) =>
    (ch.lessons ?? []).map((lesson) => ({
      id: lesson.id,
      label: `${ch.title} · ${lesson.title}`,
    })),
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.examId || !form.title.trim()) {
      toast.warning('Vui lòng chọn đề thi và nhập tên kỳ thi');
      return;
    }
    if (
      (form.scopeType === 'CLASSROOM' ||
        form.scopeType === 'COURSE' ||
        form.scopeType === 'LESSON') &&
      !form.classroomId
    ) {
      toast.warning('Vui lòng chọn lớp học');
      return;
    }
    if ((form.scopeType === 'COURSE' || form.scopeType === 'LESSON') && !form.courseId) {
      toast.warning('Vui lòng chọn khóa học');
      return;
    }
    if (form.scopeType === 'LESSON' && !form.lessonId) {
      toast.warning('Vui lòng chọn bài học');
      return;
    }
    setCreating(true);
    try {
      const created = await examSessionsApi.createSession({
        examId: form.examId,
        title: form.title.trim(),
        description: form.description.trim() || null,
        scopeType: form.scopeType,
        classroomId:
          form.scopeType !== 'PUBLIC' && form.scopeType !== 'ASSIGNED_USERS'
            ? form.classroomId || null
            : null,
        courseId:
          form.scopeType === 'COURSE' || form.scopeType === 'LESSON'
            ? form.courseId || null
            : null,
        lessonId: form.scopeType === 'LESSON' ? form.lessonId || null : null,
        openAt: form.openAt ? new Date(form.openAt).toISOString() : null,
        closeAt: form.closeAt ? new Date(form.closeAt).toISOString() : null,
        durationMinutes: Math.max(1, Number(form.durationMinutes) || 60),
        lateGraceSeconds: Math.max(0, Number(form.lateGraceSeconds) || 0),
        maxAttempts: Math.max(0, Number(form.maxAttempts) || 0),
        scoreAggregation: form.scoreAggregation,
        shuffleQuestions: form.shuffleQuestions,
        shuffleOptions: form.shuffleOptions,
        accessPassword: form.accessPassword.trim() || null,
        resultVisibilityPolicy: {
          when: form.resultWhen,
          showScore: form.showScore,
          showCorrectness: form.showCorrectness,
          showCorrectAnswer: form.showCorrectAnswer,
          showSolution: form.showSolution,
        },
        gradingPolicy: {
          multipleChoiceMode: form.multipleChoiceMode,
          trueFalseMultiMode: form.trueFalseMultiMode,
          dragAndDropMode: form.dragAndDropMode,
        },
      });
      setCreateOpen(false);
      toast.success(`Đã tạo kỳ thi ID ${created.numericId}`);
      await queryClient.invalidateQueries({ queryKey: ['exam-sessions'] });
      navigate(`/exam-sessions/${created.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">
          Kỳ thi & Kiểm tra
        </h1>
        {canCreate && (
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setCreateOpen(true)}
          >
            Tạo kỳ thi mới
          </Button>
        )}
      </div>

      <SearchFilterBar
        value={keyword}
        onChange={(val) => {
          setKeyword(val);
          setPage(0);
        }}
        placeholder="Tìm theo tên kỳ thi hoặc ID..."
        filterCount={[scopeFilter, statusFilter].filter(Boolean).length}
        onResetFilters={() => {
          setScopeFilter('');
          setStatusFilter('');
          setPage(0);
        }}
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              value={scopeFilter}
              onChange={(e) => {
                setScopeFilter(e.target.value as ExamSessionScopeType | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả phạm vi</option>
              <option value="PUBLIC">Công khai</option>
              <option value="CLASSROOM">Theo lớp học</option>
              <option value="COURSE">Theo khóa học</option>
              <option value="LESSON">Theo bài học</option>
              <option value="ASSIGNED_USERS">Giao đích danh</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ExamSessionStatus | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="PUBLISHED">Đang mở / Đã xuất bản</option>
              <option value="CLOSED">Đã đóng</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
          </div>
        }
      />

      <Card className="overflow-hidden">
        {sessionsQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : sessionsQuery.isError ? (
          <QueryErrorState
            error={sessionsQuery.error}
            onRetry={() => void sessionsQuery.refetch()}
          />
        ) : !sessionsQuery.data || sessionsQuery.data.items.length === 0 ? (
          <EmptyState
            title="Chưa có kỳ thi nào"
            icon={<ClipboardCheck className="h-7 w-7" strokeWidth={1.5} />}
          />
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>ID</TableHeaderCell>
                  <TableHeaderCell>Kỳ thi</TableHeaderCell>
                  <TableHeaderCell>Phạm vi</TableHeaderCell>
                  <TableHeaderCell>Lịch mở / đóng</TableHeaderCell>
                  <TableHeaderCell>Thời lượng / Lượt</TableHeaderCell>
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
                    <TableCell className="max-w-[260px]">
                      <div className="flex items-center gap-1.5 font-medium text-[#202124] truncate">
                        {s.passwordRequired && (
                          <Lock
                            className="h-3.5 w-3.5 shrink-0 text-[#5F6368]"
                            strokeWidth={1.75}
                          />
                        )}
                        <span className="truncate">{s.title}</span>
                      </div>
                      <div className="text-[11px] text-[#5F6368]">
                        {s.totalQuestions} câu
                        {s.totalPoints !== null ? ` · ${s.totalPoints} điểm` : ''}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge tone="neutral">{scopeLabel(s.scopeType)}</Badge>
                    </TableCell>
                    <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                      <div>Mở: {formatDateTime(s.openAt)}</div>
                      <div>Đóng: {formatDateTime(s.closeAt)}</div>
                    </TableCell>
                    <TableCell className="text-[12px] whitespace-nowrap">
                      <div>{s.durationMinutes} phút</div>
                      <div className="text-[#5F6368]">
                        {s.maxAttempts === 0
                          ? 'Không giới hạn lượt'
                          : `Tối đa ${s.maxAttempts} lượt`}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge tone={sessionTone(s.status)}>
                        {formatStatusLabel(s.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <ActionBar
                        actions={[
                          {
                            id: 'open',
                            label: canCreate ? 'Quản lý kỳ thi' : 'Vào thi',
                            icon: canCreate ? (
                              <Eye className="h-4 w-4" strokeWidth={1.75} />
                            ) : (
                              <Play className="h-4 w-4" strokeWidth={1.75} />
                            ),
                            onClick: () => navigate(`/exam-sessions/${s.id}`),
                            tone: 'primary',
                          },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={sessionsQuery.data.page}
              totalPages={sessionsQuery.data.totalPages}
              totalElements={sessionsQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Create session modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo kỳ thi mới"
        className="max-w-[780px]"
      >
        <form
          onSubmit={handleCreate}
          className="space-y-4 max-h-[75vh] overflow-y-auto pr-1"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Select
                label="Đề thi gốc (đã xuất bản)"
                required
                value={form.examId}
                onChange={(e) => setForm({ ...form, examId: e.target.value })}
              >
                <option value="">Chọn đề thi...</option>
                {(examsQuery.data?.items ?? []).map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    ID {ex.numericId} · {ex.title} ({ex.totalQuestions} câu)
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Tên kỳ thi / bài kiểm tra"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: Kiểm tra giữa kỳ 1 - Lớp 12A1"
              />
            </div>
            <Select
              label="Phạm vi tham gia"
              value={form.scopeType}
              onChange={(e) =>
                setForm({
                  ...form,
                  scopeType: e.target.value as ExamSessionScopeType,
                  courseId: '',
                  lessonId: '',
                })
              }
            >
              <option value="PUBLIC">Công khai</option>
              <option value="CLASSROOM">Theo lớp học</option>
              <option value="COURSE">Theo khóa học</option>
              <option value="LESSON">Theo bài học</option>
              <option value="ASSIGNED_USERS">Giao đích danh</option>
            </Select>
            {form.scopeType !== 'PUBLIC' &&
              form.scopeType !== 'ASSIGNED_USERS' && (
                <Select
                  label="Lớp học"
                  required
                  value={form.classroomId}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      classroomId: e.target.value,
                      courseId: '',
                      lessonId: '',
                    })
                  }
                >
                  <option value="">Chọn lớp học...</option>
                  {(classroomsQuery.data?.items ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      ID {c.numericId} · {c.name}
                    </option>
                  ))}
                </Select>
              )}
            {(form.scopeType === 'COURSE' || form.scopeType === 'LESSON') && (
              <Select
                label="Khóa học"
                required
                disabled={!form.classroomId}
                value={form.courseId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    courseId: e.target.value,
                    lessonId: '',
                  })
                }
              >
                <option value="">Chọn khóa học...</option>
                {(coursesQuery.data ?? []).map((course) => (
                  <option key={course.id} value={course.id}>
                    ID {course.numericId} · {course.title}
                  </option>
                ))}
              </Select>
            )}
            {form.scopeType === 'LESSON' && (
              <Select
                label="Bài học"
                required
                disabled={!form.courseId}
                value={form.lessonId}
                onChange={(e) => setForm({ ...form, lessonId: e.target.value })}
              >
                <option value="">Chọn bài học...</option>
                {lessonOptions.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>
                    {lesson.label}
                  </option>
                ))}
              </Select>
            )}
            <Input
              label="Thời gian mở đề"
              type="datetime-local"
              value={form.openAt}
              onChange={(e) => setForm({ ...form, openAt: e.target.value })}
            />
            <Input
              label="Thời gian đóng đề"
              type="datetime-local"
              value={form.closeAt}
              onChange={(e) => setForm({ ...form, closeAt: e.target.value })}
            />
            <Input
              label="Thời lượng làm bài (phút)"
              type="number"
              min="1"
              max="600"
              required
              value={form.durationMinutes}
              onChange={(e) =>
                setForm({ ...form, durationMinutes: e.target.value })
              }
            />
            <Input
              label="Ân hạn nộp trễ (giây)"
              type="number"
              min="0"
              max="600"
              value={form.lateGraceSeconds}
              onChange={(e) =>
                setForm({ ...form, lateGraceSeconds: e.target.value })
              }
            />
            <Input
              label="Số lượt tối đa (0 = không giới hạn)"
              type="number"
              min="0"
              max="100"
              value={form.maxAttempts}
              onChange={(e) =>
                setForm({ ...form, maxAttempts: e.target.value })
              }
            />
            <Select
              label="Quy tắc tổng hợp điểm"
              value={form.scoreAggregation}
              onChange={(e) =>
                setForm({
                  ...form,
                  scoreAggregation: e.target.value as ScoreAggregationPolicy,
                })
              }
            >
              <option value="HIGHEST">Điểm cao nhất</option>
              <option value="LATEST">Lượt gần nhất</option>
              <option value="FIRST">Lượt đầu tiên</option>
              <option value="AVERAGE">Trung bình các lượt</option>
            </Select>
            <Input
              label="Mật khẩu phòng thi (tùy chọn)"
              type="password"
              value={form.accessPassword}
              onChange={(e) =>
                setForm({ ...form, accessPassword: e.target.value })
              }
              placeholder="Để trống nếu không đặt"
            />
          </div>

          <Textarea
            label="Hướng dẫn / lưu ý trước giờ thi"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="flex flex-wrap items-center gap-4 text-[13px]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.shuffleQuestions}
                onChange={(e) =>
                  setForm({ ...form, shuffleQuestions: e.target.checked })
                }
              />
              Trộn câu hỏi
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.shuffleOptions}
                onChange={(e) =>
                  setForm({ ...form, shuffleOptions: e.target.checked })
                }
              />
              Trộn đáp án
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
            <div className="sm:col-span-2 text-[12px] font-semibold text-[#5F6368]">
              Chính sách công bố kết quả
            </div>
            <Select
              label="Thời điểm hiển thị"
              value={form.resultWhen}
              onChange={(e) =>
                setForm({
                  ...form,
                  resultWhen: e.target.value as ResultVisibilityWhen,
                })
              }
            >
              <option value="IMMEDIATELY">Ngay sau khi nộp</option>
              <option value="AFTER_GRADED">Sau khi chấm xong</option>
              <option value="AFTER_SESSION_CLOSE">Sau khi đóng kỳ thi</option>
              <option value="MANUAL_PUBLISH">Giáo viên công bố thủ công</option>
              <option value="NEVER">Không hiển thị</option>
            </Select>
            <div className="flex flex-wrap items-end gap-3 text-[12px] pb-1">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.showScore}
                  onChange={(e) =>
                    setForm({ ...form, showScore: e.target.checked })
                  }
                />
                Điểm
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.showCorrectness}
                  onChange={(e) =>
                    setForm({ ...form, showCorrectness: e.target.checked })
                  }
                />
                Đúng/sai
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.showCorrectAnswer}
                  onChange={(e) =>
                    setForm({ ...form, showCorrectAnswer: e.target.checked })
                  }
                />
                Đáp án đúng
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.showSolution}
                  onChange={(e) =>
                    setForm({ ...form, showSolution: e.target.checked })
                  }
                />
                Lời giải
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
            <div className="sm:col-span-3 text-[12px] font-semibold text-[#5F6368]">
              Chính sách chấm tự động
            </div>
            <Select
              label="Nhiều lựa chọn"
              value={form.multipleChoiceMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  multipleChoiceMode: e.target
                    .value as MultipleChoiceGradingMode,
                })
              }
            >
              <option value="EXACT_MATCH">Đúng tuyệt đối</option>
              <option value="PARTIAL_PENALTY">Điểm từng phần</option>
            </Select>
            <Select
              label="Đúng/Sai nhiều ý"
              value={form.trueFalseMultiMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  trueFalseMultiMode: e.target
                    .value as TrueFalseMultiGradingMode,
                })
              }
            >
              <option value="MOET_2025">MOET 2025</option>
              <option value="EQUAL_SPLIT">Chia đều</option>
            </Select>
            <Select
              label="Kéo thả"
              value={form.dragAndDropMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  dragAndDropMode: e.target.value as DragAndDropGradingMode,
                })
              }
            >
              <option value="EXACT_MATCH">Đúng tuyệt đối</option>
              <option value="PROPORTIONAL">Theo tỷ lệ</option>
            </Select>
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
              Tạo kỳ thi (Nháp)
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
