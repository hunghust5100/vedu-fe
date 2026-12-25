import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  History,
  Paperclip,
  RefreshCw,
  Save,
  Users,
} from 'lucide-react';
import { filesApi } from '@/api/files.api';
import { gradingApi } from '@/api/grading.api';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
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
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type { ContentBlock } from '@/types/content';
import type { GradingAnswerItem } from '@/types/grading';

interface AnswerGradeFormProps {
  attemptId: string;
  examSessionId: string | null;
  answer: GradingAnswerItem;
  onSaved: () => void;
}

function AnswerGradeForm({
  attemptId,
  examSessionId,
  answer,
  onSaved,
}: AnswerGradeFormProps) {
  const navigate = useNavigate();
  const rubricItems =
    answer.questionPayload?.type === 'ESSAY'
      ? answer.questionPayload.rubric ?? []
      : [];

  const [rubricScores, setRubricScores] = useState<
    Array<{ rubricIndex: number; awardedPoints: string; comment: string }>
  >(() =>
    rubricItems.map((_, idx) => {
      const existing = answer.rubricScores?.find((r) => r.rubricIndex === idx);
      return {
        rubricIndex: idx,
        awardedPoints:
          existing?.awardedPoints !== undefined
            ? String(existing.awardedPoints)
            : '0',
        comment: existing?.comment ?? '',
      };
    }),
  );

  const [score, setScore] = useState<string>(
    answer.finalScore !== null && answer.finalScore !== undefined
      ? String(answer.finalScore)
      : '',
  );
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<ContentBlock[]>(
    answer.teacherFeedback ?? [],
  );
  const [saving, setSaving] = useState(false);

  const updateRubric = (
    idx: number,
    patch: Partial<{ awardedPoints: string; comment: string }>,
  ) => {
    const next = rubricScores.map((r) =>
      r.rubricIndex === idx ? { ...r, ...patch } : r,
    );
    setRubricScores(next);
    if (patch.awardedPoints !== undefined) {
      const sum = next.reduce((acc, r) => {
        const n = Number(r.awardedPoints);
        return acc + (r.awardedPoints.trim() !== '' && Number.isFinite(n) ? n : 0);
      }, 0);
      setScore(String(Number(sum.toFixed(2))));
    }
  };

  const handleOpenAttachment = async (fileId: string) => {
    try {
      const res = await filesApi.getPresignedDownload(fileId, true);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleSave = async () => {
    if (rubricItems.length > 0) {
      let sum = 0;
      for (let i = 0; i < rubricItems.length; i++) {
        const r = rubricScores[i];
        const raw = r?.awardedPoints ?? '';
        if (raw.trim() === '') {
          toast.warning(`Vui lòng nhập điểm cho tiêu chí #${i + 1}`);
          return;
        }
        const n = Number(raw);
        const maxCrit = rubricItems[i].points ?? answer.maxPoints;
        if (!Number.isFinite(n) || n < 0 || n > maxCrit) {
          toast.warning(`Điểm tiêu chí #${i + 1} phải trong khoảng 0 đến ${maxCrit}`);
          return;
        }
        sum += n;
      }
      const computedScore = Number(sum.toFixed(2));
      if (computedScore > answer.maxPoints) {
        toast.warning(`Tổng điểm rubric (${computedScore}) vượt quá ${answer.maxPoints}`);
        return;
      }
      setSaving(true);
      try {
        const cleanFeedback = sanitizeContentBlocks(feedback);
        await gradingApi.gradeAnswer(attemptId, answer.answerId, {
          score: computedScore,
          reason: reason.trim() || null,
          teacherFeedback: cleanFeedback.length > 0 ? cleanFeedback : null,
          rubricScores: rubricScores.map((r) => ({
            rubricIndex: r.rubricIndex,
            awardedPoints: Number(r.awardedPoints),
            comment: r.comment.trim() || null,
          })),
        });
        setReason('');
        toast.success(`Đã lưu điểm câu ${answer.questionOrder}`);
        onSaved();
      } catch (err) {
        toast.error(toAppApiError(err).message);
      } finally {
        setSaving(false);
      }
      return;
    }

    if (score.trim() === '') {
      toast.warning('Vui lòng nhập điểm');
      return;
    }
    const scoreNum = Number(score);
    if (!Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > answer.maxPoints) {
      toast.warning(`Điểm phải nằm trong khoảng 0 đến ${answer.maxPoints}`);
      return;
    }
    setSaving(true);
    try {
      const cleanFeedback = sanitizeContentBlocks(feedback);
      await gradingApi.gradeAnswer(attemptId, answer.answerId, {
        score: scoreNum,
        rubricScores:
          rubricItems.length > 0
            ? rubricScores.map((r) => ({
                rubricIndex: r.rubricIndex,
                awardedPoints: Number(r.awardedPoints) || 0,
                comment: r.comment.trim() || null,
              }))
            : null,
        teacherFeedback: cleanFeedback.length > 0 ? cleanFeedback : null,
        reason: reason.trim() || null,
      });
      setReason('');
      toast.success(`Đã lưu điểm câu ${answer.questionOrder}`);
      onSaved();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-semibold text-[#202124]">
            Câu {answer.questionOrder}
          </span>
          <Badge tone="blue">{formatQuestionType(answer.questionType)}</Badge>
          <Badge
            tone={
              answer.gradingStatus === 'PENDING_MANUAL'
                ? 'warning'
                : answer.correct === true
                  ? 'success'
                  : answer.correct === false
                    ? 'danger'
                    : 'neutral'
            }
          >
            {formatStatusLabel(answer.gradingStatus)}
          </Badge>
          <Badge tone="neutral">Tối đa {answer.maxPoints} đ</Badge>
        </div>

        {examSessionId && (
          <Button
            size="sm"
            variant="ghost"
            icon={<Users className="h-3.5 w-3.5" strokeWidth={1.75} />}
            onClick={() =>
              navigate(
                `/grading/sessions/${examSessionId}/questions/${answer.questionId}`,
              )
            }
          >
            Chấm câu này cho cả lớp
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Question, student response, attachments, answer key */}
        <div className="space-y-3 min-w-0">
          <div className="rounded-[6px] border border-[#DADCE0] bg-white p-3 space-y-1.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#5F6368]">
              Đề bài
            </div>
            <ContentBlocksRenderer blocks={answer.questionContent} compact />
          </div>

          <div className="rounded-[6px] border border-[#AECBFA] bg-[#E8F0FE]/30 p-3 space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#1A73E8]">
              Bài làm của học sinh
            </div>
            <div className="whitespace-pre-wrap text-[13px] text-[#202124]">
              {formatStudentResponseText(answer.studentResponse)}
            </div>
            {answer.attachmentFileIds && answer.attachmentFileIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {answer.attachmentFileIds.map((fid, i) => (
                  <Button
                    key={fid}
                    size="sm"
                    variant="secondary"
                    icon={<Paperclip className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    onClick={() => void handleOpenAttachment(fid)}
                  >
                    Tệp #{i + 1}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {answer.answerKey && (
            <div className="rounded-[6px] border border-[#CEEAD6] bg-[#E6F4EA]/50 p-3 text-[13px]">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#137333] mb-1">
                Đáp án gốc
              </div>
              <div className="font-medium text-[#137333]">
                {formatCorrectAnswerText(answer.answerKey)}
              </div>
            </div>
          )}

          {answer.solution && answer.solution.length > 0 && (
            <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#5F6368]">
                Lời giải tham khảo
              </div>
              <ContentBlocksRenderer blocks={answer.solution} compact />
            </div>
          )}
        </div>

        {/* Right: Grading form */}
        <div className="space-y-3 min-w-0">
          {rubricItems.length > 0 && (
            <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-2.5">
              <div className="text-[12px] font-semibold text-[#202124]">
                Chấm theo biểu điểm (tự cộng tổng điểm)
              </div>
              {rubricItems.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-[6px] border border-[#DADCE0] bg-white p-2.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2 text-[12px]">
                    <div className="min-w-0 flex-1">
                      <ContentBlocksRenderer blocks={item.criterion} compact />
                    </div>
                    <Badge tone="neutral">
                      /{item.points ?? '—'}đ
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2">
                    <Input
                      type="number"
                      min="0"
                      max={item.points ?? undefined}
                      step="0.25"
                      value={rubricScores[idx]?.awardedPoints ?? '0'}
                      onChange={(e) =>
                        updateRubric(idx, { awardedPoints: e.target.value })
                      }
                      placeholder="Điểm"
                    />
                    <Input
                      value={rubricScores[idx]?.comment ?? ''}
                      onChange={(e) =>
                        updateRubric(idx, { comment: e.target.value })
                      }
                      placeholder="Ghi chú tiêu chí..."
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3">
            <Input
              label={
                rubricItems.length > 0
                  ? `Tổng điểm (theo rubric, tối đa ${answer.maxPoints})`
                  : `Điểm (0–${answer.maxPoints})`
              }
              type="number"
              min="0"
              max={answer.maxPoints}
              step="0.05"
              value={score}
              readOnly={rubricItems.length > 0}
              onChange={(e) => setScore(e.target.value)}
            />
            <Input
              label="Lý do chấm / phúc khảo"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Đủ ý, trừ 0.25 kết luận..."
            />
          </div>

          <ContentBlocksEditor
            label="Nhận xét của giáo viên"
            value={feedback}
            onChange={setFeedback}
            compact
          />

          <div className="flex justify-end">
            <Button
              variant="primary"
              icon={<Save className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => void handleSave()}
              loading={saving}
            >
              Lưu điểm câu {answer.questionOrder}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function GradingAttemptPage() {
  const { attemptId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [onlyPending, setOnlyPending] = useState(false);
  const [regradeOpen, setRegradeOpen] = useState(false);
  const [regrading, setRegrading] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);

  useEffect(() => {
    setOnlyPending(false);
    setRegradeOpen(false);
    setAdjOpen(false);
  }, [attemptId]);

  const detailQuery = useQuery({
    queryKey: ['grading-attempt', attemptId],
    queryFn: () => gradingApi.getAttemptForGrading(attemptId),
    enabled: Boolean(attemptId),
  });

  const adjustmentsQuery = useQuery({
    queryKey: ['grading-adjustments', attemptId],
    queryFn: () => gradingApi.listAdjustments(attemptId),
    enabled: Boolean(attemptId && adjOpen),
  });

  const refresh = () => {
    const tasks = [
      queryClient.invalidateQueries({ queryKey: ['grading-attempt', attemptId] }),
      queryClient.invalidateQueries({ queryKey: ['grading-queue'] }),
      queryClient.invalidateQueries({ queryKey: ['grading-adjustments', attemptId] }),
      queryClient.invalidateQueries({ queryKey: ['overview', 'grading-count'] }),
      queryClient.invalidateQueries({ queryKey: ['question-grading'] }),
    ];
    const sid = detailQuery.data?.examSessionId;
    if (sid) {
      tasks.push(
        queryClient.invalidateQueries({ queryKey: ['exam-session', sid] }),
      );
    }
    void Promise.all(tasks);
  };

  const handleRegrade = async () => {
    setRegrading(true);
    try {
      await gradingApi.regradeAttempt(attemptId, false);
      toast.success('Đã chấm lại tự động');
      setRegradeOpen(false);
      refresh();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setRegrading(false);
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <QueryErrorState
        error={detailQuery.error}
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const detail = detailQuery.data;
  if (!detail) {
    return <EmptyState title="Không tìm thấy bài nộp" />;
  }

  const visibleAnswers = onlyPending
    ? detail.answers.filter((a) => a.gradingStatus === 'PENDING_MANUAL')
    : detail.answers;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate('/grading')}
            >
              Hàng đợi chấm
            </Button>
            <Badge tone="neutral" className="font-mono">
              #{detail.numericId}
            </Badge>
            <Badge tone="blue">{formatStatusLabel(detail.gradingStatus)}</Badge>
          </div>
          <h1 className="text-[20px] font-semibold text-[#202124]">
            {detail.examTitle} — {detail.studentName}
          </h1>
          <p className="text-[13px] text-[#5F6368]">
            {detail.studentEmail} · Lượt #{detail.attemptNumber} · Nộp lúc{' '}
            {formatDateTime(detail.submittedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            icon={<History className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setAdjOpen(true)}
          >
            Lịch sử phúc khảo
          </Button>
          <Button
            variant="secondary"
            icon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setRegradeOpen(true)}
          >
            Chấm lại tự động
          </Button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5 border-[#AECBFA] bg-[#E8F0FE]/30">
          <div className="text-[11px] text-[#5F6368]">Tổng điểm</div>
          <div className="text-[20px] font-bold tabular-nums text-[#1A73E8]">
            {detail.totalScore ?? '—'} / {detail.maxScore}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#5F6368]">Điểm tự động</div>
          <div className="text-[20px] font-semibold tabular-nums">
            {detail.autoScore ?? '—'}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[#5F6368]">Điểm tự luận</div>
          <div className="text-[20px] font-semibold tabular-nums">
            {detail.manualScore ?? '—'}
          </div>
        </Card>
        <Card className="p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#5F6368]">Lọc câu hỏi</div>
            <label className="mt-1 inline-flex items-center gap-1.5 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyPending}
                onChange={(e) => setOnlyPending(e.target.checked)}
              />
              Chỉ chờ chấm
            </label>
          </div>
        </Card>
      </div>

      {/* Answers list */}
      <div className="space-y-4">
        {visibleAnswers.length === 0 ? (
          <Card className="p-6">
            <EmptyState title="Không còn câu hỏi nào ở trạng thái chờ chấm" />
          </Card>
        ) : (
          visibleAnswers.map((ans) => (
            <AnswerGradeForm
              key={`${ans.answerId}-${ans.gradingStatus}-${ans.finalScore ?? 'x'}-${JSON.stringify(ans.rubricScores ?? null)}-${JSON.stringify(ans.teacherFeedback ?? null)}`}
              attemptId={attemptId}
              examSessionId={detail.examSessionId}
              answer={ans}
              onSaved={refresh}
            />
          ))
        )}
      </div>

      <Drawer
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Lịch sử chấm điểm & phúc khảo"
        size="lg"
      >
        {adjustmentsQuery.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : !adjustmentsQuery.data || adjustmentsQuery.data.length === 0 ? (
          <EmptyState title="Chưa có điều chỉnh điểm nào" />
        ) : (
          <div className="space-y-3">
            {adjustmentsQuery.data.map((adj) => (
              <Card key={adj.id} className="p-3.5 space-y-1 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#202124]">
                    {adj.previousScore ?? '—'} → {adj.newScore} điểm
                  </span>
                  <span className="text-[11px] text-[#5F6368]">
                    {formatDateTime(adj.createdAt)}
                  </span>
                </div>
                <div className="text-[12px] text-[#5F6368]">
                  Giáo viên: {adj.gradedByName}
                </div>
                {adj.reason && (
                  <div className="text-[12px] text-[#202124]">
                    Lý do: {adj.reason}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={regradeOpen}
        onClose={() => setRegradeOpen(false)}
        onConfirm={() => void handleRegrade()}
        title="Chấm lại tự động"
        message="Hệ thống sẽ tính lại điểm cho các câu chấm tự động (giữ nguyên điểm đã chấm tay). Tiếp tục?"
        confirmLabel="Chấm lại"
        danger={false}
        loading={regrading}
      />
    </div>
  );
}
