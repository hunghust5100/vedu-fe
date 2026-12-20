import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  CheckSquare,
  ClipboardCheck,
  Copy,
  FileText,
  FileUp,
  GraduationCap,
  Grid3x3,
  HelpCircle,
  History,
  MessageSquare,
  Plus,
  Tags,
} from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { attemptsApi } from '@/api/attempts.api';
import { classroomsApi } from '@/api/classrooms.api';
import { examSessionsApi } from '@/api/examSessions.api';
import { gradingApi } from '@/api/grading.api';
import { overviewApi, type ExamSummaryItem } from '@/api/overview.api';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import { formatDateTime, formatStatusLabel } from '@/lib/format';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';

function statusTone(status: ExamSummaryItem['status']): BadgeTone {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'DRAFT':
      return 'blue';
    case 'ARCHIVED':
      return 'neutral';
  }
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'ADMIN';
  const canAuthor = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  // Teacher/Admin queries
  const examsQuery = useQuery({
    queryKey: ['overview', 'recent-exams'],
    queryFn: () => overviewApi.getRecentExams(8),
    enabled: canAuthor,
  });

  const questionsQuery = useQuery({
    queryKey: ['overview', 'questions-total'],
    queryFn: () => overviewApi.getQuestionTotal(),
    enabled: canAuthor,
  });

  const topicsQuery = useQuery({
    queryKey: ['overview', 'topics-total'],
    queryFn: () => overviewApi.getTopicTotal(),
    enabled: canAuthor,
  });

  const inboxQuery = useQuery({
    queryKey: ['overview', 'inbox-unresolved'],
    queryFn: () => overviewApi.getInboxUnresolved(),
    enabled: canAuthor,
  });

  const gradingQuery = useQuery({
    queryKey: ['overview', 'grading-count', user?.id],
    queryFn: () =>
      gradingApi.listGradingQueue({
        status: 'PENDING_MANUAL_GRADING',
        page: 0,
        size: 1,
      }),
    enabled: canAuthor,
  });

  const outboxQuery = useQuery({
    queryKey: ['overview', 'outbox-stats'],
    queryFn: () => overviewApi.getOutboxStats(),
    enabled: isAdmin,
  });

  // Student queries
  const studentClassesQuery = useQuery({
    queryKey: ['overview', 'student-classes'],
    queryFn: () => classroomsApi.searchClassrooms({ page: 0, size: 1 }),
    enabled: !canAuthor,
  });

  const studentSessionsQuery = useQuery({
    queryKey: ['overview', 'student-sessions'],
    queryFn: () => examSessionsApi.searchSessions({ page: 0, size: 1 }),
    enabled: !canAuthor,
  });

  const studentSummaryQuery = useQuery({
    queryKey: ['analytics', 'my-summary'],
    queryFn: () => analyticsApi.getMySummary(),
    enabled: !canAuthor,
  });

  const studentAttemptsQuery = useQuery({
    queryKey: ['my-attempts', 'dashboard'],
    queryFn: () => attemptsApi.listMyAttempts({ page: 0, size: 6 }),
    enabled: !canAuthor,
  });

  const handleCopyNumber = async (numericId: number) => {
    try {
      await navigator.clipboard.writeText(`#${numericId}`);
    } catch {
      // ignore
    }
    toast.info(`Đã sao chép #${numericId}`);
  };

  if (!canAuthor) {
    const weakTopics = [...(studentSummaryQuery.data?.byTopic ?? [])]
      .sort((a, b) => a.accuracyPercent - b.accuracyPercent)
      .slice(0, 5);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[20px] font-semibold text-[#202124]">
            Tổng quan học tập
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              icon={<GraduationCap className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate('/classrooms')}
            >
              Lớp học của tôi
            </Button>
            <Button
              variant="primary"
              icon={<ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate('/exam-sessions')}
            >
              Vào kỳ thi
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card
            className="p-4 cursor-pointer hover:border-[#1A73E8]"
            onClick={() => navigate('/classrooms')}
          >
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Lớp học đang tham gia</span>
              <GraduationCap className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
              {studentClassesQuery.isLoading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                studentClassesQuery.data?.totalElements ?? 0
              )}
            </div>
          </Card>

          <Card
            className="p-4 cursor-pointer hover:border-[#1A73E8]"
            onClick={() => navigate('/exam-sessions')}
          >
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Kỳ thi khả dụng</span>
              <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
              {studentSessionsQuery.isLoading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                studentSessionsQuery.data?.totalElements ?? 0
              )}
            </div>
          </Card>

          <Card
            className="p-4 cursor-pointer hover:border-[#1A73E8]"
            onClick={() => navigate('/my-attempts')}
          >
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Lượt đã hoàn thành</span>
              <History className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
              {studentSummaryQuery.isLoading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                studentSummaryQuery.data?.totalCompletedAttempts ?? 0
              )}
            </div>
          </Card>

          <Card
            className="p-4 border-[#AECBFA] bg-[#E8F0FE]/30 cursor-pointer hover:border-[#1A73E8]"
            onClick={() => navigate('/analytics/me')}
          >
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Điểm trung bình</span>
              <BarChart3 className="h-4 w-4 text-[#1A73E8]" strokeWidth={1.75} />
            </div>
            <div className="mt-2 text-[22px] font-bold tabular-nums text-[#1A73E8]">
              {studentSummaryQuery.isLoading ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                `${Number(studentSummaryQuery.data?.averageScorePercent ?? 0).toFixed(1)}%`
              )}
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader
              title="Chuyên đề cần ôn tập"
              action={
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate('/analytics/me')}
                >
                  Chi tiết
                </Button>
              }
            />
            <div className="p-4 space-y-3">
              {studentSummaryQuery.isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : weakTopics.length === 0 ? (
                <EmptyState title="Làm bài luyện tập để xem phân tích điểm yếu" />
              ) : (
                weakTopics.map((t, idx) => (
                  <div key={t.topicId || idx} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="truncate font-medium text-[#202124]">
                        {t.fullPath || t.topicName}
                      </span>
                      <span className="shrink-0 text-[12px] tabular-nums text-[#5F6368]">
                        {t.accuracyPercent.toFixed(1)}% ({t.correctQuestions}/
                        {t.totalQuestions})
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8EAED]">
                      <div
                        className={`h-full ${
                          t.accuracyPercent >= 75
                            ? 'bg-[#137333]'
                            : t.accuracyPercent >= 50
                              ? 'bg-[#F29900]'
                              : 'bg-[#C5221F]'
                        }`}
                        style={{ width: `${Math.min(100, t.accuracyPercent)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Lượt làm bài gần đây"
              action={
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate('/my-attempts')}
                >
                  Tất cả
                </Button>
              }
            />
            {studentAttemptsQuery.isLoading ? (
              <div className="p-4">
                <Skeleton className="h-32 w-full" />
              </div>
            ) : !studentAttemptsQuery.data ||
              studentAttemptsQuery.data.items.length === 0 ? (
              <EmptyState title="Bạn chưa có lượt làm bài nào" />
            ) : (
              <TableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Đề / Kỳ thi</TableHeaderCell>
                    <TableHeaderCell>Điểm</TableHeaderCell>
                    <TableHeaderCell>Trạng thái</TableHeaderCell>
                    <TableHeaderCell className="text-right">Xem</TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {studentAttemptsQuery.data.items.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="max-w-[200px] truncate font-medium">
                        {a.examTitle}
                      </TableCell>
                      <TableCell className="tabular-nums text-[12px]">
                        {a.totalScore !== null
                          ? `${a.totalScore}/${a.maxScore}`
                          : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge tone="neutral">
                          {formatStatusLabel(a.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() =>
                            navigate(
                              a.status === 'IN_PROGRESS'
                                ? `/attempts/${a.id}/take`
                                : `/attempts/${a.id}/result`,
                            )
                          }
                        >
                          {a.status === 'IN_PROGRESS' ? 'Làm tiếp' : 'Xem'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </TableContainer>
            )}
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Tổng quan</h1>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            icon={<Grid3x3 className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/exam-matrices')}
          >
            Ma trận đề
          </Button>
          <Button
            variant="secondary"
            size="md"
            icon={<ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/exam-sessions')}
          >
            Tổ chức thi
          </Button>
          <Button
            variant="soft"
            size="md"
            icon={<FileUp className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/exams?uploadPdf=1')}
          >
            Tải PDF lên
          </Button>
          <Button
            variant="primary"
            size="md"
            icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/exams?create=1')}
          >
            Tạo đề thi
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          className="p-4 cursor-pointer hover:border-[#1A73E8]"
          onClick={() => navigate('/exams')}
        >
          <div className="flex items-center justify-between text-[#5F6368]">
            <span className="text-[12px] font-medium">Đề thi</span>
            <FileText className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
            {examsQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              examsQuery.data?.totalElements ?? 0
            )}
          </div>
        </Card>

        <Card
          className="p-4 cursor-pointer hover:border-[#1A73E8]"
          onClick={() => navigate('/questions')}
        >
          <div className="flex items-center justify-between text-[#5F6368]">
            <span className="text-[12px] font-medium">Câu hỏi</span>
            <HelpCircle className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
            {questionsQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              questionsQuery.data ?? 0
            )}
          </div>
        </Card>

        <Card
          className="p-4 cursor-pointer hover:border-[#1A73E8]"
          onClick={() => navigate('/grading')}
        >
          <div className="flex items-center justify-between text-[#5F6368]">
            <span className="text-[12px] font-medium">Chờ chấm tự luận</span>
            <CheckSquare className="h-4 w-4 text-[#B06000]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
            {gradingQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              gradingQuery.data?.totalElements ?? 0
            )}
          </div>
        </Card>

        {isAdmin ? (
          <Card
            className="p-4 cursor-pointer hover:border-[#1A73E8]"
            onClick={() => navigate('/admin/outbox')}
          >
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Outbox chờ / lỗi</span>
              <Activity className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-2 flex items-baseline gap-2 text-[22px] font-semibold tabular-nums text-[#202124]">
              {outboxQuery.isLoading ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <>
                  <span>{outboxQuery.data?.pending ?? 0}</span>
                  {(outboxQuery.data?.dead ?? 0) > 0 && (
                    <Badge tone="danger">{outboxQuery.data?.dead} lỗi</Badge>
                  )}
                </>
              )}
            </div>
          </Card>
        ) : (
          <Card
            className="p-4 cursor-pointer hover:border-[#1A73E8]"
            onClick={() => navigate('/inbox')}
          >
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Hỏi đáp chưa giải</span>
              <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
              {inboxQuery.isLoading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                inboxQuery.data?.totalElements ?? 0
              )}
            </div>
          </Card>
        )}
      </div>

      {isAdmin && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card
            className="p-4 cursor-pointer hover:border-[#1A73E8] flex items-center justify-between"
            onClick={() => navigate('/admin/topics')}
          >
            <div className="flex items-center gap-3">
              <Tags className="h-5 w-5 text-[#1A73E8]" strokeWidth={1.75} />
              <div>
                <div className="text-[13px] font-medium text-[#202124]">
                  Tổng số Topic
                </div>
                <div className="text-[12px] text-[#5F6368]">
                  Quản lý danh mục chuyên đề phân cấp
                </div>
              </div>
            </div>
            <div className="text-[20px] font-semibold tabular-nums">
              {topicsQuery.data ?? 0}
            </div>
          </Card>
          <Card
            className="p-4 cursor-pointer hover:border-[#1A73E8] flex items-center justify-between"
            onClick={() => navigate('/inbox')}
          >
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-[#1A73E8]" strokeWidth={1.75} />
              <div>
                <div className="text-[13px] font-medium text-[#202124]">
                  Hỏi đáp chưa giải đáp
                </div>
                <div className="text-[12px] text-[#5F6368]">
                  Hộp thư câu hỏi từ học sinh
                </div>
              </div>
            </div>
            <div className="text-[20px] font-semibold tabular-nums">
              {inboxQuery.data?.totalElements ?? 0}
            </div>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader
          title="Đề thi gần đây"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/exams')}
            >
              Tất cả
            </Button>
          }
        />

        {examsQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : !examsQuery.data || examsQuery.data.items.length === 0 ? (
          <EmptyState title="Chưa có đề thi" />
        ) : (
          <TableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Mã</TableHeaderCell>
                <TableHeaderCell>Tiêu đề</TableHeaderCell>
                <TableHeaderCell>Môn</TableHeaderCell>
                <TableHeaderCell>Số câu</TableHeaderCell>
                <TableHeaderCell>Trạng thái</TableHeaderCell>
                <TableHeaderCell>Cập nhật</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {examsQuery.data.items.map((exam) => (
                <TableRow
                  key={exam.id}
                  onClick={() => navigate(`/exams/${exam.id}`)}
                >
                  <TableCell>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCopyNumber(exam.numericId);
                      }}
                      className="inline-flex items-center gap-1 rounded-[4px] bg-[#F1F3F4] px-1.5 py-0.5 font-mono text-[12px] text-[#202124] hover:bg-[#E8F0FE] hover:text-[#1A73E8] cursor-pointer"
                    >
                      #{exam.numericId}
                      <Copy className="h-3 w-3" strokeWidth={1.75} />
                    </button>
                  </TableCell>
                  <TableCell className="font-medium max-w-[340px] truncate">
                    {exam.title}
                  </TableCell>
                  <TableCell className="text-[#5F6368]">
                    {exam.subject || '—'}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {exam.totalQuestions}
                  </TableCell>
                  <TableCell>
                    <Badge tone={statusTone(exam.status)}>
                      {formatStatusLabel(exam.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-[#5F6368] whitespace-nowrap">
                    {formatDateTime(exam.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </TableContainer>
        )}
      </Card>
    </div>
  );
}
