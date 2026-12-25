import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  Paperclip,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { filesApi } from '@/api/files.api';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { formatCorrectAnswerText } from '@/lib/attemptFormat';
import { cn } from '@/lib/cn';
import { formatQuestionType } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type {
  AttemptPaperQuestion,
  CheckPracticeAnswerResponse,
  StudentResponse,
} from '@/types/attempt';

interface InteractiveQuestionCardProps {
  question: AttemptPaperQuestion;
  displayPrefix: string;
  response: StudentResponse | null;
  attachmentFileIds: string[];
  flagged: boolean;
  disabled?: boolean;
  onChange: (
    nextResponse: StudentResponse | null,
    nextAttachmentFileIds: string[],
  ) => void;
  onToggleFlag: () => void;
  onCheck?: () => void;
  checking?: boolean;
  checkResult?: CheckPracticeAnswerResponse | null;
}

export function InteractiveQuestionCard({
  question,
  displayPrefix,
  response,
  attachmentFileIds,
  flagged,
  disabled = false,
  onChange,
  onToggleFlag,
  onCheck,
  checking = false,
  checkResult,
}: InteractiveQuestionCardProps) {
  const [uploading, setUploading] = useState(false);
  const [fileNames, setFileNames] = useState<Record<string, string>>({});
  const payload = question.payload;
  const responseRef = useRef(response);
  const attachmentIdsRef = useRef(attachmentFileIds);
  responseRef.current = response;
  attachmentIdsRef.current = attachmentFileIds;

  const handleUploadAttachment = async (file: File) => {
    setUploading(true);
    try {
      const uploaded = await filesApi.uploadFile(
        file,
        'SUBMISSION_ATTACHMENT',
        'PRIVATE',
      );
      setFileNames((prev) => ({ ...prev, [uploaded.id]: uploaded.originalFilename }));
      const currentAtt = attachmentIdsRef.current;
      const nextAtt = currentAtt.includes(uploaded.id)
        ? currentAtt
        : [...currentAtt, uploaded.id];
      onChange(responseRef.current, nextAtt);
      toast.success(`Đã đính kèm ${uploaded.originalFilename}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAttachment = (fileId: string) => {
    onChange(
      response,
      attachmentFileIds.filter((fid) => fid !== fileId),
    );
  };

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-semibold text-[#202124]">
            {displayPrefix}
          </span>
          <Badge tone="blue">{formatQuestionType(question.type)}</Badge>
          <Badge tone="neutral">{question.maxPoints} điểm</Badge>
          {flagged && <Badge tone="warning">Đã đánh dấu</Badge>}
        </div>

        <div className="flex items-center gap-1.5">
          {onCheck && (
            <Button
              size="sm"
              variant="soft"
              loading={checking}
              disabled={disabled}
              onClick={onCheck}
            >
              Kiểm tra ngay
            </Button>
          )}
          <Button
            size="sm"
            variant={flagged ? 'soft' : 'ghost'}
            disabled={disabled}
            icon={
              <Flag
                className={cn(
                  'h-3.5 w-3.5',
                  flagged && 'fill-[#B06000] text-[#B06000]',
                )}
                strokeWidth={1.75}
              />
            }
            onClick={onToggleFlag}
          >
            {flagged ? 'Bỏ cờ' : 'Xem lại'}
          </Button>
        </div>
      </div>

      <ContentBlocksRenderer blocks={question.content} />

      {/* 1. SINGLE_CHOICE */}
      {payload.type === 'SINGLE_CHOICE' && (
        <div className="space-y-2">
          {payload.options.map((opt) => {
            const selected =
              response?.type === 'SINGLE_CHOICE' && response.key === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange(
                    { type: 'SINGLE_CHOICE', key: opt.key },
                    attachmentFileIds,
                  )
                }
                className={cn(
                  'flex w-full items-start gap-3 rounded-[8px] border px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                  selected
                    ? 'border-[#1A73E8] bg-[#E8F0FE]/70'
                    : 'border-[#DADCE0] bg-white hover:bg-[#F8F9FA]',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold',
                    selected
                      ? 'border-[#1A73E8] bg-[#1A73E8] text-white'
                      : 'border-[#DADCE0] bg-[#F8F9FA] text-[#202124]',
                  )}
                >
                  {opt.key}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <ContentBlocksRenderer blocks={opt.content} compact />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. MULTIPLE_CHOICE */}
      {payload.type === 'MULTIPLE_CHOICE' && (
        <div className="space-y-2">
          <p className="text-[12px] text-[#5F6368]">Có thể chọn nhiều đáp án.</p>
          {payload.options.map((opt) => {
            const currentKeys =
              response?.type === 'MULTIPLE_CHOICE' ? response.keys ?? [] : [];
            const selected = currentKeys.includes(opt.key);
            const toggle = () => {
              const next = selected
                ? currentKeys.filter((k) => k !== opt.key)
                : [...currentKeys, opt.key].sort();
              onChange(
                { type: 'MULTIPLE_CHOICE', keys: next },
                attachmentFileIds,
              );
            };
            return (
              <button
                key={opt.key}
                type="button"
                disabled={disabled}
                onClick={toggle}
                className={cn(
                  'flex w-full items-start gap-3 rounded-[8px] border px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                  selected
                    ? 'border-[#1A73E8] bg-[#E8F0FE]/70'
                    : 'border-[#DADCE0] bg-white hover:bg-[#F8F9FA]',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border text-[12px] font-semibold',
                    selected
                      ? 'border-[#1A73E8] bg-[#1A73E8] text-white'
                      : 'border-[#DADCE0] bg-[#F8F9FA] text-[#202124]',
                  )}
                >
                  {opt.key}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <ContentBlocksRenderer blocks={opt.content} compact />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 3. TRUE_FALSE */}
      {payload.type === 'TRUE_FALSE' && (
        <div className="flex flex-wrap items-center gap-3">
          {[
            { val: true, label: payload.trueLabel || 'Đúng' },
            { val: false, label: payload.falseLabel || 'Sai' },
          ].map((choice) => {
            const selected =
              response?.type === 'TRUE_FALSE' && response.value === choice.val;
            return (
              <button
                key={String(choice.val)}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange(
                    { type: 'TRUE_FALSE', value: choice.val },
                    attachmentFileIds,
                  )
                }
                className={cn(
                  'rounded-[8px] border px-6 py-2.5 text-[14px] font-medium transition-colors cursor-pointer',
                  selected
                    ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A73E8]'
                    : 'border-[#DADCE0] bg-white text-[#202124] hover:bg-[#F8F9FA]',
                )}
              >
                {choice.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 4. TRUE_FALSE_MULTI */}
      {payload.type === 'TRUE_FALSE_MULTI' && (
        <div className="rounded-[8px] border border-[#DADCE0] divide-y divide-[#DADCE0] overflow-hidden">
          {payload.statements.map((stmt) => {
            const currentValues =
              response?.type === 'TRUE_FALSE_MULTI' ? response.values ?? {} : {};
            const selectedVal = currentValues[stmt.key];
            const setStmt = (val: boolean) => {
              onChange(
                {
                  type: 'TRUE_FALSE_MULTI',
                  values: { ...currentValues, [stmt.key]: val },
                },
                attachmentFileIds,
              );
            };
            return (
              <div
                key={stmt.key}
                className="flex flex-wrap items-center justify-between gap-3 bg-white px-3.5 py-2.5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <span className="mt-0.5 font-mono text-[13px] font-semibold text-[#5F6368]">
                    {stmt.key})
                  </span>
                  <div className="min-w-0 flex-1">
                    <ContentBlocksRenderer blocks={stmt.content} compact />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setStmt(true)}
                    className={cn(
                      'rounded-[6px] border px-3 py-1 text-[12px] font-medium cursor-pointer',
                      selectedVal === true
                        ? 'border-[#137333] bg-[#E6F4EA] text-[#137333]'
                        : 'border-[#DADCE0] bg-white text-[#5F6368] hover:bg-[#F1F3F4]',
                    )}
                  >
                    Đúng
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setStmt(false)}
                    className={cn(
                      'rounded-[6px] border px-3 py-1 text-[12px] font-medium cursor-pointer',
                      selectedVal === false
                        ? 'border-[#C5221F] bg-[#FCE8E6] text-[#C5221F]'
                        : 'border-[#DADCE0] bg-white text-[#5F6368] hover:bg-[#F1F3F4]',
                    )}
                  >
                    Sai
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. SHORT_ANSWER */}
      {payload.type === 'SHORT_ANSWER' && (
        <div className="max-w-[420px]">
          <Input
            label="Câu trả lời của bạn"
            disabled={disabled}
            value={response?.type === 'SHORT_ANSWER' ? response.value ?? '' : ''}
            onChange={(e) =>
              onChange(
                { type: 'SHORT_ANSWER', value: e.target.value },
                attachmentFileIds,
              )
            }
            placeholder={payload.placeholder || 'Nhập đáp án ngắn...'}
          />
        </div>
      )}

      {/* 6. DRAG_AND_DROP */}
      {payload.type === 'DRAG_AND_DROP' && (
        <div className="space-y-3">
          <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-2">
            <div className="text-[12px] font-medium text-[#5F6368]">
              Danh sách thẻ đáp án
            </div>
            <div className="flex flex-wrap gap-2">
              {payload.choices.map((c) => (
                <div
                  key={c.key}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DADCE0] bg-white px-2.5 py-1 text-[13px]"
                >
                  <span className="font-mono text-[11px] font-semibold text-[#1A73E8]">
                    {c.key}:
                  </span>
                  <ContentBlocksRenderer blocks={c.content} compact />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {payload.blanks.map((blank) => {
              const currentMappings =
                response?.type === 'DRAG_AND_DROP' ? response.mappings ?? {} : {};
              const val = currentMappings[blank.key] ?? '';
              const usedElsewhere = new Set(
                payload.allowReuseChoice === false
                  ? Object.entries(currentMappings)
                      .filter(([k, v]) => k !== blank.key && Boolean(v))
                      .map(([, v]) => v)
                  : [],
              );
              return (
                <Select
                  key={blank.key}
                  label={
                    blank.label ? `Ô ${blank.key} · ${blank.label}` : `Ô ${blank.key}`
                  }
                  disabled={disabled}
                  value={val}
                  onChange={(e) => {
                    const next = { ...currentMappings };
                    if (e.target.value) {
                      next[blank.key] = e.target.value;
                    } else {
                      delete next[blank.key];
                    }
                    onChange(
                      { type: 'DRAG_AND_DROP', mappings: next },
                      attachmentFileIds,
                    );
                  }}
                >
                  <option value="">— Chọn thẻ —</option>
                  {payload.choices.map((c) => (
                    <option
                      key={c.key}
                      value={c.key}
                      disabled={usedElsewhere.has(c.key)}
                    >
                      {c.key}
                    </option>
                  ))}
                </Select>
              );
            })}
          </div>
        </div>
      )}

      {/* 7. ESSAY */}
      {payload.type === 'ESSAY' && (
        <div className="space-y-3">
          {payload.parts && payload.parts.length > 0 && (
            <div className="space-y-2 border-l-2 border-[#DADCE0] pl-3">
              {payload.parts.map((part) => (
                <div key={part.label} className="space-y-1">
                  <div className="flex items-center gap-2 text-[13px] font-semibold">
                    <span>Ý {part.label}</span>
                    {part.points !== null && part.points !== undefined && (
                      <Badge tone="neutral">{part.points} đ</Badge>
                    )}
                  </div>
                  <ContentBlocksRenderer blocks={part.content} compact />
                </div>
              ))}
            </div>
          )}

          <Textarea
            label="Bài làm tự luận"
            rows={6}
            disabled={disabled}
            value={response?.type === 'ESSAY' ? response.text ?? '' : ''}
            onChange={(e) =>
              onChange(
                { type: 'ESSAY', text: e.target.value },
                attachmentFileIds,
              )
            }
            placeholder="Trình bày lời giải của bạn..."
          />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#DADCE0] bg-white px-3 text-[12px] font-medium text-[#202124] hover:bg-[#F1F3F4] cursor-pointer',
                  (disabled || uploading) && 'opacity-50 pointer-events-none',
                )}
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                {uploading ? 'Đang tải...' : 'Đính kèm ảnh/PDF bài làm'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadAttachment(file);
                    e.target.value = '';
                  }}
                />
              </label>
              <span className="text-[11px] text-[#5F6368]">
                PNG, JPG, WebP hoặc PDF (tối đa 20MB)
              </span>
            </div>

            {attachmentFileIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachmentFileIds.map((fid, i) => (
                  <div
                    key={fid}
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] px-2.5 py-1 text-[12px]"
                  >
                    <Paperclip className="h-3.5 w-3.5 text-[#5F6368]" strokeWidth={1.75} />
                    <span>{fileNames[fid] || `Tệp đính kèm #${i + 1}`}</span>
                    {!disabled && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(fid)}
                        className="text-[#C5221F] hover:opacity-80 cursor-pointer"
                        aria-label="Gỡ tệp"
                      >
                        <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Instant feedback box for PRACTICE mode */}
      {checkResult && (
        <div
          className={cn(
            'rounded-[8px] border p-3.5 space-y-2 text-[13px]',
            checkResult.correct === true
              ? 'border-[#CEEAD6] bg-[#E6F4EA]/70'
              : checkResult.correct === false
                ? 'border-[#FAD2CF] bg-[#FCE8E6]/70'
                : 'border-[#FEF7E0] bg-[#FEF7E0]/70',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
            <div className="inline-flex items-center gap-1.5">
              {checkResult.correct === true ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#137333]" strokeWidth={2} />
                  <span className="text-[#137333]">Chính xác!</span>
                </>
              ) : checkResult.correct === false ? (
                <>
                  <XCircle className="h-4 w-4 text-[#C5221F]" strokeWidth={2} />
                  <span className="text-[#C5221F]">Chưa đúng</span>
                </>
              ) : (
                <span className="text-[#B06000]">Câu tự luận — chờ giáo viên chấm</span>
              )}
            </div>
            <Badge tone="neutral">
              {checkResult.earnedScore ?? 0} / {checkResult.maxPoints} điểm
            </Badge>
          </div>
          {checkResult.correctAnswer && (
            <div>
              <span className="font-medium text-[#202124]">Đáp án đúng: </span>
              <span className="font-medium text-[#137333]">
                {formatCorrectAnswerText(checkResult.correctAnswer)}
              </span>
            </div>
          )}
          {checkResult.solution && checkResult.solution.length > 0 && (
            <div className="border-t border-[#DADCE0]/60 pt-2 space-y-1">
              <div className="text-[12px] font-semibold text-[#1A73E8]">
                Lời giải
              </div>
              <ContentBlocksRenderer blocks={checkResult.solution} compact />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
