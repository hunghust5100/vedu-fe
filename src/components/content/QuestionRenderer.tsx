import { useEffect, useState, type ReactNode } from 'react';
import { Check, CheckCircle2, Eye, EyeOff, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import {
  formatDifficultyLabel,
  formatQuestionType,
  formatStatusLabel,
} from '@/lib/format';
import type { QuestionResponse } from '@/types/question';
import { ContentBlocksRenderer } from './ContentBlocksRenderer';

interface QuestionRendererProps {
  question: QuestionResponse;
  displayPrefix?: string | null;
  pointsOverride?: number | null;
  showAnswerDefault?: boolean;
  showMeta?: boolean;
  onOpenComments?: (question: QuestionResponse) => void;
  actions?: ReactNode;
}

export function QuestionRenderer({
  question,
  displayPrefix,
  pointsOverride,
  showAnswerDefault = false,
  showMeta = true,
  onOpenComments,
  actions,
}: QuestionRendererProps) {
  const [revealAnswer, setRevealAnswer] = useState(showAnswerDefault);
  const answer = question.answer;
  const payload = question.payload;

  useEffect(() => {
    setRevealAnswer(showAnswerDefault);
  }, [question.id, showAnswerDefault]);

  const hasEssayRevealable =
    payload.type === 'ESSAY' &&
    Boolean(
      payload.rubric?.length ||
        payload.parts?.some(
          (p) => (p.answer && p.answer.length > 0) || (p.solution && p.solution.length > 0),
        ),
    );
  const hasAnswerContent = Boolean(
    question.answer || question.solution?.length || hasEssayRevealable,
  );

  const isVisibleAnswer = showAnswerDefault || revealAnswer;
  const hasExplicitPoints =
    pointsOverride !== null && pointsOverride !== undefined;

  return (
    <div className="space-y-3">
      {(showMeta || actions || onOpenComments) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {displayPrefix && (
              <span className="text-[14px] font-semibold text-[#202124] mr-1">
                {displayPrefix}
              </span>
            )}
            <Badge tone="neutral" className="font-mono">
              ID {question.numericId}
            </Badge>
            <Badge tone="blue">{formatQuestionType(question.type)}</Badge>
            {question.difficultyLevel && (
              <Badge tone="neutral">
                {formatDifficultyLabel(question.difficulty, question.difficultyLevel)}
              </Badge>
            )}
            {hasExplicitPoints && (
              <Badge tone="neutral">{pointsOverride} điểm</Badge>
            )}
            {question.status !== 'ACTIVE' && (
              <Badge tone={question.status === 'DRAFT' ? 'warning' : 'neutral'}>
                {formatStatusLabel(question.status)}
              </Badge>
            )}
            {question.ocrFlags?.needsReview && (
              <Badge tone="warning">Cần rà soát</Badge>
            )}
            {question.topic && (
              <Badge tone="neutral" title={question.topic.fullPath}>
                {question.topic.fullPath}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {hasAnswerContent && !showAnswerDefault && (
              <Button
                size="sm"
                variant="ghost"
                icon={
                  isVisibleAnswer ? (
                    <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )
                }
                onClick={() => setRevealAnswer((prev) => !prev)}
              >
                {isVisibleAnswer ? 'Ẩn đáp án' : 'Đáp án'}
              </Button>
            )}
            {onOpenComments && (
              <Button
                size="sm"
                variant="ghost"
                icon={<MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => onOpenComments(question)}
              >
                Hỏi đáp
              </Button>
            )}
            {actions}
          </div>
        </div>
      )}

      <ContentBlocksRenderer blocks={question.content} />

      {payload.type === 'SINGLE_CHOICE' && (
        <div className="grid grid-cols-1 gap-1.5 pt-1">
          {payload.options.map((opt) => {
            const isCorrect =
              isVisibleAnswer &&
              answer?.type === 'SINGLE_CHOICE' &&
              answer.key === opt.key;
            return (
              <div
                key={opt.key}
                className={cn(
                  'flex items-start gap-2.5 rounded-[6px] border px-3 py-2',
                  isCorrect
                    ? 'border-[#137333] bg-[#E6F4EA]/70'
                    : 'border-[#DADCE0] bg-white',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold',
                    isCorrect
                      ? 'border-[#137333] bg-[#137333] text-white'
                      : 'border-[#DADCE0] bg-[#F8F9FA] text-[#202124]',
                  )}
                >
                  {opt.key}
                </span>
                <div className="min-w-0 flex-1">
                  <ContentBlocksRenderer blocks={opt.content} compact />
                </div>
                {isCorrect && (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#137333]"
                    strokeWidth={1.9}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {payload.type === 'MULTIPLE_CHOICE' && (
        <div className="grid grid-cols-1 gap-1.5 pt-1">
          {payload.options.map((opt) => {
            const isCorrect =
              isVisibleAnswer &&
              answer?.type === 'MULTIPLE_CHOICE' &&
              answer.keys.includes(opt.key);
            return (
              <div
                key={opt.key}
                className={cn(
                  'flex items-start gap-2.5 rounded-[6px] border px-3 py-2',
                  isCorrect
                    ? 'border-[#137333] bg-[#E6F4EA]/70'
                    : 'border-[#DADCE0] bg-white',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border text-[12px] font-semibold',
                    isCorrect
                      ? 'border-[#137333] bg-[#137333] text-white'
                      : 'border-[#DADCE0] bg-[#F8F9FA] text-[#202124]',
                  )}
                >
                  {opt.key}
                </span>
                <div className="min-w-0 flex-1">
                  <ContentBlocksRenderer blocks={opt.content} compact />
                </div>
                {isCorrect && (
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#137333]"
                    strokeWidth={2}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {payload.type === 'SHORT_ANSWER' &&
        isVisibleAnswer &&
        answer?.type === 'SHORT_ANSWER' && (
          <div className="rounded-[6px] border border-[#E6F4EA] bg-[#E6F4EA]/70 px-3 py-2 text-[13px]">
            <div className="flex flex-wrap items-center gap-2 text-[#137333] font-medium">
              <span>Đáp án:</span>
              <span className="rounded-[4px] bg-white px-2 py-0.5 font-mono text-[#137333] border border-[#CEEAD6]">
                {answer.value}
                {answer.unit ? ` ${answer.unit}` : ''}
              </span>
              {answer.acceptable && answer.acceptable.length > 0 && (
                <span className="text-[12px] text-[#5F6368]">
                  Chấp nhận: {answer.acceptable.join(', ')}
                </span>
              )}
            </div>
          </div>
        )}

      {payload.type === 'TRUE_FALSE' && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {[
            { value: true, label: payload.trueLabel || 'Đúng' },
            { value: false, label: payload.falseLabel || 'Sai' },
          ].map((choice) => {
            const isCorrect =
              isVisibleAnswer &&
              answer?.type === 'TRUE_FALSE' &&
              answer.value === choice.value;
            return (
              <div
                key={String(choice.value)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[13px] font-medium',
                  isCorrect
                    ? 'border-[#137333] bg-[#E6F4EA] text-[#137333]'
                    : 'border-[#DADCE0] bg-white text-[#202124]',
                )}
              >
                {isCorrect && <CheckCircle2 className="h-4 w-4" strokeWidth={1.9} />}
                {choice.label}
              </div>
            );
          })}
        </div>
      )}

      {payload.type === 'TRUE_FALSE_MULTI' && (
        <div className="rounded-[6px] border border-[#DADCE0] divide-y divide-[#DADCE0] overflow-hidden">
          {payload.statements.map((stmt) => {
            const val =
              isVisibleAnswer && answer?.type === 'TRUE_FALSE_MULTI'
                ? answer.values[stmt.key]
                : undefined;
            return (
              <div
                key={stmt.key}
                className="flex items-start justify-between gap-3 bg-white px-3 py-2"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <span className="mt-0.5 font-mono text-[13px] font-semibold text-[#5F6368]">
                    {stmt.key})
                  </span>
                  <div className="min-w-0 flex-1">
                    <ContentBlocksRenderer blocks={stmt.content} compact />
                  </div>
                </div>
                {val !== undefined && (
                  <Badge tone={val ? 'success' : 'danger'}>
                    {val ? 'Đúng' : 'Sai'}
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      )}

      {payload.type === 'DRAG_AND_DROP' && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {payload.choices.map((choice) => (
              <div
                key={choice.key}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] px-2.5 py-1 text-[13px]"
              >
                <span className="font-mono text-[11px] font-semibold text-[#5F6368]">
                  {choice.key}:
                </span>
                <ContentBlocksRenderer blocks={choice.content} compact />
              </div>
            ))}
          </div>

          {isVisibleAnswer && answer?.type === 'DRAG_AND_DROP' && (
            <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-[#E6F4EA] bg-[#E6F4EA]/70 px-3 py-2 text-[13px]">
              {payload.blanks.map((blank) => {
                const mappedChoiceKey = answer.mappings[blank.key];
                return (
                  <span
                    key={blank.key}
                    className="inline-flex items-center gap-1 rounded-[4px] bg-white px-2 py-0.5 border border-[#DADCE0] text-[12px]"
                  >
                    <span className="font-mono text-[#1A73E8]">Ô {blank.key}</span>
                    <span>→</span>
                    <span className="font-semibold text-[#137333]">
                      {mappedChoiceKey || '—'}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {payload.type === 'ESSAY' && (() => {
        const partsWithAnswer = (payload.parts ?? []).filter(
          (p) => p.answer && p.answer.length > 0,
        );
        const hasMainAnswer = Boolean(answer?.type === 'ESSAY' && answer.content?.length);
        return (
          <div className="space-y-2.5 pt-1">
            {payload.parts && payload.parts.length > 0 && (
              <div className="space-y-1.5">
                {payload.parts.map((part) => (
                  <div key={part.label} className="flex items-start gap-2">
                    <span className="shrink-0 text-[14px] font-semibold leading-relaxed text-[#202124]">
                      {part.label})
                    </span>
                    <div className="min-w-0 flex-1">
                      <ContentBlocksRenderer blocks={part.content} compact />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {isVisibleAnswer && (hasMainAnswer || partsWithAnswer.length > 0) && (
              <div className="rounded-[6px] border border-[#E6F4EA] bg-[#E6F4EA]/60 p-3 space-y-1.5">
                <div className="text-[12px] font-semibold text-[#137333]">
                  Đáp án mẫu
                </div>
                {hasMainAnswer && answer?.type === 'ESSAY' ? (
                  <ContentBlocksRenderer blocks={answer.content} compact />
                ) : (
                  <div className="space-y-1.5">
                    {partsWithAnswer.map((p) => (
                      <div key={p.label} className="flex items-start gap-2">
                        <span className="shrink-0 text-[13px] font-semibold leading-relaxed text-[#137333]">
                          {p.label})
                        </span>
                        <div className="min-w-0 flex-1">
                          <ContentBlocksRenderer blocks={p.answer!} compact />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {isVisibleAnswer && (() => {
        const partSolutions =
          payload.type === 'ESSAY'
            ? (payload.parts ?? []).filter(
                (p) => p.solution && p.solution.length > 0,
              )
            : [];
        const hasMainSolution = Boolean(question.solution && question.solution.length > 0);
        if (!hasMainSolution && partSolutions.length === 0) return null;
        return (
          <div className="rounded-[6px] border border-[#AECBFA] bg-[#E8F0FE]/45 p-3 space-y-2">
            <div className="text-[12px] font-semibold text-[#1A73E8]">
              Lời giải
            </div>
            {hasMainSolution && (
              <ContentBlocksRenderer blocks={question.solution!} compact />
            )}
            {partSolutions.length > 0 && (
              <div className="space-y-1.5">
                {partSolutions.map((p) => (
                  <div key={p.label} className="flex items-start gap-2">
                    <span className="shrink-0 text-[13px] font-semibold leading-relaxed text-[#1A73E8]">
                      {p.label})
                    </span>
                    <div className="min-w-0 flex-1">
                      <ContentBlocksRenderer blocks={p.solution!} compact />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
