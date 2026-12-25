import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
import { StartPracticeModal } from '@/components/attempts/StartPracticeModal';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  formatCorrectAnswerText,
  formatStudentResponseText,
} from '@/lib/attemptFormat';
import {
  formatDateTime,
  formatQuestionType,
  formatStatusLabel,
} from '@/lib/format';
import type { AppApiError } from '@/types/api';

function formatSeconds(sec?: number | null): string {
  if (sec === null || sec === undefined) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} phút ${s} giây`;
}

export function AttemptResultPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [retryOpen, setRetryOpen] = useState(false);

  const resultQuery = useQuery({
    queryKey: ['attempt-result', id],
    queryFn: () => attemptsApi.getAttemptResult(id),
    enabled: Boolean(id),
    retry: (count, err) => {
      const apiErr = err as AppApiError;
      if (apiErr?.code === 'GRADING_RESULT_HIDDEN' || apiErr?.status === 403) {
        return false;
      }
      return count < 1;
    },
  });

  if (resultQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (resultQuery.isError) {
    const apiErr = resultQuery.error as AppApiError;
    const isHidden = apiErr?.code === 'GRADING_RESULT_HIDDEN';
    return (
      <Card className="p-8 text-center space-y-3">
        {isHidden && (
          <Lock
            className="mx-auto h-10 w-10 text-[#B06000]"
            strokeWidth={1.75}
          />
        )}
        <h2 className="text-[18px] font-semibold text-[#202124]">
          {isHidden
            ? 'Kết quả kỳ thi chưa được công bố'
            : 'Không thể xem kết quả'}
        </h2>
        <p className="text-[13px] text-[#5F6368]">{apiErr?.message}</p>
        <Button variant="secondary" onClick={() => navigate('/my-attempts')}>
          Về lịch sử làm bài
        </Button>
      </Card>
    );
  }

  const result = resultQuery.data;
  if (!result) {
    return <EmptyState title="Không tìm thấy kết quả bài làm" />;
  }

  const correctCount = result.answers.filter((a) => a.correct === true).length;
  const wrongCount = result.answers.filter((a) => a.correct === false).length;
  const hasCorrectness = result.answers.some(
    (a) => a.correct !== null && a.correct !== undefined,
  );
  const pendingCount = result.answers.filter(
    (a) => a.gradingStatus === 'PENDING_MANUAL',
  ).length;
  const canRetryWrong = result.mode === 'PRACTICE' && wrongCount > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/my-attempts')}
          >
            Lịch sử làm bài
          </Button>
          <Badge tone="neutral" className="font-mono">
            ID {result.numericId}
          </Badge>
          <Badge tone={result.mode === 'PRACTICE' ? 'blue' : 'warning'}>
            {result.mode === 'PRACTICE' ? 'Luyện tập' : 'Thi chính thức'}
          </Badge>
          <Badge tone="success">{formatStatusLabel(result.gradingStatus)}</Badge>
        </div>

        {canRetryWrong && (
          <Button
            variant="primary"
            icon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setRetryOpen(true)}
          >
            Làm lại {wrongCount} câu sai
          </Button>
        )}
      </div>

      <div>
        <h1 className="text-[22px] font-semibold text-[#202124]">
          {result.title}
        </h1>
        <p className="text-[13px] text-[#5F6368]">
          Lượt {result.attemptNumber} · Nộp lúc{' '}
          {formatDateTime(result.submittedAt)} · Thời gian làm:{' '}
          {formatSeconds(result.durationSeconds)}
        </p>
      </div>

      {/* KPI Score summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-4 col-span-2 lg:col-span-1 border-[#AECBFA] bg-[#E8F0FE]/30">
          <div className="text-[12px] text-[#5F6368]">Tổng điểm</div>
          <div className="mt-1 text-[24px] font-bold tabular-nums text-[#1A73E8]">
            {result.scoreVisible && result.totalScore !== null
              ? `${result.totalScore} / ${result.maxScore}`
              : 'Ẩn'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[12px] text-[#5F6368]">Điểm tự động</div>
          <div className="mt-1 text-[20px] font-semibold tabular-nums">
            {result.autoScore ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[12px] text-[#5F6368]">Điểm tự luận</div>
          <div className="mt-1 text-[20px] font-semibold tabular-nums">
            {result.manualScore ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[12px] text-[#5F6368]">Đúng / Sai</div>
          <div className="mt-1 text-[20px] font-semibold tabular-nums">
            {hasCorrectness ? (
              <>
                <span className="text-[#137333]">{correctCount}</span>
                <span className="text-[#5F6368]"> / </span>
                <span className="text-[#C5221F]">{wrongCount}</span>
              </>
            ) : (
              <span className="text-[#5F6368]">—</span>
            )}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[12px] text-[#5F6368]">Chờ chấm tay</div>
          <div className="mt-1 text-[20px] font-semibold tabular-nums text-[#B06000]">
            {pendingCount}
          </div>
        </Card>
      </div>

      {/* Per-question details */}
      {result.answers.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            title="Chi tiết từng câu chưa được mở theo chính sách kỳ thi"
            icon={<Clock className="h-7 w-7" strokeWidth={1.5} />}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {result.answers.map((ans) => (
            <Card key={ans.answerId} className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#202124]">
                    Câu {ans.questionOrder}
                  </span>
                  <Badge tone="blue">
                    {formatQuestionType(ans.questionType)}
                  </Badge>
                  {ans.correct === true && (
                    <Badge tone="success" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                      Đúng
                    </Badge>
                  )}
                  {ans.correct === false && (
                    <Badge tone="danger" className="gap-1">
                      <XCircle className="h-3 w-3" strokeWidth={2} />
                      Chưa đúng
                    </Badge>
                  )}
                  {ans.gradingStatus === 'PENDING_MANUAL' && (
                    <Badge tone="warning">Chờ chấm tự luận</Badge>
                  )}
                </div>
                <Badge tone="neutral" className="tabular-nums">
                  {ans.earnedScore ?? '—'} / {ans.maxPoints} điểm
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[13px]">
                <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
                  <div className="text-[11px] font-medium text-[#5F6368] mb-1">
                    Câu trả lời của bạn
                  </div>
                  <div className="whitespace-pre-wrap text-[#202124]">
                    {formatStudentResponseText(ans.studentResponse)}
                  </div>
                </div>
                {ans.correctAnswer && (
                  <div className="rounded-[6px] border border-[#CEEAD6] bg-[#E6F4EA]/50 p-3">
                    <div className="text-[11px] font-medium text-[#137333] mb-1">
                      Đáp án đúng
                    </div>
                    <div className="font-medium text-[#137333]">
                      {formatCorrectAnswerText(ans.correctAnswer)}
                    </div>
                  </div>
                )}
              </div>

              {ans.rubricScores && ans.rubricScores.length > 0 && (
                <div className="rounded-[6px] border border-[#DADCE0] p-3 space-y-1 text-[12px]">
                  <div className="font-semibold text-[#202124]">
                    Điểm theo biểu điểm (Rubric)
                  </div>
                  {ans.rubricScores.map((r) => (
                    <div key={r.rubricIndex} className="flex justify-between gap-2">
                      <span className="text-[#5F6368]">
                        Tiêu chí {r.rubricIndex + 1}
                        {r.comment ? ` — ${r.comment}` : ''}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {r.awardedPoints} đ
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {ans.teacherFeedback && ans.teacherFeedback.length > 0 && (
                <div className="rounded-[6px] border border-[#FDE293] bg-[#FEF7E0]/60 p-3 space-y-1">
                  <div className="text-[12px] font-semibold text-[#B06000]">
                    Nhận xét của giáo viên
                  </div>
                  <ContentBlocksRenderer blocks={ans.teacherFeedback} compact />
                </div>
              )}

              {ans.solution && ans.solution.length > 0 && (
                <div className="rounded-[6px] border border-[#AECBFA] bg-[#E8F0FE]/40 p-3 space-y-1">
                  <div className="text-[12px] font-semibold text-[#1A73E8]">
                    Lời giải chi tiết
                  </div>
                  <ContentBlocksRenderer blocks={ans.solution} compact />
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <StartPracticeModal
        open={retryOpen}
        onClose={() => setRetryOpen(false)}
        examId={result.examId}
        examTitle={result.title}
        retryWrongFromAttemptId={result.id}
      />
    </div>
  );
}
