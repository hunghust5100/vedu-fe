import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Pencil,
  Trash2,
} from 'lucide-react';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { ActionBar } from '@/components/ui/ActionBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  formatDateTime,
  formatStatusLabel,
  formatVisibilityLabel,
} from '@/lib/format';
import type { QuestionGroupResponse } from '@/types/questionGroup';

interface QuestionGroupCardProps {
  group: QuestionGroupResponse;
  canModify: boolean;
  onViewDetail: () => void;
  onQuickEdit: () => void;
  onOpenManagePage: () => void;
  onDelete: () => void;
}

export function QuestionGroupCard({
  group,
  canModify,
  onViewDetail,
  onQuickEdit,
  onOpenManagePage,
  onDelete,
}: QuestionGroupCardProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] bg-[#F8F9FA] px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onViewDetail}
            className="rounded-[4px] border border-[#DADCE0] bg-white px-2 py-0.5 font-mono text-[12px] font-semibold text-[#202124] hover:border-[#AECBFA] hover:bg-[#EBF2FF] hover:text-[#1D5CE5] cursor-pointer"
          >
            ID {group.numericId}
          </button>
          <span
            onClick={onViewDetail}
            className="truncate max-w-[320px] text-[14px] font-semibold text-[#202124] cursor-pointer hover:text-[#1D5CE5]"
          >
            {group.title || group.label || 'Nhóm câu hỏi'}
          </span>
          <Badge tone="blue">{group.questions.length} câu</Badge>
          <Badge
            tone={
              group.status === 'ACTIVE'
                ? 'success'
                : group.status === 'DRAFT'
                  ? 'warning'
                  : 'neutral'
            }
          >
            {formatStatusLabel(group.status)}
          </Badge>
          <Badge tone="neutral">
            {formatVisibilityLabel(group.visibility)}
          </Badge>
          {(group.subject || group.grade) && (
            <span className="text-[12px] text-[#5F6368]">
              {[group.subject, group.grade && `Khối ${group.grade}`]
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
              onClick: onViewDetail,
              tone: 'primary',
            },
            {
              id: 'edit',
              label: 'Sửa ngữ liệu',
              icon: <Pencil className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onQuickEdit,
              hidden: !canModify,
            },
            {
              id: 'manage',
              label: 'Quản lý câu con',
              icon: <Layers className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onOpenManagePage,
            },
            {
              id: 'delete',
              label: 'Xóa nhóm câu hỏi',
              icon: <Trash2 className="h-4 w-4" strokeWidth={1.75} />,
              onClick: onDelete,
              tone: 'danger',
              hidden: !canModify,
            },
          ]}
        />
      </div>

      <div className="p-4 space-y-4">
        <div className="rounded-[8px] border border-[#DCE5F7] bg-[#F6F9FE] p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#1D5CE5]">
            {group.label || 'Ngữ liệu chung'}
          </div>
          <ContentBlocksRenderer blocks={group.introduction} />
        </div>

        {group.questions.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#5F6368]">
                Các câu hỏi con ({group.questions.length})
              </span>
              <Button
                size="sm"
                variant="ghost"
                icon={
                  expanded ? (
                    <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )
                }
                onClick={() => setExpanded((prev) => !prev)}
              >
                {expanded ? 'Thu gọn' : 'Mở rộng'}
              </Button>
            </div>

            {expanded && (
              <div className="space-y-2.5">
                {group.questions.map((item, idx) => (
                  <div
                    key={item.itemId}
                    className="rounded-[8px] border border-[#DADCE0] bg-white p-3.5"
                  >
                    <QuestionRenderer
                      question={item.question}
                      displayPrefix={`Câu ${idx + 1}`}
                      pointsOverride={item.pointsOverride}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAECEF] bg-white px-4 py-2 text-[11px] text-[#5F6368]">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {group.topic && (
            <span
              className="truncate max-w-[360px] rounded-[4px] bg-[#F1F3F4] px-2 py-0.5 text-[#3C4043]"
              title={group.topic.fullPath}
            >
              {group.topic.fullPath}
            </span>
          )}
          {group.tags?.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-[4px] border border-[#DADCE0] px-1.5 py-0.5 text-[#5F6368]"
            >
              {tag}
            </span>
          ))}
        </div>
        <span className="text-[#80868B]">
          Cập nhật: {formatDateTime(group.updatedAt)}
        </span>
      </div>
    </Card>
  );
}
