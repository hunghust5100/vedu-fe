import { useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  MessageSquare,
  Pencil,
  Trash2,
} from 'lucide-react';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { ActionBar } from '@/components/ui/ActionBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  formatDateTime,
  formatDifficultyLabel,
  formatQuestionType,
  formatStatusLabel,
  formatVisibilityLabel,
} from '@/lib/format';
import type { QuestionResponse } from '@/types/question';

interface QuestionCardProps {
  question: QuestionResponse;
  canModify: boolean;
  onView: () => void;
  onComments: () => void;
  onEdit: () => void;
  onClone: () => void;
  onDelete: () => void;
}

export function QuestionCard({
  question,
  canModify,
  onView,
  onComments,
  onEdit,
  onClone,
  onDelete,
}: QuestionCardProps) {
  const [revealAnswer, setRevealAnswer] = useState(false);

  const payload = question.payload;
  const hasEssayRevealable =
    payload.type === 'ESSAY' &&
    Boolean(
      payload.rubric?.length ||
        payload.parts?.some(
          (p) =>
            (p.answer && p.answer.length > 0) ||
            (p.solution && p.solution.length > 0),
        ),
    );
  const hasAnswerContent = Boolean(
    question.answer || question.solution?.length || hasEssayRevealable,
  );

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] bg-[#F8F9FA] px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onView}
            className="rounded-[4px] border border-[#DADCE0] bg-white px-2 py-0.5 font-mono text-[12px] font-semibold text-[#202124] hover:border-[#AECBFA] hover:bg-[#EBF2FF] hover:text-[#1D5CE5] cursor-pointer"
          >
            ID {question.numericId}
          </button>
          <Badge tone="blue">{formatQuestionType(question.type)}</Badge>
          {question.difficultyLevel && (
            <Badge
              tone="neutral"
              title={formatDifficultyLabel(
                question.difficulty,
                question.difficultyLevel,
              )}
            >
              Mức {question.difficultyLevel}
            </Badge>
          )}
          {question.defaultPoints !== null &&
            question.defaultPoints !== undefined && (
              <Badge tone="neutral">{question.defaultPoints} điểm</Badge>
            )}
          <Badge
            tone={
              question.status === 'ACTIVE'
                ? 'success'
                : question.status === 'DRAFT'
                  ? 'warning'
                  : 'neutral'
            }
          >
            {formatStatusLabel(question.status)}
          </Badge>
          <Badge tone="neutral">
            {formatVisibilityLabel(question.visibility)}
          </Badge>
          {question.ocrFlags?.needsReview && (
            <Badge tone="warning">Cần rà soát</Badge>
          )}
          {(question.subject || question.grade) && (
            <span className="text-[12px] text-[#5F6368]">
              {[question.subject, question.grade && `Khối ${question.grade}`]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </div>

        <ActionBar
          actions={[
            {
              id: 'view',
              label: 'Xem chi tiết',
              icon: <Eye className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onView,
              tone: 'primary',
            },
            {
              id: 'edit',
              label: 'Chỉnh sửa',
              icon: <Pencil className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onEdit,
              hidden: !canModify,
            },
            {
              id: 'comments',
              label: 'Hỏi đáp',
              icon: <MessageSquare className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onComments,
            },
            {
              id: 'clone',
              label: 'Nhân bản',
              icon: <Copy className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onClone,
            },
            {
              id: 'delete',
              label: 'Xóa câu hỏi',
              icon: <Trash2 className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onDelete,
              tone: 'danger',
              hidden: !canModify,
            },
          ]}
        />
      </div>

      <div className="p-4">
        <QuestionRenderer
          question={question}
          showMeta={false}
          showAnswerDefault={revealAnswer}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAECEF] bg-white px-4 py-2 text-[12px] text-[#5F6368]">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {question.topic && (
            <span
              className="truncate max-w-[340px] rounded-[4px] bg-[#F1F3F4] px-2 py-0.5 text-[11px] text-[#3C4043]"
              title={question.topic.fullPath}
            >
              {question.topic.fullPath}
            </span>
          )}
          {question.tags?.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-[4px] border border-[#DADCE0] px-1.5 py-0.5 text-[11px] text-[#5F6368]"
            >
              {tag}
            </span>
          ))}
          {!question.topic && (!question.tags || question.tags.length === 0) && (
            <span className="text-[11px] text-[#80868B]">
              Cập nhật: {formatDateTime(question.updatedAt)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {(question.topic || (question.tags && question.tags.length > 0)) && (
            <span className="hidden sm:inline text-[11px] text-[#80868B]">
              {formatDateTime(question.updatedAt)}
            </span>
          )}
          {hasAnswerContent && (
            <Button
              size="sm"
              variant="ghost"
              icon={
                revealAnswer ? (
                  <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                )
              }
              onClick={() => setRevealAnswer((prev) => !prev)}
            >
              {revealAnswer ? 'Ẩn đáp án' : 'Đáp án & lời giải'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
