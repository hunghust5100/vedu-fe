import { Copy, Eye, Pencil, Trash2 } from 'lucide-react';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { ActionBar } from '@/components/ui/ActionBar';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import {
  formatDifficultyLabel,
  formatQuestionType,
  formatStatusLabel,
} from '@/lib/format';
import type { QuestionResponse } from '@/types/question';

interface QuestionCardProps {
  question: QuestionResponse;
  canModify: boolean;
  onView: () => void;
  onEdit: () => void;
  onClone: () => void;
  onDelete: () => void;
}

export function QuestionCard({
  question,
  canModify,
  onView,
  onEdit,
  onClone,
  onDelete,
}: QuestionCardProps) {
  const locationLabel =
    question.topic?.fullPath ||
    [question.subject, question.grade && `Khối ${question.grade}`]
      .filter(Boolean)
      .join(' · ');

  return (
    <Card className="overflow-hidden transition-colors hover:border-[#C6D2E3]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECEF] bg-[#FAFBFD] px-4 py-2">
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
          {locationLabel && (
            <span
              className="truncate max-w-[320px] rounded-[4px] bg-[#F1F3F4] px-2 py-0.5 text-[11px] text-[#3C4043]"
              title={locationLabel}
            >
              {locationLabel}
            </span>
          )}
          {question.status !== 'ACTIVE' && (
            <Badge tone={question.status === 'DRAFT' ? 'warning' : 'neutral'}>
              {formatStatusLabel(question.status)}
            </Badge>
          )}
          {question.ocrFlags?.needsReview && (
            <Badge tone="warning">Cần rà soát</Badge>
          )}
        </div>

        <ActionBar
          actions={[
            {
              id: 'view',
              label: 'Xem chi tiết & Hỏi đáp',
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

      <div
        className="px-4 py-3.5 cursor-pointer"
        onClick={onView}
      >
        <QuestionRenderer
          question={question}
          showMeta={false}
          showAnswerDefault={false}
        />
        {question.tags && question.tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {question.tags.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[#F1F3F4] px-2 py-0.5 text-[11px] text-[#5F6368]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
