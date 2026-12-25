import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  Play,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { examMatricesApi } from '@/api/examMatrices.api';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { TopicTreeSelect } from '@/components/content/TopicTreeSelect';
import { MatrixPreviewGenerateModal } from '@/components/matrix/MatrixPreviewGenerateModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { formatQuestionType } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentBlock, ContentVisibility } from '@/types/content';
import type {
  ExamMatrixStatus,
  MatrixAvailabilityResponse,
  MatrixCellDefinition,
  MatrixCellReportResponse,
  MatrixGroupDifficultyMode,
  MatrixGroupMatchMode,
  MatrixItemKind,
  MatrixSectionDefinition,
} from '@/types/examMatrix';
import type { QuestionDifficulty, QuestionType } from '@/types/question';

const ALL_QUESTION_TYPES: QuestionType[] = [
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'TRUE_FALSE_MULTI',
  'SHORT_ANSWER',
  'DRAG_AND_DROP',
  'ESSAY',
];

interface CellDraft {
  uid: string;
  itemKind: MatrixItemKind;
  count: string;
  label: string;
  topicId: string;
  topicMissing: boolean;
  includeSubTopics: boolean;
  inheritMatrixFilters: boolean;
  difficulty: QuestionDifficulty | '';
  questionTypes: QuestionType[];
  tagsText: string;
  requireAnswer: boolean;
  requireSolution: boolean;
  minGroupSize: string;
  maxGroupSize: string;
  groupTypeMatchMode: MatrixGroupMatchMode;
  groupDifficultyMatchMode: MatrixGroupDifficultyMode;
  pointsPerItem: string;
}

interface SectionDraft {
  uid: string;
  label: string;
  title: string;
  points: string;
  shuffleItems: boolean;
  sortByDifficulty: boolean;
  resetDisplayNumber: boolean;
  introduction: ContentBlock[];
  cells: CellDraft[];
}

let uidCounter = 1;
const nextUid = () => `m_${uidCounter++}`;

function makeEmptyCell(): CellDraft {
  return {
    uid: nextUid(),
    itemKind: 'SINGLE_QUESTION',
    count: '5',
    label: '',
    topicId: '',
    topicMissing: false,
    includeSubTopics: true,
    inheritMatrixFilters: true,
    difficulty: '',
    questionTypes: [],
    tagsText: '',
    requireAnswer: false,
    requireSolution: false,
    minGroupSize: '',
    maxGroupSize: '',
    groupTypeMatchMode: 'ALL_CHILDREN',
    groupDifficultyMatchMode: 'AVERAGE_ROUNDED',
    pointsPerItem: '',
  };
}

function makeEmptySection(index: number): SectionDraft {
  return {
    uid: nextUid(),
    label: `Phần ${index + 1}`,
    title: '',
    points: '',
    shuffleItems: false,
    sortByDifficulty: true,
    resetDisplayNumber: false,
    introduction: [],
    cells: [makeEmptyCell()],
  };
}

function toSectionPayloads(sections: SectionDraft[]): MatrixSectionDefinition[] {
  return sections.map((sec) => {
    const cleanIntro = sanitizeContentBlocks(sec.introduction);
    const cells: MatrixCellDefinition[] = sec.cells.map((c) => {
      const tags = c.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const countNum = Math.max(1, Math.min(500, Number(c.count) || 1));
      return {
        itemKind: c.itemKind,
        count: countNum,
        topicId: c.topicId || null,
        includeSubTopics: c.includeSubTopics,
        inheritMatrixFilters: c.inheritMatrixFilters,
        difficulty: c.difficulty || null,
        questionTypes: c.questionTypes.length > 0 ? c.questionTypes : null,
        tags: tags.length > 0 ? tags : null,
        requireAnswer: c.requireAnswer,
        requireSolution: c.requireSolution,
        minGroupSize:
          c.itemKind === 'QUESTION_GROUP' && c.minGroupSize.trim()
            ? Number(c.minGroupSize)
            : null,
        maxGroupSize:
          c.itemKind === 'QUESTION_GROUP' && c.maxGroupSize.trim()
            ? Number(c.maxGroupSize)
            : null,
        groupTypeMatchMode:
          c.itemKind === 'QUESTION_GROUP' ? c.groupTypeMatchMode : null,
        groupDifficultyMatchMode:
          c.itemKind === 'QUESTION_GROUP' ? c.groupDifficultyMatchMode : null,
        pointsPerItem: c.pointsPerItem.trim() ? Number(c.pointsPerItem) : null,
        label: c.label.trim() || null,
      };
    });
    return {
      label: sec.label.trim() || null,
      title: sec.title.trim() || null,
      introduction: cleanIntro.length > 0 ? cleanIntro : null,
      points: sec.points.trim() ? Number(sec.points) : null,
      shuffleItems: sec.shuffleItems,
      sortByDifficulty: sec.sortByDifficulty,
      resetDisplayNumber: sec.resetDisplayNumber,
      cells,
    };
  });
}

export function ExamMatrixBuilderPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const matrixQuery = useQuery({
    queryKey: ['exam-matrix', id],
    queryFn: () => examMatricesApi.getMatrix(id!, true),
    enabled: Boolean(id),
  });

  const existing = matrixQuery.data;
  const canEdit = isNew
    ? true
    : Boolean(
        existing &&
          (user?.role === 'ADMIN' || existing.ownerId === user?.id),
      );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [examType, setExamType] = useState('');
  const [schoolYear, setSchoolYear] = useState('');
  const [organization, setOrganization] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [totalPoints, setTotalPoints] = useState('10');
  const [visibility, setVisibility] = useState<ContentVisibility>('PRIVATE');
  const [status, setStatus] = useState<ExamMatrixStatus>('ACTIVE');
  const [instructions, setInstructions] = useState<ContentBlock[]>([]);
  const [closing, setClosing] = useState<ContentBlock[]>([]);
  const [showInstructionsEditor, setShowInstructionsEditor] = useState(false);
  const [sections, setSections] = useState<SectionDraft[]>([makeEmptySection(0)]);

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkingInline, setCheckingInline] = useState(false);
  const [availability, setAvailability] =
    useState<MatrixAvailabilityResponse | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [hydratedId, setHydratedId] = useState<string | null>(null);

  useEffect(() => {
    setAvailability(null);
    setGenerateOpen(false);
    setHydratedId(null);
    if (!id) {
      setTitle('');
      setDescription('');
      setSubject('');
      setGrade('');
      setExamType('');
      setSchoolYear('');
      setOrganization('');
      setDurationMinutes('90');
      setTotalPoints('10');
      setVisibility('PRIVATE');
      setStatus('ACTIVE');
      setInstructions([]);
      setClosing([]);
      setShowInstructionsEditor(false);
      setSections([makeEmptySection(0)]);
      setDirty(false);
    }
  }, [id]);

  useEffect(() => {
    if (!existing || hydratedId === existing.id) return;
    setTitle(existing.title);
    setDescription(existing.description || '');
    setSubject(existing.subject || '');
    setGrade(existing.grade || '');
    setExamType(existing.examType || '');
    setSchoolYear(existing.schoolYear || '');
    setOrganization(existing.organization || '');
    setDurationMinutes(
      existing.durationMinutes ? String(existing.durationMinutes) : '',
    );
    setTotalPoints(
      existing.totalPoints !== null && existing.totalPoints !== undefined
        ? String(existing.totalPoints)
        : '',
    );
    setVisibility(existing.visibility);
    setStatus(existing.status);
    setInstructions(existing.instructions || []);
    setClosing(existing.closing || []);
    setShowInstructionsEditor(
      Boolean(existing.instructions?.length || existing.closing?.length),
    );
    setSections(
      existing.sections.map((sec) => ({
        uid: nextUid(),
        label: sec.label || '',
        title: sec.title || '',
        points:
          sec.points !== null && sec.points !== undefined ? String(sec.points) : '',
        shuffleItems: sec.shuffleItems,
        sortByDifficulty: sec.sortByDifficulty,
        resetDisplayNumber: sec.resetDisplayNumber,
        introduction: sec.introduction || [],
        cells: sec.cells.map((c) => ({
          uid: nextUid(),
          itemKind: c.itemKind,
          count: String(c.count),
          label: c.label || '',
          topicId: c.topicId || '',
          topicMissing: c.topicMissing,
          includeSubTopics: c.includeSubTopics,
          inheritMatrixFilters: c.inheritMatrixFilters,
          difficulty: c.difficulty || '',
          questionTypes: c.questionTypes || [],
          tagsText: (c.tags || []).join(', '),
          requireAnswer: c.requireAnswer,
          requireSolution: c.requireSolution,
          minGroupSize:
            c.minGroupSize !== null && c.minGroupSize !== undefined
              ? String(c.minGroupSize)
              : '',
          maxGroupSize:
            c.maxGroupSize !== null && c.maxGroupSize !== undefined
              ? String(c.maxGroupSize)
              : '',
          groupTypeMatchMode: c.groupTypeMatchMode || 'ALL_CHILDREN',
          groupDifficultyMatchMode:
            c.groupDifficultyMatchMode || 'AVERAGE_ROUNDED',
          pointsPerItem:
            c.pointsPerItem !== null && c.pointsPerItem !== undefined
              ? String(c.pointsPerItem)
              : '',
        })),
      })),
    );
    setDirty(false);
    setHydratedId(existing.id);
  }, [existing, hydratedId]);

  const markDirty = () => {
    setDirty(true);
    setAvailability(null);
  };

  const sectionPayloads = useMemo(() => toSectionPayloads(sections), [sections]);

  const cellReportMap = useMemo(() => {
    const map = new Map<string, MatrixCellReportResponse>();
    for (const r of availability?.cellReports ?? []) {
      map.set(`${r.sectionIndex}:${r.cellIndex}`, r);
    }
    return map;
  }, [availability]);

  const updateSection = (sIdx: number, patch: Partial<SectionDraft>) => {
    setSections((prev) =>
      prev.map((sec, idx) => (idx === sIdx ? { ...sec, ...patch } : sec)),
    );
    markDirty();
  };

  const moveSection = (sIdx: number, dir: -1 | 1) => {
    const target = sIdx + dir;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(sIdx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    markDirty();
  };

  const removeSection = (sIdx: number) => {
    if (sections.length <= 1) {
      toast.warning('Ma trận phải có ít nhất 1 phần thi');
      return;
    }
    setSections((prev) => prev.filter((_, idx) => idx !== sIdx));
    markDirty();
  };

  const addCell = (sIdx: number) => {
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === sIdx ? { ...sec, cells: [...sec.cells, makeEmptyCell()] } : sec,
      ),
    );
    markDirty();
  };

  const duplicateCell = (sIdx: number, cIdx: number) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== sIdx) return sec;
        const copy: CellDraft = {
          ...sec.cells[cIdx],
          uid: nextUid(),
          questionTypes: [...sec.cells[cIdx].questionTypes],
        };
        const nextCells = [...sec.cells];
        nextCells.splice(cIdx + 1, 0, copy);
        return { ...sec, cells: nextCells };
      }),
    );
    markDirty();
  };

  const removeCell = (sIdx: number, cIdx: number) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== sIdx) return sec;
        if (sec.cells.length <= 1) {
          toast.warning('Mỗi phần thi cần ít nhất 1 ô ma trận');
          return sec;
        }
        return { ...sec, cells: sec.cells.filter((_, i) => i !== cIdx) };
      }),
    );
    markDirty();
  };

  const updateCell = (sIdx: number, cIdx: number, patch: Partial<CellDraft>) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== sIdx) return sec;
        return {
          ...sec,
          cells: sec.cells.map((c, i) => (i === cIdx ? { ...c, ...patch } : c)),
        };
      }),
    );
    markDirty();
  };

  const toggleQuestionType = (sIdx: number, cIdx: number, qType: QuestionType) => {
    const current = sections[sIdx].cells[cIdx].questionTypes;
    const next = current.includes(qType)
      ? current.filter((t) => t !== qType)
      : [...current, qType];
    updateCell(sIdx, cIdx, { questionTypes: next });
  };

  const handleCheckInline = async () => {
    setCheckingInline(true);
    try {
      const res = await examMatricesApi.checkInlineAvailability({
        subject: subject.trim() || null,
        grade: grade.trim() || null,
        sections: sectionPayloads,
        visibilityScope: 'ALL_ACCESSIBLE',
      });
      setAvailability(res);
      if (res.feasible) {
        toast.success(`Đủ câu hỏi (${res.estimatedTotalQuestions} câu dự kiến)`);
      } else {
        toast.warning(`Thiếu ${res.totalShortageItems} mục trong kho câu hỏi`);
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCheckingInline(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.warning('Vui lòng nhập tiêu đề mẫu ma trận');
      return;
    }
    setSaving(true);
    try {
      const cleanInstructions = sanitizeContentBlocks(instructions);
      const cleanClosing = sanitizeContentBlocks(closing);
      const basePayload = {
        title: title.trim(),
        description: description.trim() || null,
        subject: subject.trim() || null,
        grade: grade.trim() || null,
        examType: examType.trim() || null,
        schoolYear: schoolYear.trim() || null,
        organization: organization.trim() || null,
        durationMinutes: durationMinutes ? Number(durationMinutes) : null,
        totalPoints: totalPoints ? Number(totalPoints) : null,
        instructions: cleanInstructions.length > 0 ? cleanInstructions : null,
        closing: cleanClosing.length > 0 ? cleanClosing : null,
        sections: sectionPayloads,
        visibility,
      };
      if (isNew) {
        const created = await examMatricesApi.createMatrix(basePayload);
        toast.success(`Đã tạo mẫu ma trận ID ${created.numericId}`);
        await queryClient.invalidateQueries({ queryKey: ['exam-matrices'] });
        setDirty(false);
        navigate(`/exam-matrices/${created.id}`, { replace: true });
      } else if (id) {
        await examMatricesApi.updateMatrix(id, { ...basePayload, status });
        toast.success('Đã lưu mẫu ma trận');
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['exam-matrices'] }),
          queryClient.invalidateQueries({ queryKey: ['exam-matrix', id] }),
        ]);
        setDirty(false);
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleClone = async () => {
    if (!id) return;
    try {
      const cloned = await examMatricesApi.cloneMatrix(id);
      toast.success(`Đã nhân bản thành mẫu ID ${cloned.numericId}`);
      await queryClient.invalidateQueries({ queryKey: ['exam-matrices'] });
      navigate(`/exam-matrices/${cloned.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  if (!isNew && matrixQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (!isNew && matrixQuery.isError) {
    return (
      <QueryErrorState
        error={matrixQuery.error}
        onRetry={() => void matrixQuery.refetch()}
      />
    );
  }

  if (!isNew && !existing) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-[14px] text-[#5F6368]">Không tìm thấy mẫu ma trận</p>
        <Button variant="secondary" onClick={() => navigate('/exam-matrices')}>
          Quay lại danh sách
        </Button>
      </Card>
    );
  }

  const useInlineForGenerate = isNew || dirty;

  return (
    <div className="space-y-5">
      {/* Header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/exam-matrices')}
          >
            Ma trận đề
          </Button>
          {existing && (
            <Badge tone="neutral" className="font-mono">
              ID {existing.numericId}
            </Badge>
          )}
          <h1 className="truncate text-[20px] font-semibold text-[#202124]">
            {isNew ? 'Tạo ma trận đề thi' : existing?.title}
          </h1>
          {dirty && <Badge tone="warning">Chưa lưu</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            icon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
            onClick={handleCheckInline}
            loading={checkingInline}
          >
            Kiểm tra kho
          </Button>
          <Button
            variant="soft"
            icon={<Play className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => setGenerateOpen(true)}
          >
            Sinh thử & Tạo đề
          </Button>
          {!isNew && !canEdit && (
            <Button
              variant="primary"
              icon={<Copy className="h-4 w-4" strokeWidth={1.75} />}
              onClick={handleClone}
            >
              Nhân bản để sửa
            </Button>
          )}
          {canEdit && (
            <Button
              variant="primary"
              icon={<Save className="h-4 w-4" strokeWidth={1.75} />}
              onClick={handleSave}
              loading={saving}
            >
              Lưu ma trận
            </Button>
          )}
        </div>
      </div>

      {/* Availability summary banner */}
      {availability && (
        <div
          className={`rounded-[8px] border p-3.5 text-[13px] space-y-1.5 ${
            availability.feasible
              ? 'border-[#CEEAD6] bg-[#E6F4EA]/70 text-[#137333]'
              : 'border-[#FAD2CF] bg-[#FCE8E6]/70 text-[#C5221F]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 font-medium">
            {availability.feasible ? (
              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
            ) : (
              <AlertTriangle className="h-4 w-4" strokeWidth={2} />
            )}
            <span>
              {availability.feasible
                ? 'Kho câu hỏi đủ điều kiện sinh đề'
                : `Thiếu ${availability.totalShortageItems} mục câu hỏi / nhóm câu hỏi`}
            </span>
            <Badge tone="neutral">
              Phân bổ: {availability.totalAllocatedItems}/
              {availability.totalRequestedItems}
            </Badge>
            <Badge tone="blue">
              Dự kiến: {availability.estimatedTotalQuestions} câu
            </Badge>
          </div>
          {availability.warnings.length > 0 && (
            <ul className="list-disc pl-5 text-[12px]">
              {availability.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* General metadata */}
      <Card>
        <CardHeader
          title="Thông tin chung"
          action={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowInstructionsEditor((v) => !v)}
            >
              {showInstructionsEditor
                ? 'Ẩn lời dặn đầu/cuối đề'
                : 'Thêm lời dặn đầu/cuối đề'}
            </Button>
          }
        />
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <Input
                label="Tiêu đề mẫu ma trận"
                required
                disabled={!canEdit}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  markDirty();
                }}
                placeholder="VD: Ma trận Toán 12 - Giữa kỳ 1"
              />
            </div>
            <Input
              label="Môn học"
              disabled={!canEdit}
              value={subject}
              onChange={(e) => {
                const nextSubject = e.target.value;
                setSubject(nextSubject);
                setSections((prev) =>
                  prev.map((sec) => ({
                    ...sec,
                    cells: sec.cells.map((cell) =>
                      cell.inheritMatrixFilters && cell.topicId
                        ? { ...cell, topicId: '', topicMissing: false }
                        : cell,
                    ),
                  })),
                );
                markDirty();
              }}
              placeholder="Toán"
            />
            <Input
              label="Khối / Lớp"
              disabled={!canEdit}
              value={grade}
              onChange={(e) => {
                setGrade(e.target.value);
                markDirty();
              }}
              placeholder="12"
            />
            <Input
              label="Loại kỳ thi"
              disabled={!canEdit}
              value={examType}
              onChange={(e) => {
                setExamType(e.target.value);
                markDirty();
              }}
              placeholder="Giữa kỳ"
            />
            <Input
              label="Năm học"
              disabled={!canEdit}
              value={schoolYear}
              onChange={(e) => {
                setSchoolYear(e.target.value);
                markDirty();
              }}
              placeholder="2026-2027"
            />
            <Input
              label="Thời lượng (phút)"
              type="number"
              min="1"
              disabled={!canEdit}
              value={durationMinutes}
              onChange={(e) => {
                setDurationMinutes(e.target.value);
                markDirty();
              }}
            />
            <Input
              label="Tổng điểm"
              type="number"
              min="0"
              step="0.25"
              disabled={!canEdit}
              value={totalPoints}
              onChange={(e) => {
                setTotalPoints(e.target.value);
                markDirty();
              }}
            />
            <Input
              label="Đơn vị / Trường"
              disabled={!canEdit}
              value={organization}
              onChange={(e) => {
                setOrganization(e.target.value);
                markDirty();
              }}
            />
            <Select
              label="Hiển thị"
              disabled={!canEdit}
              value={visibility}
              onChange={(e) => {
                setVisibility(e.target.value as ContentVisibility);
                markDirty();
              }}
            >
              <option value="PRIVATE">Riêng tư</option>
              <option value="PUBLIC">Công khai</option>
            </Select>
            {!isNew && (
              <Select
                label="Trạng thái"
                disabled={!canEdit}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as ExamMatrixStatus);
                  markDirty();
                }}
              >
                <option value="ACTIVE">Hoạt động</option>
                <option value="ARCHIVED">Lưu trữ</option>
              </Select>
            )}
          </div>
          <Textarea
            label="Mô tả ngắn"
            rows={2}
            disabled={!canEdit}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              markDirty();
            }}
          />

          {showInstructionsEditor && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[#DADCE0]">
              {canEdit ? (
                <>
                  <ContentBlocksEditor
                    label="Hướng dẫn đầu đề (mặc định)"
                    value={instructions}
                    onChange={(v) => {
                      setInstructions(v);
                      markDirty();
                    }}
                    visibility={visibility}
                  />
                  <ContentBlocksEditor
                    label="Lời kết / cuối đề (mặc định)"
                    value={closing}
                    onChange={(v) => {
                      setClosing(v);
                      markDirty();
                    }}
                    visibility={visibility}
                  />
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <div className="text-[13px] font-medium text-[#202124]">
                      Hướng dẫn đầu đề (mặc định)
                    </div>
                    <ContentBlocksRenderer blocks={instructions} />
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[13px] font-medium text-[#202124]">
                      Lời kết / cuối đề (mặc định)
                    </div>
                    <ContentBlocksRenderer blocks={closing} />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Sections & Cells */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#202124]">
            Cấu trúc phần thi & ô ma trận ({sections.length} phần)
          </h2>
          {canEdit && (
            <Button
              variant="secondary"
              icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => {
                setSections((prev) => [...prev, makeEmptySection(prev.length)]);
                markDirty();
              }}
            >
              Thêm phần thi
            </Button>
          )}
        </div>

        {sections.map((sec, sIdx) => (
          <Card key={sec.uid} className="overflow-hidden">
            <CardHeader
              title={`${sec.label || `Phần ${sIdx + 1}`}${sec.title ? ` — ${sec.title}` : ''}`}
              action={
                canEdit && (
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2"
                      disabled={sIdx === 0}
                      onClick={() => moveSection(sIdx, -1)}
                      icon={<ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2"
                      disabled={sIdx === sections.length - 1}
                      onClick={() => moveSection(sIdx, 1)}
                      icon={<ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                      onClick={() => removeSection(sIdx)}
                      icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    />
                  </div>
                )
              }
            />
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Nhãn phần"
                  disabled={!canEdit}
                  value={sec.label}
                  onChange={(e) => updateSection(sIdx, { label: e.target.value })}
                  placeholder="Phần I"
                />
                <Input
                  label="Tiêu đề phần"
                  disabled={!canEdit}
                  value={sec.title}
                  onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                  placeholder="Trắc nghiệm nhiều lựa chọn"
                />
                <Input
                  label="Điểm phần"
                  type="number"
                  min="0"
                  step="0.25"
                  disabled={!canEdit}
                  value={sec.points}
                  onChange={(e) => updateSection(sIdx, { points: e.target.value })}
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#202124]">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={sec.shuffleItems}
                    onChange={(e) =>
                      updateSection(sIdx, { shuffleItems: e.target.checked })
                    }
                  />
                  Trộn thứ tự mục
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={sec.sortByDifficulty}
                    onChange={(e) =>
                      updateSection(sIdx, { sortByDifficulty: e.target.checked })
                    }
                  />
                  Sắp xếp theo độ khó tăng dần
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={sec.resetDisplayNumber}
                    onChange={(e) =>
                      updateSection(sIdx, {
                        resetDisplayNumber: e.target.checked,
                      })
                    }
                  />
                  Đánh lại số câu từ 1
                </label>
              </div>

              <div className="space-y-3">
                {sec.cells.map((cell, cIdx) => {
                  const report = cellReportMap.get(`${sIdx}:${cIdx}`);
                  return (
                    <div
                      key={cell.uid}
                      className="rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA]/60 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[#202124]">
                            Ô {cIdx + 1}
                          </span>
                          {cell.topicMissing && (
                            <Badge tone="warning">Topic đã xóa</Badge>
                          )}
                          {report && (
                            <Badge
                              tone={report.shortageCount > 0 ? 'danger' : 'success'}
                            >
                              {report.shortageCount > 0
                                ? `Thiếu ${report.shortageCount} (có ${report.availableCount})`
                                : `Đủ (${report.allocatedCount}/${report.requestedCount}, kho ${report.availableCount})`}
                            </Badge>
                          )}
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="px-2"
                              title="Nhân bản ô"
                              onClick={() => duplicateCell(sIdx, cIdx)}
                              icon={<Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                              title="Xóa ô"
                              onClick={() => removeCell(sIdx, cIdx)}
                              icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <Select
                          label="Loại mục"
                          disabled={!canEdit}
                          value={cell.itemKind}
                          onChange={(e) =>
                            updateCell(sIdx, cIdx, {
                              itemKind: e.target.value as MatrixItemKind,
                            })
                          }
                        >
                          <option value="SINGLE_QUESTION">Câu hỏi đơn</option>
                          <option value="QUESTION_GROUP">Nhóm câu hỏi</option>
                        </Select>
                        <Input
                          label="Số lượng"
                          type="number"
                          min="1"
                          max="500"
                          disabled={!canEdit}
                          value={cell.count}
                          onChange={(e) =>
                            updateCell(sIdx, cIdx, { count: e.target.value })
                          }
                        />
                        <Select
                          label="Mức độ"
                          disabled={!canEdit}
                          value={cell.difficulty}
                          onChange={(e) =>
                            updateCell(sIdx, cIdx, {
                              difficulty: e.target.value as QuestionDifficulty | '',
                            })
                          }
                        >
                          <option value="">Tất cả mức độ</option>
                          <option value="RECOGNITION">M1 · Nhận biết</option>
                          <option value="COMPREHENSION">M2 · Thông hiểu</option>
                          <option value="APPLICATION">M3 · Vận dụng</option>
                          <option value="HIGH_APPLICATION">M4 · Vận dụng cao</option>
                        </Select>
                        <Input
                          label="Điểm mỗi mục"
                          type="number"
                          min="0"
                          step="0.05"
                          disabled={!canEdit}
                          value={cell.pointsPerItem}
                          onChange={(e) =>
                            updateCell(sIdx, cIdx, {
                              pointsPerItem: e.target.value,
                            })
                          }
                          placeholder="Mặc định"
                        />
                        <Input
                          label="Nhãn ô"
                          disabled={!canEdit}
                          value={cell.label}
                          onChange={(e) =>
                            updateCell(sIdx, cIdx, { label: e.target.value })
                          }
                          placeholder="VD: Hàm số NB"
                        />
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <TopicTreeSelect
                          label="Chủ đề (Topic)"
                          value={cell.topicId}
                          onChange={(topicId) =>
                            updateCell(sIdx, cIdx, { topicId, topicMissing: false })
                          }
                          subject={
                            cell.inheritMatrixFilters
                              ? subject.trim() || undefined
                              : undefined
                          }
                          disabled={!canEdit}
                        />
                        <Input
                          label="Tags (phân tách bằng dấu phẩy)"
                          disabled={!canEdit}
                          value={cell.tagsText}
                          onChange={(e) =>
                            updateCell(sIdx, cIdx, { tagsText: e.target.value })
                          }
                          placeholder="cu-the, van-dung, ..."
                        />
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-[12px] font-medium text-[#5F6368]">
                          Dạng câu hỏi (để trống = tất cả)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {ALL_QUESTION_TYPES.map((qType) => {
                            const selected = cell.questionTypes.includes(qType);
                            return (
                              <button
                                key={qType}
                                type="button"
                                disabled={!canEdit}
                                onClick={() =>
                                  toggleQuestionType(sIdx, cIdx, qType)
                                }
                                className={`rounded-[4px] border px-2 py-1 text-[12px] transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A73E8] font-medium'
                                    : 'border-[#DADCE0] bg-white text-[#5F6368] hover:bg-[#F1F3F4]'
                                }`}
                              >
                                {formatQuestionType(qType)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {cell.itemKind === 'QUESTION_GROUP' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-[6px] border border-[#AECBFA] bg-[#E8F0FE]/30 p-3">
                          <Input
                            label="Số câu con tối thiểu"
                            type="number"
                            min="1"
                            disabled={!canEdit}
                            value={cell.minGroupSize}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                minGroupSize: e.target.value,
                              })
                            }
                          />
                          <Input
                            label="Số câu con tối đa"
                            type="number"
                            min="1"
                            disabled={!canEdit}
                            value={cell.maxGroupSize}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                maxGroupSize: e.target.value,
                              })
                            }
                          />
                          <Select
                            label="Khớp dạng câu con"
                            disabled={!canEdit}
                            value={cell.groupTypeMatchMode}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                groupTypeMatchMode: e.target
                                  .value as MatrixGroupMatchMode,
                              })
                            }
                          >
                            <option value="ALL_CHILDREN">Tất cả câu con</option>
                            <option value="CONTAINS_ANY">Chứa ít nhất 1 câu</option>
                          </Select>
                          <Select
                            label="Khớp độ khó nhóm"
                            disabled={!canEdit}
                            value={cell.groupDifficultyMatchMode}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                groupDifficultyMatchMode: e.target
                                  .value as MatrixGroupDifficultyMode,
                              })
                            }
                          >
                            <option value="AVERAGE_ROUNDED">Trung bình làm tròn</option>
                            <option value="MAJORITY_LEVEL">Mức chiếm đa số</option>
                            <option value="MAX_LEVEL">Mức cao nhất</option>
                            <option value="ALL_CHILDREN">Tất cả câu con</option>
                            <option value="CONTAINS_ANY">Chứa ít nhất 1 câu</option>
                          </Select>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#202124]">
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={cell.includeSubTopics}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                includeSubTopics: e.target.checked,
                              })
                            }
                          />
                          Gồm topic con
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={cell.inheritMatrixFilters}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                inheritMatrixFilters: e.target.checked,
                              })
                            }
                          />
                          Kế thừa môn/khối từ ma trận
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={cell.requireAnswer}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                requireAnswer: e.target.checked,
                              })
                            }
                          />
                          Bắt buộc có đáp án
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={cell.requireSolution}
                            onChange={(e) =>
                              updateCell(sIdx, cIdx, {
                                requireSolution: e.target.checked,
                              })
                            }
                          />
                          Bắt buộc có lời giải
                        </label>
                      </div>
                    </div>
                  );
                })}

                {canEdit && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    onClick={() => addCell(sIdx)}
                  >
                    Thêm ô ma trận
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <MatrixPreviewGenerateModal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        savedMatrixId={!useInlineForGenerate ? id : undefined}
        savedMatrixTitle={title}
        savedMatrixDefaults={
          !useInlineForGenerate && existing
            ? {
                examType: existing.examType,
                schoolYear: existing.schoolYear,
                durationMinutes: existing.durationMinutes,
                totalPoints: existing.totalPoints,
                visibility: existing.visibility,
              }
            : undefined
        }
        inlineSource={
          useInlineForGenerate
            ? {
                title: title.trim() || 'Đề thi từ ma trận',
                subject: subject.trim() || null,
                grade: grade.trim() || null,
                examType: examType.trim() || null,
                schoolYear: schoolYear.trim() || null,
                organization: organization.trim() || null,
                durationMinutes: durationMinutes ? Number(durationMinutes) : null,
                totalPoints: totalPoints ? Number(totalPoints) : null,
                instructions: sanitizeContentBlocks(instructions),
                closing: sanitizeContentBlocks(closing),
                sections: sectionPayloads,
                visibility,
              }
            : undefined
        }
      />
    </div>
  );
}
