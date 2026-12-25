import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckSquare } from 'lucide-react';
import { classroomsApi } from '@/api/classrooms.api';
import { examSessionsApi } from '@/api/examSessions.api';
import { gradingApi } from '@/api/grading.api';
import { ActionBar } from '@/components/ui/ActionBar';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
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
import { formatDateTime, formatStatusLabel } from '@/lib/format';
import type { AttemptStatus } from '@/types/attempt';

function statusTone(status: AttemptStatus): BadgeTone {
  switch (status) {
    case 'PENDING_MANUAL_GRADING':
      return 'warning';
    case 'GRADED':
    case 'AUTO_GRADED':
      return 'success';
    default:
      return 'neutral';
  }
}

export function GradingQueuePage() {
  const navigate = useNavigate();

  const [classroomId, setClassroomId] = useState('');
  const [examSessionId, setExamSessionId] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttemptStatus | ''>(
    'PENDING_MANUAL_GRADING',
  );
  const [page, setPage] = useState(0);

  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'grading-filter'],
    queryFn: () => classroomsApi.searchClassrooms({ page: 0, size: 50 }),
  });

  const sessionsQuery = useQuery({
    queryKey: ['exam-sessions', 'grading-filter', classroomId],
    queryFn: () =>
      examSessionsApi.searchSessions({
        classroomId: classroomId || undefined,
        page: 0,
        size: 50,
      }),
  });

  const queueQuery = useQuery({
    queryKey: ['grading-queue', classroomId, examSessionId, statusFilter, page],
    queryFn: () =>
      gradingApi.listGradingQueue({
        classroomId: classroomId || undefined,
        examSessionId: examSessionId || undefined,
        status: statusFilter,
        page,
        size: 15,
      }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">
          Hàng đợi chấm bài
        </h1>
      </div>

      <SearchFilterBar
        value=""
        onChange={() => {}}
        hideSearch
        defaultFiltersOpen
        filterCount={[
          classroomId,
          examSessionId,
          statusFilter !== 'PENDING_MANUAL_GRADING' ? statusFilter : '',
        ].filter(Boolean).length}
        onResetFilters={() => {
          setClassroomId('');
          setExamSessionId('');
          setStatusFilter('PENDING_MANUAL_GRADING');
          setPage(0);
        }}
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              value={classroomId}
              onChange={(e) => {
                setClassroomId(e.target.value);
                setExamSessionId('');
                setPage(0);
              }}
            >
              <option value="">Tất cả lớp học</option>
              {(classroomsQuery.data?.items ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  ID {c.numericId} · {c.name}
                </option>
              ))}
            </Select>
            <Select
              value={examSessionId}
              onChange={(e) => {
                setExamSessionId(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Tất cả kỳ thi</option>
              {(sessionsQuery.data?.items ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  ID {s.numericId} · {s.title}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as AttemptStatus);
                setPage(0);
              }}
            >
              <option value="PENDING_MANUAL_GRADING">Chờ chấm tự luận</option>
              <option value="GRADED">Đã chấm xong</option>
              <option value="AUTO_GRADED">Đã tự chấm</option>
              <option value="SUBMITTED">Đã nộp</option>
            </Select>
          </div>
        }
      />

      <Card className="overflow-hidden">
        {queueQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : queueQuery.isError ? (
          <QueryErrorState
            error={queueQuery.error}
            onRetry={() => void queueQuery.refetch()}
          />
        ) : !queueQuery.data || queueQuery.data.items.length === 0 ? (
          <EmptyState
            title="Không có bài nộp nào trong hàng đợi"
            icon={<CheckSquare className="h-7 w-7" strokeWidth={1.5} />}
          />
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>ID</TableHeaderCell>
                  <TableHeaderCell>Kỳ thi</TableHeaderCell>
                  <TableHeaderCell>Học sinh</TableHeaderCell>
                  <TableHeaderCell>Lượt</TableHeaderCell>
                  <TableHeaderCell>Điểm (Tự động / Tự luận / Tổng)</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Nộp lúc</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {queueQuery.data.items.map((item) => (
                  <TableRow
                    key={item.attemptId}
                    onClick={() => navigate(`/grading/attempts/${item.attemptId}`)}
                  >
                    <TableCell className="font-mono text-[12px]">
                      {item.numericId}
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate font-medium text-[#202124]">
                      {item.sessionTitle}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-[#202124]">
                        {item.studentFullName}
                      </div>
                      <div className="font-mono text-[11px] text-[#5F6368]">
                        @{item.studentUsername}
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {item.attemptNumber}
                    </TableCell>
                    <TableCell className="text-[12px] tabular-nums whitespace-nowrap">
                      <span className="text-[#5F6368]">
                        {item.autoScore ?? '—'} / {item.manualScore ?? '—'} /{' '}
                      </span>
                      <span className="font-semibold text-[#202124]">
                        {item.totalScore ?? '—'} ({item.maxScore})
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge tone={statusTone(item.status)}>
                        {formatStatusLabel(item.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                      {formatDateTime(item.submittedAt)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <ActionBar
                        actions={[
                          {
                            id: 'grade',
                            label: 'Chấm bài',
                            icon: <CheckSquare className="h-4 w-4" strokeWidth={1.75} />,
                            onClick: () =>
                              navigate(`/grading/attempts/${item.attemptId}`),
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
              page={queueQuery.data.page}
              totalPages={queueQuery.data.totalPages}
              totalElements={queueQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
