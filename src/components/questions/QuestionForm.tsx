import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { TopicTreeSelect } from '@/components/content/TopicTreeSelect';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { toast } from '@/store/toastStore';
import type { ContentBlock, ContentVisibility } from '@/types/content';
import type {
  CreateQuestionRequest,
  DragDropBlank,
  EssayPart,
  EssayRubricItem,
  QuestionAnswer,
  QuestionDifficulty,
  QuestionOption,
  QuestionPayload,
  QuestionResponse,
  QuestionStatus,
  QuestionType,
} from '@/types/question';

interface QuestionFormProps {
  initial?: QuestionResponse | null;
  defaultSubject?: string;
  defaultGrade?: string;
  defaultTopicId?: string;
  submitLabel?: string;
  loading?: boolean;
  onCancel?: () => void;
  onSubmit: (payload: CreateQuestionRequest) => Promise<void> | void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const STATEMENT_KEYS = ['a', 'b', 'c', 'd', 'e', 'f'];

function makeEmptyOption(key: string, text = ''): QuestionOption {
  return { key, content: [{ type: 'text', text }] };
}

function getNextUniqueKey(
  existingKeys: string[],
  candidates: string[],
  fallbackPrefix: string,
): string {
  const used = new Set(existingKeys.map((k) => k.trim()));
  for (const c of candidates) {
    if (!used.has(c)) return c;
  }
  let n = 1;
  while (used.has(`${fallbackPrefix}${n}`)) n += 1;
  return `${fallbackPrefix}${n}`;
}

function hasDuplicateKeys(keys: string[]): boolean {
  const seen = new Set<string>();
  for (const k of keys) {
    const trimmed = k.trim();
    if (seen.has(trimmed)) return true;
    seen.add(trimmed);
  }
  return false;
}

export function QuestionForm({
  initial,
  defaultSubject = '',
  defaultGrade = '',
  defaultTopicId = '',
  submitLabel = 'Lưu câu hỏi',
  loading = false,
  onCancel,
  onSubmit,
}: QuestionFormProps) {
  const [type, setType] = useState<QuestionType>(initial?.type ?? 'SINGLE_CHOICE');
  const [content, setContent] = useState<ContentBlock[]>(
    initial?.content?.length ? initial.content : [{ type: 'text', text: '' }],
  );
  const [solution, setSolution] = useState<ContentBlock[]>(initial?.solution ?? []);

  // Common metadata
  const [subject, setSubject] = useState(initial?.subject ?? defaultSubject);
  const [grade, setGrade] = useState(initial?.grade ?? defaultGrade);
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | ''>(
    initial ? (initial.difficulty ?? '') : 'RECOGNITION',
  );
  const [topicId, setTopicId] = useState(initial?.topic?.id ?? defaultTopicId);
  const [defaultPoints, setDefaultPoints] = useState(
    initial?.defaultPoints !== null && initial?.defaultPoints !== undefined
      ? String(initial.defaultPoints)
      : initial
        ? ''
        : '0.25',
  );
  const [tagsText, setTagsText] = useState((initial?.tags ?? []).join(', '));
  const [status, setStatus] = useState<QuestionStatus>(initial?.status ?? 'ACTIVE');
  const [visibility, setVisibility] = useState<ContentVisibility>(
    initial?.visibility ?? 'PUBLIC',
  );
  const [markReviewed, setMarkReviewed] = useState(false);

  // SINGLE_CHOICE / MULTIPLE_CHOICE
  const initialOptions =
    initial?.payload.type === 'SINGLE_CHOICE' || initial?.payload.type === 'MULTIPLE_CHOICE'
      ? initial.payload.options
      : [
          makeEmptyOption('A'),
          makeEmptyOption('B'),
          makeEmptyOption('C'),
          makeEmptyOption('D'),
        ];
  const [options, setOptions] = useState<QuestionOption[]>(initialOptions);
  const [shuffleOptions, setShuffleOptions] = useState(
    initial?.payload.type === 'SINGLE_CHOICE' || initial?.payload.type === 'MULTIPLE_CHOICE'
      ? Boolean(initial.payload.shuffleOptions ?? true)
      : true,
  );
  const [partialCredit, setPartialCredit] = useState(
    initial?.payload.type === 'MULTIPLE_CHOICE'
      ? Boolean(initial.payload.partialCredit)
      : false,
  );
  const [singleKey, setSingleKey] = useState(
    initial
      ? initial.answer?.type === 'SINGLE_CHOICE'
        ? initial.answer.key
        : ''
      : 'A',
  );
  const [multiKeys, setMultiKeys] = useState<string[]>(
    initial
      ? initial.answer?.type === 'MULTIPLE_CHOICE'
        ? initial.answer.keys
        : []
      : ['A'],
  );

  // SHORT_ANSWER
  const [saValue, setSaValue] = useState(
    initial?.answer?.type === 'SHORT_ANSWER' ? initial.answer.value : '',
  );
  const [saAcceptable, setSaAcceptable] = useState(
    initial?.answer?.type === 'SHORT_ANSWER'
      ? (initial.answer.acceptable ?? []).join(', ')
      : '',
  );
  const [saUnit, setSaUnit] = useState(
    initial?.answer?.type === 'SHORT_ANSWER' ? initial.answer.unit ?? '' : '',
  );
  const [saTolerance, setSaTolerance] = useState(
    initial?.payload.type === 'SHORT_ANSWER' &&
      initial.payload.numericTolerance !== null &&
      initial.payload.numericTolerance !== undefined
      ? String(initial.payload.numericTolerance)
      : '',
  );
  const [saPlaceholder, setSaPlaceholder] = useState(
    initial?.payload.type === 'SHORT_ANSWER' ? initial.payload.placeholder ?? '' : '',
  );
  const [saCaseSensitive, setSaCaseSensitive] = useState(
    initial?.payload.type === 'SHORT_ANSWER'
      ? Boolean(initial.payload.caseSensitive)
      : false,
  );
  const [saTrim, setSaTrim] = useState(
    initial?.payload.type === 'SHORT_ANSWER'
      ? Boolean(initial.payload.trimWhitespace ?? true)
      : true,
  );

  // ESSAY
  const [essayMaxWords, setEssayMaxWords] = useState(
    initial?.payload.type === 'ESSAY' && initial.payload.maxWords
      ? String(initial.payload.maxWords)
      : '',
  );
  const [essayParts, setEssayParts] = useState<EssayPart[]>(
    initial?.payload.type === 'ESSAY' && initial.payload.parts
      ? initial.payload.parts
      : [],
  );
  const [essayRubric, setEssayRubric] = useState<EssayRubricItem[]>(
    initial?.payload.type === 'ESSAY' && initial.payload.rubric
      ? initial.payload.rubric
      : [],
  );
  const [essayAnswerBlocks, setEssayAnswerBlocks] = useState<ContentBlock[]>(
    initial?.answer?.type === 'ESSAY' ? initial.answer.content : [],
  );

  // TRUE_FALSE
  const [tfTrueLabel, setTfTrueLabel] = useState(
    initial?.payload.type === 'TRUE_FALSE'
      ? initial.payload.trueLabel ?? 'Đúng'
      : 'Đúng',
  );
  const [tfFalseLabel, setTfFalseLabel] = useState(
    initial?.payload.type === 'TRUE_FALSE'
      ? initial.payload.falseLabel ?? 'Sai'
      : 'Sai',
  );
  const [tfAnswer, setTfAnswer] = useState<'true' | 'false' | ''>(
    initial
      ? initial.answer?.type === 'TRUE_FALSE'
        ? (String(initial.answer.value) as 'true' | 'false')
        : ''
      : 'true',
  );

  // TRUE_FALSE_MULTI
  const [statements, setStatements] = useState<QuestionOption[]>(
    initial?.payload.type === 'TRUE_FALSE_MULTI'
      ? initial.payload.statements
      : [makeEmptyOption('a'), makeEmptyOption('b'), makeEmptyOption('c'), makeEmptyOption('d')],
  );
  const [tfmAnswers, setTfmAnswers] = useState<Record<string, boolean | undefined>>(
    initial
      ? initial.answer?.type === 'TRUE_FALSE_MULTI'
        ? initial.answer.values
        : {}
      : { a: true, b: false, c: true, d: false },
  );

  // DRAG_AND_DROP
  const [blanks, setBlanks] = useState<DragDropBlank[]>(
    initial?.payload.type === 'DRAG_AND_DROP'
      ? initial.payload.blanks
      : [{ key: '1', label: 'Ô 1', hint: '' }],
  );
  const [dndChoices, setDndChoices] = useState<QuestionOption[]>(
    initial?.payload.type === 'DRAG_AND_DROP'
      ? initial.payload.choices
      : [makeEmptyOption('c1'), makeEmptyOption('c2')],
  );
  const [allowReuseChoice, setAllowReuseChoice] = useState(
    initial?.payload.type === 'DRAG_AND_DROP'
      ? Boolean(initial.payload.allowReuseChoice)
      : false,
  );
  const [dndMappings, setDndMappings] = useState<Record<string, string>>(
    initial
      ? initial.answer?.type === 'DRAG_AND_DROP'
        ? initial.answer.mappings
        : {}
      : { '1': 'c1' },
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanContent = sanitizeContentBlocks(content);
    if (cleanContent.length === 0) {
      toast.warning('Vui lòng nhập nội dung câu hỏi');
      return;
    }

    const cleanSolution = sanitizeContentBlocks(solution);
    let builtPayload: QuestionPayload;
    let builtAnswer: QuestionAnswer | null = null;

    if (type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE') {
      const normalizedOptions = options.map((opt) => ({
        key: opt.key.trim(),
        content: sanitizeContentBlocks(opt.content),
      }));
      if (normalizedOptions.length < 2) {
        toast.warning('Cần tối thiểu 2 phương án');
        return;
      }
      if (normalizedOptions.some((o) => !o.key || o.content.length === 0)) {
        toast.warning('Mỗi phương án cần có mã và nội dung');
        return;
      }
      if (hasDuplicateKeys(normalizedOptions.map((o) => o.key))) {
        toast.warning('Mã phương án bị trùng, vui lòng kiểm tra lại');
        return;
      }

      if (type === 'SINGLE_CHOICE') {
        builtPayload = {
          type: 'SINGLE_CHOICE',
          options: normalizedOptions,
          shuffleOptions,
        };
        if (singleKey && normalizedOptions.some((o) => o.key === singleKey)) {
          builtAnswer = { type: 'SINGLE_CHOICE', key: singleKey };
        }
      } else {
        builtPayload = {
          type: 'MULTIPLE_CHOICE',
          options: normalizedOptions,
          shuffleOptions,
          partialCredit,
        };
        const validKeys = multiKeys.filter((k) =>
          normalizedOptions.some((o) => o.key === k),
        );
        if (validKeys.length > 0) {
          builtAnswer = { type: 'MULTIPLE_CHOICE', keys: validKeys };
        }
      }
    } else if (type === 'SHORT_ANSWER') {
      builtPayload = {
        type: 'SHORT_ANSWER',
        caseSensitive: saCaseSensitive,
        trimWhitespace: saTrim,
        numericTolerance: saTolerance ? Number(saTolerance) : null,
        placeholder: saPlaceholder.trim() || null,
      };
      if (saValue.trim()) {
        const acceptable = saAcceptable
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        builtAnswer = {
          type: 'SHORT_ANSWER',
          value: saValue.trim(),
          acceptable,
          unit: saUnit.trim() || null,
        };
      }
    } else if (type === 'ESSAY') {
      const normalizedParts = essayParts
        .filter((p) => p.label.trim() && sanitizeContentBlocks(p.content).length > 0)
        .map((p) => {
          const cleanPartAns = p.answer ? sanitizeContentBlocks(p.answer) : [];
          const cleanPartSol = p.solution ? sanitizeContentBlocks(p.solution) : [];
          return {
            label: p.label.trim(),
            content: sanitizeContentBlocks(p.content),
            points: p.points ?? null,
            answer: cleanPartAns.length > 0 ? cleanPartAns : null,
            solution: cleanPartSol.length > 0 ? cleanPartSol : null,
            source: p.source ?? null,
          };
        });
      const normalizedRubric = essayRubric
        .filter((r) => sanitizeContentBlocks(r.criterion).length > 0)
        .map((r) => ({
          criterion: sanitizeContentBlocks(r.criterion),
          points: r.points ?? null,
        }));
      builtPayload = {
        type: 'ESSAY',
        parts: normalizedParts,
        rubric: normalizedRubric,
        maxWords: essayMaxWords ? Number(essayMaxWords) : null,
      };
      const cleanEssayAns = sanitizeContentBlocks(essayAnswerBlocks);
      if (cleanEssayAns.length > 0) {
        builtAnswer = { type: 'ESSAY', content: cleanEssayAns };
      }
    } else if (type === 'TRUE_FALSE') {
      builtPayload = {
        type: 'TRUE_FALSE',
        trueLabel: tfTrueLabel.trim() || 'Đúng',
        falseLabel: tfFalseLabel.trim() || 'Sai',
      };
      if (tfAnswer) {
        builtAnswer = { type: 'TRUE_FALSE', value: tfAnswer === 'true' };
      }
    } else if (type === 'TRUE_FALSE_MULTI') {
      const normalizedStatements = statements.map((s) => ({
        key: s.key.trim(),
        content: sanitizeContentBlocks(s.content),
      }));
      if (normalizedStatements.length < 1 || normalizedStatements.some((s) => !s.key || s.content.length === 0)) {
        toast.warning('Mỗi mệnh đề cần có mã và nội dung');
        return;
      }
      if (hasDuplicateKeys(normalizedStatements.map((s) => s.key))) {
        toast.warning('Mã mệnh đề bị trùng, vui lòng kiểm tra lại');
        return;
      }
      builtPayload = {
        type: 'TRUE_FALSE_MULTI',
        statements: normalizedStatements,
      };
      const mapped: Record<string, boolean> = {};
      for (const s of normalizedStatements) {
        if (tfmAnswers[s.key] !== undefined) {
          mapped[s.key] = Boolean(tfmAnswers[s.key]);
        }
      }
      if (Object.keys(mapped).length > 0) {
        builtAnswer = { type: 'TRUE_FALSE_MULTI', values: mapped };
      }
    } else {
      const normalizedBlanks = blanks
        .map((b) => ({
          key: b.key.trim(),
          label: b.label?.trim() || null,
          hint: b.hint?.trim() || null,
        }))
        .filter((b) => b.key.length > 0);
      const normalizedChoices = dndChoices.map((c) => ({
        key: c.key.trim(),
        content: sanitizeContentBlocks(c.content),
      }));

      if (normalizedBlanks.length === 0) {
        toast.warning('Kéo thả cần ít nhất 1 chỗ khuyết');
        return;
      }
      if (normalizedChoices.length < normalizedBlanks.length) {
        toast.warning('Số thẻ đáp án phải >= số chỗ khuyết');
        return;
      }
      if (normalizedChoices.some((c) => !c.key || c.content.length === 0)) {
        toast.warning('Mỗi thẻ đáp án cần có mã và nội dung');
        return;
      }
      if (hasDuplicateKeys(normalizedBlanks.map((b) => b.key))) {
        toast.warning('Mã chỗ khuyết bị trùng, vui lòng kiểm tra lại');
        return;
      }
      if (hasDuplicateKeys(normalizedChoices.map((c) => c.key))) {
        toast.warning('Mã thẻ đáp án bị trùng, vui lòng kiểm tra lại');
        return;
      }

      const fullText = cleanContent
        .filter((b): b is Extract<ContentBlock, { type: 'text' }> => b.type === 'text')
        .map((b) => b.text)
        .join(' ');
      const missingPlaceholder = normalizedBlanks.find(
        (b) => !fullText.includes(`[[blank:${b.key}]]`),
      );
      if (missingPlaceholder) {
        toast.warning(`Nội dung thiếu [[blank:${missingPlaceholder.key}]]`);
        return;
      }

      builtPayload = {
        type: 'DRAG_AND_DROP',
        blanks: normalizedBlanks,
        choices: normalizedChoices,
        allowReuseChoice,
      };

      const validMappings: Record<string, string> = {};
      for (const b of normalizedBlanks) {
        const chosen = dndMappings[b.key];
        if (chosen && normalizedChoices.some((c) => c.key === chosen)) {
          validMappings[b.key] = chosen;
        }
      }
      if (Object.keys(validMappings).length > 0) {
        if (Object.keys(validMappings).length !== normalizedBlanks.length) {
          toast.warning('Cần ghép đáp án cho tất cả chỗ khuyết');
          return;
        }
        builtAnswer = { type: 'DRAG_AND_DROP', mappings: validMappings };
      }
    }

    const parsedTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    await onSubmit({
      type,
      content: cleanContent,
      payload: builtPayload,
      answer: builtAnswer,
      solution: cleanSolution.length > 0 ? cleanSolution : null,
      defaultPoints: defaultPoints !== '' ? Number(defaultPoints) : null,
      subject: subject.trim() || null,
      grade: grade.trim() || null,
      difficulty: difficulty || null,
      topicId: topicId || null,
      tags: parsedTags,
      status,
      visibility,
      sourceMeta: initial?.sourceMeta ?? null,
      ocrFlags: initial?.ocrFlags
        ? {
            ...initial.ocrFlags,
            needsReview: markReviewed ? false : initial.ocrFlags.needsReview,
          }
        : null,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {initial?.ocrFlags?.needsReview && (
        <div className="rounded-[8px] border border-[#F9AB00] bg-[#FEF7E0] p-3 space-y-2 text-[12px] text-[#B06000]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">Cần rà soát OCR</span>
            <label className="inline-flex items-center gap-1.5 font-medium text-[#202124] cursor-pointer">
              <input
                type="checkbox"
                checked={markReviewed}
                onChange={(e) => setMarkReviewed(e.target.checked)}
              />
              Đã rà soát
            </label>
          </div>
          {initial.ocrFlags.warnings && initial.ocrFlags.warnings.length > 0 && (
            <ul className="list-disc pl-4 space-y-0.5">
              {initial.ocrFlags.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Select
          label="Loại câu hỏi"
          value={type}
          onChange={(e) => setType(e.target.value as QuestionType)}
        >
          <option value="SINGLE_CHOICE">Trắc nghiệm 1 đáp án</option>
          <option value="MULTIPLE_CHOICE">Trắc nghiệm nhiều đáp án</option>
          <option value="SHORT_ANSWER">Trả lời ngắn</option>
          <option value="ESSAY">Tự luận</option>
          <option value="TRUE_FALSE">Đúng / Sai</option>
          <option value="TRUE_FALSE_MULTI">Đúng / Sai nhiều ý</option>
          <option value="DRAG_AND_DROP">Kéo thả</option>
        </Select>

        <Select
          label="Mức độ"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty | '')}
        >
          <option value="">Chưa phân loại</option>
          <option value="RECOGNITION">Mức 1 · Nhận biết</option>
          <option value="COMPREHENSION">Mức 2 · Thông hiểu</option>
          <option value="APPLICATION">Mức 3 · Vận dụng</option>
          <option value="HIGH_APPLICATION">Mức 4 · Vận dụng cao</option>
        </Select>

        <Input
          label="Điểm mặc định"
          type="number"
          step="0.05"
          min="0"
          value={defaultPoints}
          onChange={(e) => setDefaultPoints(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <TopicTreeSelect
          label="Topic"
          value={topicId}
          onChange={setTopicId}
          placeholder="Không chọn"
        />
        <Input
          label="Môn học"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Toán học"
        />
        <Input
          label="Khối / Lớp"
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
          placeholder="12"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Select
          label="Trạng thái"
          value={status}
          onChange={(e) => setStatus(e.target.value as QuestionStatus)}
        >
          <option value="ACTIVE">Hoạt động</option>
          <option value="DRAFT">Bản nháp</option>
          <option value="ARCHIVED">Lưu trữ</option>
        </Select>

        <Select
          label="Hiển thị"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as ContentVisibility)}
        >
          <option value="PUBLIC">Công khai</option>
          <option value="PRIVATE">Riêng tư</option>
        </Select>

        <Input
          label="Thẻ (tags)"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          placeholder="ham-so, cuc-tri"
        />
      </div>

      <ContentBlocksEditor
        label="Nội dung câu hỏi"
        value={content}
        onChange={setContent}
        blankKeys={
          type === 'DRAG_AND_DROP'
            ? blanks.map((b) => b.key.trim()).filter(Boolean)
            : undefined
        }
        visibility={visibility}
      />

      {(type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE') && (
        <div className="space-y-3 rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[#202124]">
              Phương án trả lời
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-[12px] text-[#202124]">
                <input
                  type="checkbox"
                  checked={shuffleOptions}
                  onChange={(e) => setShuffleOptions(e.target.checked)}
                />
                Trộn đáp án
              </label>
              {type === 'MULTIPLE_CHOICE' && (
                <label className="inline-flex items-center gap-1.5 text-[12px] text-[#202124]">
                  <input
                    type="checkbox"
                    checked={partialCredit}
                    onChange={(e) => setPartialCredit(e.target.checked)}
                  />
                  Tính điểm thành phần
                </label>
              )}
              {type === 'SINGLE_CHOICE' && singleKey !== '' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSingleKey('')}
                >
                  Bỏ đáp án
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => {
                  const nextKey = getNextUniqueKey(
                    options.map((o) => o.key),
                    OPTION_KEYS,
                    'O',
                  );
                  setOptions([...options, makeEmptyOption(nextKey)]);
                }}
              >
                Thêm phương án
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            {options.map((opt, idx) => {
              const checked =
                type === 'SINGLE_CHOICE'
                  ? singleKey === opt.key
                  : multiKeys.includes(opt.key);
              return (
                <div
                  key={idx}
                  className="rounded-[6px] border border-[#DADCE0] bg-white p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <label className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#202124] cursor-pointer">
                        <input
                          type={type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'}
                          name="correct-option"
                          checked={checked}
                          onChange={(e) => {
                            if (type === 'SINGLE_CHOICE') {
                              setSingleKey(opt.key);
                            } else if (e.target.checked) {
                              setMultiKeys([...multiKeys, opt.key]);
                            } else {
                              setMultiKeys(multiKeys.filter((k) => k !== opt.key));
                            }
                          }}
                        />
                        Đáp án đúng
                      </label>
                      <input
                        type="text"
                        value={opt.key}
                        onChange={(e) => {
                          const oldKey = opt.key;
                          const newKey = e.target.value;
                          const next = [...options];
                          next[idx] = { ...opt, key: newKey };
                          setOptions(next);
                          if (oldKey && oldKey !== newKey) {
                            if (singleKey === oldKey) {
                              setSingleKey(newKey);
                            }
                            if (multiKeys.includes(oldKey)) {
                              setMultiKeys(
                                multiKeys.map((k) => (k === oldKey ? newKey : k)),
                              );
                            }
                          }
                        }}
                        className="h-7 w-14 rounded-[4px] border border-[#DADCE0] px-2 text-center font-mono text-[12px] font-semibold"
                      />
                    </div>
                    {options.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setOptions(options.filter((_, i) => i !== idx))
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>

                  <ContentBlocksEditor
                    value={opt.content}
                    compact
                    visibility={visibility}
                    onChange={(blocks) => {
                      const next = [...options];
                      next[idx] = { ...opt, content: blocks };
                      setOptions(next);
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {type === 'SHORT_ANSWER' && (
        <div className="space-y-3 rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3.5">
          <div className="text-[13px] font-semibold text-[#202124]">
            Đáp án trả lời ngắn
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Đáp án chuẩn"
              value={saValue}
              onChange={(e) => setSaValue(e.target.value)}
              placeholder="42"
            />
            <Input
              label="Đơn vị"
              value={saUnit}
              onChange={(e) => setSaUnit(e.target.value)}
              placeholder="cm"
            />
            <Input
              label="Dung sai số"
              type="number"
              step="0.01"
              min="0"
              value={saTolerance}
              onChange={(e) => setSaTolerance(e.target.value)}
              placeholder="0.01"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Giá trị chấp nhận khác"
              value={saAcceptable}
              onChange={(e) => setSaAcceptable(e.target.value)}
              placeholder="42.0, 42,0"
            />
            <Input
              label="Placeholder"
              value={saPlaceholder}
              onChange={(e) => setSaPlaceholder(e.target.value)}
              placeholder="Nhập kết quả"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 text-[12px] text-[#202124]">
              <input
                type="checkbox"
                checked={saCaseSensitive}
                onChange={(e) => setSaCaseSensitive(e.target.checked)}
              />
              Phân biệt hoa thường
            </label>
            <label className="inline-flex items-center gap-1.5 text-[12px] text-[#202124]">
              <input
                type="checkbox"
                checked={saTrim}
                onChange={(e) => setSaTrim(e.target.checked)}
              />
              Bỏ khoảng trắng thừa
            </label>
          </div>
        </div>
      )}

      {type === 'TRUE_FALSE' && (
        <div className="space-y-3 rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Nhãn Đúng"
              value={tfTrueLabel}
              onChange={(e) => setTfTrueLabel(e.target.value)}
            />
            <Input
              label="Nhãn Sai"
              value={tfFalseLabel}
              onChange={(e) => setTfFalseLabel(e.target.value)}
            />
            <Select
              label="Đáp án đúng"
              value={tfAnswer}
              onChange={(e) =>
                setTfAnswer(e.target.value as 'true' | 'false' | '')
              }
            >
              <option value="">Chưa chọn</option>
              <option value="true">{tfTrueLabel || 'Đúng'}</option>
              <option value="false">{tfFalseLabel || 'Sai'}</option>
            </Select>
          </div>
        </div>
      )}

      {type === 'TRUE_FALSE_MULTI' && (
        <div className="space-y-3 rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#202124]">
              Các mệnh đề Đúng / Sai
            </span>
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => {
                const nextKey = getNextUniqueKey(
                  statements.map((s) => s.key),
                  STATEMENT_KEYS,
                  's',
                );
                setStatements([...statements, makeEmptyOption(nextKey)]);
                setTfmAnswers({ ...tfmAnswers, [nextKey]: true });
              }}
            >
              Thêm ý
            </Button>
          </div>
          <div className="space-y-2.5">
            {statements.map((stmt, idx) => (
              <div
                key={idx}
                className="rounded-[6px] border border-[#DADCE0] bg-white p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={stmt.key}
                      onChange={(e) => {
                        const oldKey = stmt.key;
                        const newKey = e.target.value;
                        const next = [...statements];
                        next[idx] = { ...stmt, key: newKey };
                        setStatements(next);
                        if (oldKey && oldKey !== newKey && oldKey in tfmAnswers) {
                          const updated = { ...tfmAnswers };
                          updated[newKey] = updated[oldKey];
                          delete updated[oldKey];
                          setTfmAnswers(updated);
                        }
                      }}
                      className="h-7 w-14 rounded-[4px] border border-[#DADCE0] px-2 text-center font-mono text-[12px] font-semibold"
                    />
                    <Select
                      containerClassName="w-28 shrink-0"
                      value={
                        tfmAnswers[stmt.key] === undefined
                          ? ''
                          : String(tfmAnswers[stmt.key])
                      }
                      onChange={(e) =>
                        setTfmAnswers({
                          ...tfmAnswers,
                          [stmt.key]:
                            e.target.value === ''
                              ? undefined
                              : e.target.value === 'true',
                        })
                      }
                      className="h-7 text-[12px]"
                    >
                      <option value="">Chưa chọn</option>
                      <option value="true">Đúng</option>
                      <option value="false">Sai</option>
                    </Select>
                  </div>
                  {statements.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setStatements(statements.filter((_, i) => i !== idx))
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
                <ContentBlocksEditor
                  value={stmt.content}
                  compact
                  visibility={visibility}
                  onChange={(blocks) => {
                    const next = [...statements];
                    next[idx] = { ...stmt, content: blocks };
                    setStatements(next);
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {type === 'DRAG_AND_DROP' && (
        <div className="space-y-4 rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[#202124]">
              Chỗ khuyết & Thẻ kéo
            </span>
            <label className="inline-flex items-center gap-1.5 text-[12px] text-[#202124]">
              <input
                type="checkbox"
                checked={allowReuseChoice}
                onChange={(e) => setAllowReuseChoice(e.target.checked)}
              />
              Dùng lại thẻ
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#5F6368]">
                Danh sách chỗ khuyết
              </span>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => {
                  const key = getNextUniqueKey(
                    blanks.map((b) => b.key),
                    [],
                    '',
                  );
                  setBlanks([
                    ...blanks,
                    { key, label: `Ô ${key}`, hint: '' },
                  ]);
                }}
              >
                Thêm chỗ khuyết
              </Button>
            </div>
            {blanks.map((blank, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-[6px] border border-[#DADCE0] bg-white p-2"
              >
                <div className="sm:col-span-3">
                  <Input
                    placeholder="key (1, 2...)"
                    value={blank.key}
                    onChange={(e) => {
                      const oldKey = blank.key;
                      const newKey = e.target.value;
                      const next = [...blanks];
                      next[idx] = { ...blank, key: newKey };
                      setBlanks(next);
                      if (oldKey && oldKey !== newKey && oldKey in dndMappings) {
                        const updated = { ...dndMappings };
                        updated[newKey] = updated[oldKey];
                        delete updated[oldKey];
                        setDndMappings(updated);
                      }
                    }}
                  />
                </div>
                <div className="sm:col-span-4">
                  <Input
                    placeholder="Nhãn"
                    value={blank.label || ''}
                    onChange={(e) => {
                      const next = [...blanks];
                      next[idx] = { ...blank, label: e.target.value };
                      setBlanks(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-4">
                  <Select
                    value={dndMappings[blank.key] || ''}
                    onChange={(e) =>
                      setDndMappings({
                        ...dndMappings,
                        [blank.key]: e.target.value,
                      })
                    }
                  >
                    <option value="">Đáp án thẻ</option>
                    {dndChoices.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.key}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  {blanks.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setBlanks(blanks.filter((_, i) => i !== idx))
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#5F6368]">
                Thẻ đáp án (số thẻ ≥ {blanks.length})
              </span>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => {
                  const key = getNextUniqueKey(
                    dndChoices.map((c) => c.key),
                    [],
                    'c',
                  );
                  setDndChoices([...dndChoices, makeEmptyOption(key)]);
                }}
              >
                Thêm thẻ
              </Button>
            </div>
            {dndChoices.map((choice, idx) => (
              <div
                key={idx}
                className="rounded-[6px] border border-[#DADCE0] bg-white p-2 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={choice.key}
                    onChange={(e) => {
                      const oldKey = choice.key;
                      const newKey = e.target.value;
                      const next = [...dndChoices];
                      next[idx] = { ...choice, key: newKey };
                      setDndChoices(next);
                      if (oldKey && oldKey !== newKey) {
                        const updated = { ...dndMappings };
                        let changed = false;
                        for (const [bKey, cKey] of Object.entries(updated)) {
                          if (cKey === oldKey) {
                            updated[bKey] = newKey;
                            changed = true;
                          }
                        }
                        if (changed) setDndMappings(updated);
                      }
                    }}
                    className="h-7 w-16 rounded-[4px] border border-[#DADCE0] px-2 text-center font-mono text-[12px] font-semibold"
                  />
                  {dndChoices.length > blanks.length && (
                    <button
                      type="button"
                      onClick={() =>
                        setDndChoices(dndChoices.filter((_, i) => i !== idx))
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
                <ContentBlocksEditor
                  value={choice.content}
                  compact
                  visibility={visibility}
                  onChange={(blocks) => {
                    const next = [...dndChoices];
                    next[idx] = { ...choice, content: blocks };
                    setDndChoices(next);
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {type === 'ESSAY' && (
        <div className="space-y-3 rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Giới hạn số từ"
              type="number"
              min="1"
              value={essayMaxWords}
              onChange={(e) => setEssayMaxWords(e.target.value)}
            />
            <div className="flex items-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() =>
                  setEssayParts([
                    ...essayParts,
                    {
                      label: getNextUniqueKey(
                        essayParts.map((p) => p.label),
                        STATEMENT_KEYS,
                        'p',
                      ),
                      content: [{ type: 'text', text: '' }],
                      points: null,
                    },
                  ])
                }
              >
                Thêm ý nhỏ
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() =>
                  setEssayRubric([
                    ...essayRubric,
                    { criterion: [{ type: 'text', text: '' }], points: null },
                  ])
                }
              >
                Thêm biểu điểm
              </Button>
            </div>
          </div>

          {essayParts.map((part, idx) => (
            <div
              key={idx}
              className="rounded-[6px] border border-[#DADCE0] bg-white p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Input
                    containerClassName="w-24 shrink-0"
                    placeholder="Ý (a, b...)"
                    value={part.label}
                    onChange={(e) => {
                      const next = [...essayParts];
                      next[idx] = { ...part, label: e.target.value };
                      setEssayParts(next);
                    }}
                  />
                  <Input
                    containerClassName="w-24 shrink-0"
                    type="number"
                    step="0.25"
                    placeholder="Điểm"
                    value={part.points ?? ''}
                    onChange={(e) => {
                      const next = [...essayParts];
                      next[idx] = {
                        ...part,
                        points: e.target.value ? Number(e.target.value) : null,
                      };
                      setEssayParts(next);
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEssayParts(essayParts.filter((_, i) => i !== idx))
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
              <ContentBlocksEditor
                value={part.content}
                compact
                visibility={visibility}
                onChange={(blocks) => {
                  const next = [...essayParts];
                  next[idx] = { ...part, content: blocks };
                  setEssayParts(next);
                }}
              />
              <ContentBlocksEditor
                label={`Đáp án ý ${part.label}`}
                value={part.answer ?? []}
                compact
                visibility={visibility}
                onChange={(blocks) => {
                  const next = [...essayParts];
                  next[idx] = { ...part, answer: blocks };
                  setEssayParts(next);
                }}
              />
              <ContentBlocksEditor
                label={`Lời giải ý ${part.label}`}
                value={part.solution ?? []}
                compact
                visibility={visibility}
                onChange={(blocks) => {
                  const next = [...essayParts];
                  next[idx] = { ...part, solution: blocks };
                  setEssayParts(next);
                }}
              />
            </div>
          ))}

          {essayRubric.map((item, idx) => (
            <div
              key={idx}
              className="rounded-[6px] border border-[#DADCE0] bg-white p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <Input
                  containerClassName="w-32 shrink-0"
                  type="number"
                  step="0.25"
                  placeholder="Điểm tiêu chí"
                  value={item.points ?? ''}
                  onChange={(e) => {
                    const next = [...essayRubric];
                    next[idx] = {
                      ...item,
                      points: e.target.value ? Number(e.target.value) : null,
                    };
                    setEssayRubric(next);
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    setEssayRubric(essayRubric.filter((_, i) => i !== idx))
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
              <ContentBlocksEditor
                value={item.criterion}
                compact
                visibility={visibility}
                onChange={(blocks) => {
                  const next = [...essayRubric];
                  next[idx] = { ...item, criterion: blocks };
                  setEssayRubric(next);
                }}
              />
            </div>
          ))}

          <ContentBlocksEditor
            label="Đáp án mẫu"
            value={essayAnswerBlocks}
            onChange={setEssayAnswerBlocks}
            compact
            visibility={visibility}
          />
        </div>
      )}

      <ContentBlocksEditor
        label="Lời giải chi tiết"
        value={solution}
        onChange={setSolution}
        compact
        visibility={visibility}
      />

      <div className="flex items-center justify-end gap-2 border-t border-[#DADCE0] pt-4">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Hủy
          </Button>
        )}
        <Button type="submit" variant="primary" loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
