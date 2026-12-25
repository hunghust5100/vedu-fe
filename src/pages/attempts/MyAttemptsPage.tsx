import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, History, Play } from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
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
import type { AttemptMode, AttemptStatus } from '@/types/attempt';

function attemptTone(status: AttemptStatus): BadgeTone {
  switch (status) {
    case 'IN_PROGRESS':
      return 'blue';
    case 'GRADED':
    case 'AUTO_GRADED':
      return 'success';
    case 'PENDING_MANUAL_GRADING':
      return 'warning';
    case 'CANCELLED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function MyAttemptsPage() {
  const navigate = useNavigate();
  const [modeFilter, setModeFilter] = useState<AttemptMode | ''>('');
  const [statusFilter, setStatusFilter] = useState<AttemptStatus | ''>('');
  const [page, setPage] = useState(0);

  const query = useQuery({
    queryKey: ['my-attempts', modeFilter, statusFilter, page],
    queryFn: () =>
      attemptsApi.listMyAttempts({
        mode: modeFilter,
        status: statusFilter,
        page,
        size: 15,
      }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">
          Lịch sử làm bài
        </h1>
      </div>

      <SearchFilterBar
        value=""
        onChange={() => {}}
        hideSearch
        defaultFiltersOpen
        filterCount={[modeFilter, statusFilter].filter(Boolean).length}
        onResetFilters={() => {
          setModeFilter('');
          setStatusFilter('');
          setPage(0);
        }}
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[520px]">
            <Select
              value={modeFilter}
              onChange={(e) => {
                setModeFilter(e.target.value as AttemptMode | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả chế độ</option>
              <option value="EXAM_SESSION">Thi chính thức</option>
              <option value="PRACTICE">Luyện tập</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as AttemptStatus | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="IN_PROGRESS">Đang làm</option>
              <option value="SUBMITTED">Đã nộp</option>
              <option value="AUTO_GRADED">Đã tự chấm</option>
              <option value="PENDING_MANUAL_GRADING">Chờ chấm tự luận</option>
              <option value="GRADED">Đã chấm</option>
            </Select>
          </div>
        }
      />

      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : query.isError ? (
          <QueryErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : !query.data || query.data.items.length === 0 ? (
          <EmptyState
            title="Bạn chưa có lượt làm bài nào"
            icon={<History className="h-7 w-7" strokeWidth={1.5} />}
          />
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>ID</TableHeaderCell>
                  <TableHeaderCell>Đề thi / Kỳ thi</TableHeaderCell>
                  <TableHeaderCell>Chế độ</TableHeaderCell>
                  <TableHeaderCell>Lượt</TableHeaderCell>
                  <TableHeaderCell>Điểm</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Bắt đầu lúc</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {query.data.items.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-mono text-[12px]">
                      {a.numericId}
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate font-medium text-[#202124]">
                      {a.examTitle}
                    </TableCell>
                    <TableCell>
                      <Badge tone={a.mode === 'PRACTICE' ? 'blue' : 'warning'}>
                        {a.mode === 'PRACTICE' ? 'Luyện tập' : 'Thi chính thức'}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {a.attemptNumber}
                    </TableCell>
                    <TableCell className="tabular-nums font-medium">
                      {a.totalScore !== null ? `${a.totalScore} / ${a.maxScore}` : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge tone={attemptTone(a.status)}>
                        {formatStatusLabel(a.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                      {formatDateTime(a.startedAt)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <ActionBar
                        actions={[
                          a.status === 'IN_PROGRESS'
                            ? {
                                id: 'continue',
                                label: 'Tiếp tục làm bài',
                                icon: <Play className="h-4 w-4" strokeWidth={1.75} />,
                                onClick: () => navigate(`/attempts/${a.id}/take`),
                                tone: 'primary',
                              }
                            : {
                                id: 'result',
                                label: 'Xem kết quả',
                                icon: <Eye className="h-4 w-4" strokeWidth={1.75} />,
                                onClick: () => navigate(`/attempts/${a.id}/result`),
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
              page={query.data.page}
              totalPages={query.data.totalPages}
              totalElements={query.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
