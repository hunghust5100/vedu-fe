import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, EyeOff, Paperclip, Save } from 'lucide-react';
import { filesApi } from '@/api/files.api';
import { gradingApi } from '@/api/grading.api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { formatStudentResponseText } from '@/lib/attemptFormat';
import { formatDateTime, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type { QuestionGradingEntryResponse } from '@/types/grading';

function EntryRow({
  entry,
  onSaved,
}: {
  entry: QuestionGradingEntryResponse;
  onSaved: () => void;
}) {
  const navigate = useNavigate();
  const [score, setScore] = useState(
    entry.finalScore !== null && entry.finalScore !== undefined
      ? String(entry.finalScore)
      : '',
  );
  const [reason, setReason] = useState('');
  const [feedbackText, setFeedbackText] = useState(
    entry.teacherFeedback
      ?.map((b) => (b.type === 'text' ? b.text : ''))
      .filter(Boolean)
      .join('\n') ?? '',
  );
  const [saving, setSaving] = useState(false);

  const handleOpenAttachment = async (fileId: string) => {
    try {
      const res = await filesApi.getPresignedDownload(fileId, true);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleSave = async () => {
    const scoreNum = Number(score);
    if (Number.isNaN(scoreNum) || scoreNum < 0 || scoreNum > entry.maxPoints) {
      toast.warning(`Điểm phải trong khoảng 0–${entry.maxPoints}`);
      return;
    }
    setSaving(true);
    try {
      await gradingApi.gradeAnswer(entry.attemptId, entry.answerId, {
        score: scoreNum,
        reason: reason.trim() || null,
        teacherFeedback: feedbackText.trim()
          ? [{ type: 'text', text: feedbackText.trim() }]
          : null,
      });
      setReason('');
      toast.success(`Đã chấm ${entry.studentDisplayLabel}`);
      onSaved();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#202124]">
            {entry.studentDisplayLabel}
          </span>
          <Badge
            tone={entry.gradingStatus === 'PENDING_MANUAL' ? 'warning' : 'success'}
          >
            {formatStatusLabel(entry.gradingStatus)}
          </Badge>
          <span className="text-[12px] text-[#5F6368]">
            Nộp lúc {formatDateTime(entry.submittedAt)}
          </span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          icon={<ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />}
          onClick={() => navigate(`/grading/attempts/${entry.attemptId}`)}
        >
          Mở toàn bộ bài
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 text-[13px]">
          <div className="whitespace-pre-wrap text-[#202124]">
            {formatStudentResponseText(entry.studentResponse)}
          </div>
          {entry.attachmentFileIds && entry.attachmentFileIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {entry.attachmentFileIds.map((fid, i) => (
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

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-2.5">
            <Input
              label={`Điểm (0–${entry.maxPoints})`}
              type="number"
              min="0"
              max={entry.maxPoints}
              step="0.05"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
            <Input
              label="Lý do / ghi chú"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <Textarea
            label="Nhận xét cho học sinh"
            rows={2}
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="primary"
              loading={saving}
              icon={<Save className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => void handleSave()}
            >
              Lưu điểm
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function QuestionFirstGradingPage() {
  const { sessionId = '', questionId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [anonymous, setAnonymous] = useState(true);

  const query = useQuery({
    queryKey: ['question-grading', sessionId, questionId, anonymous],
    queryFn: () =>
      gradingApi.listQuestionResponses(sessionId, questionId, anonymous),
    enabled: Boolean(sessionId && questionId),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate(`/exam-sessions/${sessionId}`)}
          >
            Kỳ thi
          </Button>
          <h1 className="text-[20px] font-semibold text-[#202124]">
            Chấm theo từng câu hỏi
          </h1>
        </div>

        <label className="inline-flex items-center gap-2 rounded-[6px] border border-[#DADCE0] bg-white px-3 py-1.5 text-[13px] cursor-pointer">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
          />
          <EyeOff className="h-4 w-4 text-[#5F6368]" strokeWidth={1.75} />
          Chấm ẩn danh
        </label>
      </div>

      {query.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !query.data || query.data.length === 0 ? (
        <Card className="p-6">
          <EmptyState title="Chưa có bài trả lời nào cho câu hỏi này" />
        </Card>
      ) : (
        <div className="space-y-3">
          {query.data.map((entry) => (
            <EntryRow
              key={`${entry.answerId}-${entry.finalScore ?? 'x'}`}
              entry={entry}
              onSaved={() => {
                void queryClient.invalidateQueries({
                  queryKey: ['question-grading', sessionId, questionId],
                });
                void queryClient.invalidateQueries({ queryKey: ['grading-queue'] });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
