import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Copy,
  FileText,
  FileUp,
  HelpCircle,
  MessageSquare,
  Plus,
  Tags,
} from 'lucide-react';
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

  const examsQuery = useQuery({
    queryKey: ['overview', 'recent-exams'],
    queryFn: () => overviewApi.getRecentExams(8),
  });

  const questionsQuery = useQuery({
    queryKey: ['overview', 'questions-total'],
    queryFn: () => overviewApi.getQuestionTotal(),
    enabled: canAuthor,
  });

  const topicsQuery = useQuery({
    queryKey: ['overview', 'topics-total'],
    queryFn: () => overviewApi.getTopicTotal(),
  });

  const inboxQuery = useQuery({
    queryKey: ['overview', 'inbox-unresolved'],
    queryFn: () => overviewApi.getInboxUnresolved(),
    enabled: canAuthor,
  });

  const outboxQuery = useQuery({
    queryKey: ['overview', 'outbox-stats'],
    queryFn: () => overviewApi.getOutboxStats(),
    enabled: isAdmin,
  });

  const handleCopyNumber = async (numericId: number) => {
    try {
      await navigator.clipboard.writeText(`#${numericId}`);
    } catch {
      // clipboard fallback ignored in headless context
    }
    toast.info(`Đã sao chép #${numericId}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Tổng quan</h1>

        {canAuthor && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={<HelpCircle className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate('/questions')}
            >
              Tạo câu hỏi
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
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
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

        {canAuthor ? (
          <Card className="p-4">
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
        ) : (
          <Card className="p-4">
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Trạng thái</span>
              <FileText className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-2">
              <Badge tone="blue">Học sinh</Badge>
            </div>
          </Card>
        )}

        <Card className="p-4">
          <div className="flex items-center justify-between text-[#5F6368]">
            <span className="text-[12px] font-medium">Topic</span>
            <Tags className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-[22px] font-semibold tabular-nums text-[#202124]">
            {topicsQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              topicsQuery.data ?? 0
            )}
          </div>
        </Card>

        {isAdmin ? (
          <Card className="p-4">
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
        ) : canAuthor ? (
          <Card className="p-4">
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Chưa giải đáp</span>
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
        ) : (
          <Card className="p-4">
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Hỏi đáp</span>
              <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-2 text-[14px] font-medium text-[#1A73E8]">
              <button
                type="button"
                onClick={() => navigate('/exams')}
                className="cursor-pointer hover:underline"
              >
                Xem đề thi
              </button>
            </div>
          </Card>
        )}
      </div>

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
                        handleCopyNumber(exam.numericId);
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

      <Card>
        <CardHeader title="Thông báo hành vi" />
        <div className="p-4 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast.success('Đã lưu thay đổi', { actionLabel: 'Hoàn tác', onAction: () => toast.info('Đã hoàn tác') })
            }
          >
            Thành công
          </Button>
          <Button
            size="sm"
            variant="soft"
            onClick={() => toast.info('Đã đồng bộ cấu hình AI')}
          >
            Thông báo
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => toast.warning('Phiên làm việc sắp hết hạn')}
          >
            Cảnh báo
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => toast.error('Không thể xóa topic đang dùng')}
          >
            Lỗi
          </Button>
        </div>
      </Card>
    </div>
  );
}
