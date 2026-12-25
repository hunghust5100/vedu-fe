import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import { formatDateTime } from '@/lib/format';

function barColor(pct: number): string {
  if (pct >= 75) return 'bg-[#137333]';
  if (pct >= 50) return 'bg-[#F29900]';
  return 'bg-[#C5221F]';
}

export function StudentAnalyticsPage() {
  const navigate = useNavigate();

  const query = useQuery({
    queryKey: ['analytics', 'my-summary'],
    queryFn: () => analyticsApi.getMySummary(),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;
  if (!data) {
    return <EmptyState title="Chưa có dữ liệu thống kê" />;
  }

  const sortedTopics = [...data.byTopic].sort(
    (a, b) => a.accuracyPercent - b.accuracyPercent,
  );

  return (
    <div className="space-y-5">
      <h1 className="text-[20px] font-semibold text-[#202124]">
        Thống kê học tập của tôi
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-[12px] text-[#5F6368]">Lượt đã hoàn thành</div>
          <div className="mt-1 text-[24px] font-semibold tabular-nums text-[#202124]">
            {data.totalCompletedAttempts}
          </div>
        </Card>
        <Card className="p-4 border-[#AECBFA] bg-[#E8F0FE]/30">
          <div className="text-[12px] text-[#5F6368]">Điểm trung bình</div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-[#1A73E8]">
            {Number(data.averageScorePercent ?? 0).toFixed(1)}%
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[12px] text-[#5F6368]">Chuyên đề đã luyện</div>
          <div className="mt-1 text-[24px] font-semibold tabular-nums text-[#202124]">
            {data.byTopic.length}
          </div>
        </Card>
      </div>

      {/* By Difficulty */}
      <Card>
        <CardHeader title="Độ chính xác theo mức độ nhận thức" />
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {data.byDifficulty.length === 0 ? (
            <p className="text-[13px] text-[#5F6368]">Chưa có dữ liệu.</p>
          ) : (
            data.byDifficulty.map((d) => (
              <div
                key={d.difficultyLevel}
                className="rounded-[6px] border border-[#DADCE0] p-3 space-y-2"
              >
                <div className="text-[12px] font-medium text-[#202124]">
                  {d.label}
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[18px] font-semibold tabular-nums">
                    {d.accuracyPercent.toFixed(1)}%
                  </span>
                  <span className="text-[11px] text-[#5F6368] tabular-nums">
                    {d.correctQuestions}/{d.totalQuestions} câu
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8EAED]">
                  <div
                    className={`h-full ${barColor(d.accuracyPercent)}`}
                    style={{ width: `${Math.min(100, d.accuracyPercent)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* By Topic */}
      <Card>
        <CardHeader title="Điểm mạnh / yếu theo chuyên đề (ưu tiên cần ôn)" />
        <div className="p-4 space-y-3">
          {sortedTopics.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu theo chuyên đề"
              icon={<BarChart3 className="h-7 w-7" strokeWidth={1.5} />}
            />
          ) : (
            sortedTopics.map((t, idx) => (
              <div key={t.topicId || idx} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="font-medium text-[#202124]">
                    {t.fullPath || t.topicName || 'Chưa phân chuyên đề'}
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-[12px] text-[#5F6368]">
                      {t.correctQuestions}/{t.totalQuestions} đúng
                    </span>
                    <Badge
                      tone={
                        t.accuracyPercent >= 75
                          ? 'success'
                          : t.accuracyPercent >= 50
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {t.accuracyPercent.toFixed(1)}%
                    </Badge>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8EAED]">
                  <div
                    className={`h-full ${barColor(t.accuracyPercent)}`}
                    style={{ width: `${Math.min(100, t.accuracyPercent)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Recent trend */}
      <Card className="overflow-hidden">
        <CardHeader title="Xu hướng 10 lượt làm bài gần nhất" />
        {data.recentTrend.length === 0 ? (
          <div className="p-4 text-[13px] text-[#5F6368]">Chưa có dữ liệu.</div>
        ) : (
          <TableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Bài làm</TableHeaderCell>
                <TableHeaderCell>Điểm</TableHeaderCell>
                <TableHeaderCell>Tỷ lệ</TableHeaderCell>
                <TableHeaderCell>Nộp lúc</TableHeaderCell>
                <TableHeaderCell className="text-right">Chi tiết</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {data.recentTrend.map((r) => (
                <TableRow key={r.attemptId}>
                  <TableCell className="font-medium text-[#202124] max-w-[280px] truncate">
                    {r.title}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {r.totalScore ?? '—'} / {r.maxScore}
                  </TableCell>
                  <TableCell className="min-w-[160px]">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EAED]">
                        <div
                          className={`h-full ${barColor(r.scorePercent)}`}
                          style={{ width: `${Math.min(100, r.scorePercent)}%` }}
                        />
                      </div>
                      <span className="text-[12px] tabular-nums w-12 text-right">
                        {r.scorePercent.toFixed(1)}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                    {formatDateTime(r.submittedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={() => navigate(`/attempts/${r.attemptId}/result`)}
                    >
                      Xem
                    </Button>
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
