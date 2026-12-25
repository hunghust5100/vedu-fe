import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Grid3x3,
  MessageSquare,
  Play,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { examsApi } from '@/api/exams.api';
import { questionGroupsApi } from '@/api/questionGroups.api';
import { questionsApi } from '@/api/questions.api';
import { StartPracticeModal } from '@/components/attempts/StartPracticeModal';
import { QuestionCommentsPanel } from '@/components/comments/QuestionCommentsPanel';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { QuestionForm } from '@/components/questions/QuestionForm';
import { ActionBar } from '@/components/ui/ActionBar';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  formatQuestionType,
  formatStatusLabel,
  formatVisibilityLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentBlock, ContentVisibility } from '@/types/content';
import type {
  ExamItemSourceMode,
  ExamSectionDetailResponse,
  ExamStatus,
} from '@/types/exam';
import type { CreateQuestionRequest, QuestionResponse } from '@/types/question';
import type { QuestionGroupResponse } from '@/types/questionGroup';

function examTone(status: ExamStatus): BadgeTone {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'DRAFT':
      return 'blue';
    case 'ARCHIVED':
      return 'neutral';
  }
}

interface InlinePointsBadgeProps {
  points: number | null;
  editable: boolean;
  onSave: (nextPoints: number | null) => void;
}

function InlinePointsBadge({
  points,
  editable,
  onSave,
}: InlinePointsBadgeProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      requestAnimationFrame(() => inputRef.current?.select());
    }
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    const next = trimmed === '' ? null : Number(trimmed);
    if (next !== null && (Number.isNaN(next) || next < 0)) return;
    if (next !== points) {
      onSave(next);
    }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="number"
        step="0.05"
        min="0"
        value={draft}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            setEditing(false);
          }
        }}
        placeholder="Điểm"
        className="h-5 w-16 rounded-[4px] border border-[#1D5CE5] bg-white px-1.5 text-[11px] font-medium text-[#202124] focus:outline-none tabular-nums"
      />
    );
  }

  if (points !== null && points !== undefined) {
    return editable ? (
      <button
        type="button"
        title="Nhấn để sửa điểm"
        onClick={(e) => {
          e.stopPropagation();
          setDraft(String(points));
          setEditing(true);
        }}
        onDoubleClick={(e) => e.stopPropagation()}
        className="rounded-[4px] bg-[#F1F3F4] px-2 py-0.5 text-[11px] font-medium text-[#3C4043] hover:bg-[#EBF2FF] hover:text-[#1D5CE5] tabular-nums cursor-pointer"
      >
        {points} điểm
      </button>
    ) : (
      <Badge tone="neutral">{points} điểm</Badge>
    );
  }

  if (!editable) return null;
  return (
    <button
      type="button"
      title="Nhấn để thêm điểm"
      onClick={(e) => {
        e.stopPropagation();
        setDraft('');
        setEditing(true);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      className="rounded-[4px] border border-dashed border-[#DADCE0] px-1.5 py-0.5 text-[11px] text-[#80868B] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:border-[#AECBFA] hover:text-[#1D5CE5] transition-opacity cursor-pointer"
    >
      + điểm
    </button>
  );
}

export function ExamDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const examQuery = useQuery({
    queryKey: ['exam-full', id],
    queryFn: () => examsApi.getExamFull(id, true),
    enabled: Boolean(id),
  });

  const exam = examQuery.data;
  const canEdit = Boolean(
    exam &&
      (user?.role === 'ADMIN' ||
        (user?.role === 'TEACHER' && exam.ownerId === user.id)),
  );

  const [practiceOpen, setPracticeOpen] = useState(false);
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  // Metadata modal state (opened via double-click on exam header/closing)
  const [metaOpen, setMetaOpen] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaForm, setMetaForm] = useState({
    title: '',
    subject: '',
    grade: '',
    examType: '',
    examCode: '',
    schoolYear: '',
    organization: '',
    durationMinutes: '',
    totalPoints: '',
    visibility: 'PUBLIC' as ContentVisibility,
  });
  const [instructions, setInstructions] = useState<ContentBlock[]>([]);
  const [closing, setClosing] = useState<ContentBlock[]>([]);

  // Section modal (add / edit via double-click)
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] =
    useState<ExamSectionDetailResponse | null>(null);
  const [secLabel, setSecLabel] = useState('');
  const [secTitle, setSecTitle] = useState('');
  const [secPoints, setSecPoints] = useState('');
  const [secIntro, setSecIntro] = useState<ContentBlock[]>([]);
  const [savingSection, setSavingSection] = useState(false);

  // Add item modal
  const [addTargetSectionId, setAddTargetSectionId] = useState<string | null>(
    null,
  );
  const [itemMode, setItemMode] =
    useState<ExamItemSourceMode>('EXISTING_QUESTION');
  const [pickerKeyword, setPickerKeyword] = useState('');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [newGroupLabel, setNewGroupLabel] = useState('');
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupIntro, setNewGroupIntro] = useState<ContentBlock[]>([
    { type: 'text', text: '' },
  ]);
  const [addingItems, setAddingItems] = useState(false);

  // Optimistic local sections state for instant auto-save reorder/points
  const [localSections, setLocalSections] = useState<
    ExamSectionDetailResponse[]
  >([]);
  const [savingOrderSectionId, setSavingOrderSectionId] = useState<
    string | null
  >(null);

  // Confirm delete section / item
  const [deletingSection, setDeletingSection] =
    useState<ExamSectionDetailResponse | null>(null);
  const [deletingItem, setDeletingItem] = useState<{
    sectionId: string;
    itemId: string;
  } | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  // Comments modal
  const [commentQuestion, setCommentQuestion] =
    useState<QuestionResponse | null>(null);

  // Double-click Question edit modal
  const [editingQuestion, setEditingQuestion] =
    useState<QuestionResponse | null>(null);
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Double-click Question Group edit modal
  const [editingGroup, setEditingGroup] =
    useState<QuestionGroupResponse | null>(null);
  const [editGroupLabel, setEditGroupLabel] = useState('');
  const [editGroupTitle, setEditGroupTitle] = useState('');
  const [editGroupIntro, setEditGroupIntro] = useState<ContentBlock[]>([]);
  const [savingGroup, setSavingGroup] = useState(false);

  const canEditQuestion = (q: QuestionResponse) =>
    user?.role === 'ADMIN' ||
    (user?.role === 'TEACHER' && q.ownerId === user.id);

  const canEditGroup = (g: QuestionGroupResponse) =>
    user?.role === 'ADMIN' ||
    (user?.role === 'TEACHER' && g.ownerId === user.id);

  useEffect(() => {
    setShowAllAnswers(false);
    setMetaOpen(false);
    setSectionModalOpen(false);
    setEditingSection(null);
    setAddTargetSectionId(null);
    setEditingQuestion(null);
    setEditingGroup(null);
    setCommentQuestion(null);
    setDeletingSection(null);
    setDeletingItem(null);
    setPracticeOpen(false);
    setLocalSections([]);
  }, [id]);

  useEffect(() => {
    if (!exam) return;
    setLocalSections(exam.sections);
    setMetaForm({
      title: exam.title,
      subject: exam.subject || '',
      grade: exam.grade || '',
      examType: exam.examType || '',
      examCode: exam.examCode || '',
      schoolYear: exam.schoolYear || '',
      organization: exam.organization || '',
      durationMinutes: exam.durationMinutes ? String(exam.durationMinutes) : '',
      totalPoints:
        exam.totalPoints !== null && exam.totalPoints !== undefined
          ? String(exam.totalPoints)
          : '',
      visibility: exam.visibility,
    });
    setInstructions(exam.instructions ?? []);
    setClosing(exam.closing ?? []);
  }, [exam?.id, exam?.updatedAt]);

  const pickerQuestionsQuery = useQuery({
    queryKey: ['questions', 'exam-picker', pickerKeyword],
    queryFn: () =>
      questionsApi.searchQuestions({
        keyword: pickerKeyword.trim() || undefined,
        page: 0,
        size: 15,
      }),
    enabled:
      Boolean(addTargetSectionId) && itemMode === 'EXISTING_QUESTION',
  });

  const pickerGroupsQuery = useQuery({
    queryKey: ['question-groups', 'exam-picker', pickerKeyword],
    queryFn: () =>
      questionGroupsApi.searchGroups({
        keyword: pickerKeyword.trim() || undefined,
        page: 0,
        size: 15,
      }),
    enabled:
      Boolean(addTargetSectionId) && itemMode === 'EXISTING_QUESTION_GROUP',
  });

  const refreshExam = async () => {
    await queryClient.invalidateQueries({ queryKey: ['exam-full', id] });
    await queryClient.invalidateQueries({ queryKey: ['exams'] });
  };

  const handleStatusChange = async (nextStatus: ExamStatus) => {
    try {
      await examsApi.updateStatus(id, nextStatus);
      toast.success(`Đã chuyển trạng thái: ${formatStatusLabel(nextStatus)}`);
      await refreshExam();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleClone = async () => {
    try {
      const cloned = await examsApi.cloneExam(id);
      toast.success(`Đã nhân bản đề ID ${cloned.numericId}`);
      navigate(`/exams/${cloned.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!metaForm.title.trim()) {
      toast.warning('Vui lòng nhập tiêu đề đề thi');
      return;
    }
    setSavingMeta(true);
    try {
      const cleanInstructions = sanitizeContentBlocks(instructions);
      const cleanClosing = sanitizeContentBlocks(closing);
      await examsApi.updateExam(id, {
        title: metaForm.title.trim(),
        subject: metaForm.subject.trim() || null,
        grade: metaForm.grade.trim() || null,
        examType: metaForm.examType.trim() || null,
        examCode: metaForm.examCode.trim() || null,
        schoolYear: metaForm.schoolYear.trim() || null,
        organization: metaForm.organization.trim() || null,
        durationMinutes: metaForm.durationMinutes
          ? Number(metaForm.durationMinutes)
          : null,
        totalPoints:
          metaForm.totalPoints !== '' ? Number(metaForm.totalPoints) : null,
        visibility: metaForm.visibility,
        sourceFileId: exam?.sourceFileId ?? undefined,
        sourcePages: exam?.sourcePages ?? undefined,
        instructions: cleanInstructions.length > 0 ? cleanInstructions : null,
        closing: cleanClosing.length > 0 ? cleanClosing : null,
      });
      setMetaOpen(false);
      toast.success('Đã lưu thông tin đề thi');
      await refreshExam();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingMeta(false);
    }
  };

  const openSectionModal = (sec?: ExamSectionDetailResponse) => {
    setEditingSection(sec ?? null);
    setSecLabel(sec?.label || '');
    setSecTitle(sec?.title || '');
    setSecPoints(
      sec?.points !== null && sec?.points !== undefined
        ? String(sec.points)
        : '',
    );
    setSecIntro(sec?.introduction ?? []);
    setSectionModalOpen(true);
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection(true);
    try {
      const cleanIntro = sanitizeContentBlocks(secIntro);
      const payload = {
        label: secLabel.trim() || null,
        title: secTitle.trim() || null,
        points: secPoints !== '' ? Number(secPoints) : null,
        introduction: cleanIntro.length > 0 ? cleanIntro : null,
      };
      if (editingSection) {
        await examsApi.updateSection(id, editingSection.id, {
          ...payload,
          sourceMeta: editingSection.sourceMeta ?? undefined,
        });
        toast.success('Đã cập nhật phần thi');
      } else {
        await examsApi.addSection(id, payload);
        toast.success('Đã thêm phần thi');
      }
      setSectionModalOpen(false);
      await refreshExam();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingSection(false);
    }
  };

  const handleMoveSection = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= localSections.length) return;
    const prevSections = localSections;
    const next = [...localSections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setLocalSections(next);
    try {
      await examsApi.reorderSections(
        id,
        next.map((s) => s.id),
      );
      await refreshExam();
    } catch (err) {
      setLocalSections(prevSections);
      toast.error(toAppApiError(err).message);
    }
  };

  const persistSectionItems = async (
    sectionId: string,
    nextItems: ExamSectionDetailResponse['items'],
    prevSections: ExamSectionDetailResponse[],
  ) => {
    setSavingOrderSectionId(sectionId);
    try {
      await examsApi.reorderItems(id, sectionId, {
        items: nextItems.map((item) => ({
          itemId: item.id,
          displayNumber: item.displayNumber?.trim() || null,
          displayLabel: item.displayLabel || null,
          pointsOverride: item.pointsOverride,
        })),
      });
      await refreshExam();
    } catch (err) {
      setLocalSections(prevSections);
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingOrderSectionId(null);
    }
  };

  const handleMoveItem = (
    sec: ExamSectionDetailResponse,
    index: number,
    dir: -1 | 1,
  ) => {
    if (savingOrderSectionId === sec.id) return;
    const target = index + dir;
    if (target < 0 || target >= sec.items.length) return;
    const prevSections = localSections;
    const nextItems = [...sec.items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(target, 0, moved);
    setLocalSections((prev) =>
      prev.map((s) => (s.id === sec.id ? { ...s, items: nextItems } : s)),
    );
    void persistSectionItems(sec.id, nextItems, prevSections);
  };

  const handleUpdateItemPoints = (
    sec: ExamSectionDetailResponse,
    itemId: string,
    nextPoints: number | null,
  ) => {
    if (savingOrderSectionId === sec.id) return;
    const prevSections = localSections;
    const nextItems = sec.items.map((item) =>
      item.id === itemId ? { ...item, pointsOverride: nextPoints } : item,
    );
    setLocalSections((prev) =>
      prev.map((s) => (s.id === sec.id ? { ...s, items: nextItems } : s)),
    );
    void persistSectionItems(sec.id, nextItems, prevSections);
  };

  const openAddItemModal = (sectionId: string) => {
    setAddTargetSectionId(sectionId);
    setItemMode('EXISTING_QUESTION');
    setPickerKeyword('');
    setSelectedQuestionIds([]);
    setSelectedGroupIds([]);
    setNewGroupLabel('');
    setNewGroupTitle('');
    setNewGroupIntro([{ type: 'text', text: '' }]);
  };

  const handleAddBatchQuestions = async () => {
    if (!addTargetSectionId || selectedQuestionIds.length === 0) {
      toast.warning('Chọn ít nhất 1 câu hỏi');
      return;
    }
    setAddingItems(true);
    try {
      await examsApi.addItemsBatch(
        id,
        addTargetSectionId,
        selectedQuestionIds.map((qId) => ({
          mode: 'EXISTING_QUESTION',
          questionId: qId,
        })),
      );
      setAddTargetSectionId(null);
      toast.success(`Đã thêm ${selectedQuestionIds.length} câu hỏi`);
      await refreshExam();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAddingItems(false);
    }
  };

  const handleAddNewQuestion = async (payload: CreateQuestionRequest) => {
    if (!addTargetSectionId) return;
    setAddingItems(true);
    try {
      await examsApi.addItem(id, addTargetSectionId, {
        mode: 'NEW_QUESTION',
        newQuestion: payload,
      });
      setAddTargetSectionId(null);
      toast.success('Đã tạo và thêm câu hỏi vào đề');
      await refreshExam();
      await queryClient.invalidateQueries({ queryKey: ['questions'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAddingItems(false);
    }
  };

  const handleAddBatchGroups = async () => {
    if (!addTargetSectionId || selectedGroupIds.length === 0) {
      toast.warning('Chọn ít nhất 1 nhóm câu hỏi');
      return;
    }
    setAddingItems(true);
    try {
      await examsApi.addItemsBatch(
        id,
        addTargetSectionId,
        selectedGroupIds.map((gId) => ({
          mode: 'EXISTING_QUESTION_GROUP',
          questionGroupId: gId,
        })),
      );
      setAddTargetSectionId(null);
      toast.success(`Đã thêm ${selectedGroupIds.length} nhóm`);
      await refreshExam();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAddingItems(false);
    }
  };

  const handleAddNewGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addTargetSectionId) return;
    const cleanIntro = sanitizeContentBlocks(newGroupIntro);
    if (cleanIntro.length === 0) {
      toast.warning('Vui lòng nhập ngữ liệu nhóm');
      return;
    }
    setAddingItems(true);
    try {
      await examsApi.addItem(id, addTargetSectionId, {
        mode: 'NEW_QUESTION_GROUP',
        newQuestionGroup: {
          label: newGroupLabel.trim() || null,
          title: newGroupTitle.trim() || null,
          introduction: cleanIntro,
          subject: exam?.subject || null,
          grade: exam?.grade || null,
          visibility: exam?.visibility || 'PUBLIC',
        },
      });
      setAddTargetSectionId(null);
      toast.success('Đã tạo và gắn nhóm vào đề');
      await refreshExam();
      await queryClient.invalidateQueries({ queryKey: ['question-groups'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAddingItems(false);
    }
  };

  const handleUpdateQuestion = async (payload: CreateQuestionRequest) => {
    if (!editingQuestion) return;
    setSavingQuestion(true);
    try {
      const updated = await questionsApi.updateQuestion(
        editingQuestion.id,
        payload,
      );
      setEditingQuestion(null);
      toast.success(`Đã cập nhật câu hỏi ID ${updated.numericId}`);
      await Promise.all([
        refreshExam(),
        queryClient.invalidateQueries({ queryKey: ['questions'] }),
        queryClient.invalidateQueries({ queryKey: ['question-groups'] }),
      ]);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingQuestion(false);
    }
  };

  const openEditGroupModal = (group: QuestionGroupResponse) => {
    setEditingGroup(group);
    setEditGroupLabel(group.label || '');
    setEditGroupTitle(group.title || '');
    setEditGroupIntro(
      group.introduction?.length
        ? group.introduction
        : [{ type: 'text', text: '' }],
    );
  };

  const handleUpdateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;
    const cleanIntro = sanitizeContentBlocks(editGroupIntro);
    if (cleanIntro.length === 0) {
      toast.warning('Vui lòng nhập ngữ liệu nhóm');
      return;
    }
    setSavingGroup(true);
    try {
      const updated = await questionGroupsApi.updateGroup(editingGroup.id, {
        label: editGroupLabel.trim() || null,
        title: editGroupTitle.trim() || null,
        introduction: cleanIntro,
        defaultPoints: editingGroup.defaultPoints,
        subject: editingGroup.subject,
        grade: editingGroup.grade,
        topicId: editingGroup.topic?.id ?? null,
        tags: editingGroup.tags,
        status: editingGroup.status,
        visibility: editingGroup.visibility,
        sourceMeta: editingGroup.sourceMeta,
      });
      setEditingGroup(null);
      toast.success(`Đã cập nhật ngữ liệu nhóm ID ${updated.numericId}`);
      await Promise.all([
        refreshExam(),
        queryClient.invalidateQueries({ queryKey: ['question-groups'] }),
      ]);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingGroup(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeletingBusy(true);
    try {
      if (deletingSection) {
        await examsApi.deleteSection(id, deletingSection.id);
        setDeletingSection(null);
        toast.success('Đã xóa phần thi');
      } else if (deletingItem) {
        await examsApi.removeItem(
          id,
          deletingItem.sectionId,
          deletingItem.itemId,
        );
        setDeletingItem(null);
        toast.success('Đã gỡ mục khỏi đề');
      }
      await refreshExam();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  if (examQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (examQuery.isError) {
    return (
      <QueryErrorState
        error={examQuery.error}
        onRetry={() => void examQuery.refetch()}
      />
    );
  }

  if (!exam) {
    return <EmptyState title="Không tìm thấy đề thi" />;
  }

  return (
    <div className="space-y-4">
      {/* Slim unified top bar — no Soạn đề / Xem đề toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/exams')}
          >
            Đề thi
          </Button>
          <Badge tone="neutral" className="font-mono">
            ID {exam.numericId}
          </Badge>
          {exam.status !== 'PUBLISHED' && (
            <Badge tone={examTone(exam.status)}>
              {formatStatusLabel(exam.status)}
            </Badge>
          )}
          {exam.sourceMatrixId &&
            (user?.role === 'ADMIN' || user?.role === 'TEACHER') && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Grid3x3 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => navigate(`/exam-matrices/${exam.sourceMatrixId}`)}
              >
                Từ ma trận
              </Button>
            )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {(exam.hasAnswers || exam.hasSolutions) && (
            <Button
              size="sm"
              variant={showAllAnswers ? 'soft' : 'secondary'}
              icon={
                showAllAnswers ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )
              }
              onClick={() => setShowAllAnswers((prev) => !prev)}
            >
              Đáp án
            </Button>
          )}

          {exam.status === 'PUBLISHED' && (
            <>
              <Button
                size="sm"
                variant="soft"
                icon={<Play className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => setPracticeOpen(true)}
              >
                Luyện tập
              </Button>
              {(user?.role === 'ADMIN' || user?.role === 'TEACHER') && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() =>
                    navigate(`/exam-sessions?createExamId=${exam.id}`)
                  }
                >
                  Tổ chức thi
                </Button>
              )}
            </>
          )}

          {canEdit && (
            <>
              <Select
                containerClassName="w-36 shrink-0"
                value={exam.status}
                onChange={(e) =>
                  handleStatusChange(e.target.value as ExamStatus)
                }
                className="h-8 text-[12px]"
              >
                <option value="DRAFT">Bản nháp</option>
                <option value="PUBLISHED">Đã xuất bản</option>
                <option value="ARCHIVED">Lưu trữ</option>
              </Select>
              <Button
                size="sm"
                variant="primary"
                icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => openSectionModal()}
              >
                Thêm phần
              </Button>
              <button
                type="button"
                title="Nhân bản đề thi"
                aria-label="Nhân bản đề thi"
                onClick={() => void handleClone()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#DADCE0] bg-white text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] cursor-pointer"
              >
                <Copy className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Exam Header Card — double-click anywhere to edit info */}
      <Card
        onDoubleClick={() => canEdit && setMetaOpen(true)}
        title={canEdit ? 'Nhấn đúp để sửa thông tin đề thi' : undefined}
        className={`p-5 space-y-2.5 transition-colors ${
          canEdit ? 'hover:border-[#AECBFA] cursor-default' : ''
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {exam.organization && (
              <div className="text-[12px] font-medium uppercase tracking-wide text-[#5F6368]">
                {exam.organization}
              </div>
            )}
            <h1 className="text-[20px] font-semibold text-[#202124]">
              {exam.title}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#5F6368]">
              {exam.subject && <span>{exam.subject}</span>}
              {exam.grade && <span>· Khối {exam.grade}</span>}
              {exam.examCode && <span>· Mã đề {exam.examCode}</span>}
              {exam.durationMinutes && <span>· {exam.durationMinutes} phút</span>}
              {exam.totalPoints !== null && exam.totalPoints !== undefined && (
                <span>· {exam.totalPoints} điểm</span>
              )}
              <span>· {exam.totalQuestions} câu hỏi</span>
              {exam.visibility === 'PRIVATE' && (
                <span>· {formatVisibilityLabel(exam.visibility)}</span>
              )}
            </div>
          </div>

          {canEdit && (
            <span className="shrink-0 text-[11px] text-[#80868B]">
              Nhấn đúp để sửa
            </span>
          )}
        </div>

        {exam.instructions && exam.instructions.length > 0 && (
          <div className="rounded-[6px] border border-[#EAECEF] bg-[#FAFBFD] p-3">
            <ContentBlocksRenderer blocks={exam.instructions} />
          </div>
        )}
      </Card>

      {/* Sections & Questions — unified clean document with double-click edit */}
      {localSections.length === 0 ? (
        <Card>
          <EmptyState
            title="Đề thi chưa có phần nào"
            action={
              canEdit ? (
                <Button variant="soft" onClick={() => openSectionModal()}>
                  Thêm phần đầu tiên
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {localSections.map((sec, sIdx) => (
            <Card key={sec.id} className="overflow-hidden">
              <div
                onDoubleClick={() => canEdit && openSectionModal(sec)}
                title={canEdit ? 'Nhấn đúp để sửa phần thi' : undefined}
                className={`flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECEF] bg-[#FAFBFD] px-5 py-3 ${
                  canEdit ? 'hover:bg-[#F3F7FE] transition-colors' : ''
                }`}
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-semibold text-[#202124]">
                    {[sec.label, sec.title].filter(Boolean).join(' · ') ||
                      `Phần ${sIdx + 1}`}
                  </h2>
                  {sec.points !== null && sec.points !== undefined && (
                    <Badge tone="neutral">{sec.points} điểm</Badge>
                  )}
                </div>

                {canEdit && (
                  <ActionBar
                    actions={[
                      {
                        id: 'add-item',
                        label: 'Thêm câu hỏi / nhóm',
                        icon: <Plus className="h-4 w-4" strokeWidth={1.75} />,
                        onClick: () => openAddItemModal(sec.id),
                        tone: 'primary',
                      },
                      {
                        id: 'up',
                        label: 'Chuyển phần lên',
                        icon: <ArrowUp className="h-4 w-4" strokeWidth={1.75} />,
                        onClick: () => void handleMoveSection(sIdx, -1),
                        disabled: sIdx === 0,
                      },
                      {
                        id: 'down',
                        label: 'Chuyển phần xuống',
                        icon: (
                          <ArrowDown className="h-4 w-4" strokeWidth={1.75} />
                        ),
                        onClick: () => void handleMoveSection(sIdx, 1),
                        disabled: sIdx === localSections.length - 1,
                      },
                      {
                        id: 'delete',
                        label: 'Xóa phần thi',
                        icon: <Trash2 className="h-4 w-4" strokeWidth={1.75} />,
                        onClick: () => setDeletingSection(sec),
                        tone: 'danger',
                      },
                    ]}
                  />
                )}
              </div>

              <div className="p-5 space-y-4">
                {sec.introduction && sec.introduction.length > 0 && (
                  <div
                    onDoubleClick={() => canEdit && openSectionModal(sec)}
                    title={canEdit ? 'Nhấn đúp để sửa giới thiệu phần' : undefined}
                    className={`rounded-[6px] border border-[#EAECEF] bg-[#FAFBFD] p-3 ${
                      canEdit ? 'hover:border-[#AECBFA] transition-colors' : ''
                    }`}
                  >
                    <ContentBlocksRenderer blocks={sec.introduction} />
                  </div>
                )}

                {sec.items.length === 0 ? (
                  <EmptyState
                    title="Chưa có câu hỏi trong phần này"
                    action={
                      canEdit ? (
                        <Button
                          size="sm"
                          variant="soft"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => openAddItemModal(sec.id)}
                        >
                          Thêm câu hỏi
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="divide-y divide-[#EAECEF]">
                    {sec.items.map((item, iIdx) => (
                      <div key={item.id} className="py-4 first:pt-0 last:pb-0">
                        {item.itemType === 'QUESTION' && item.question && (
                          <div
                            onDoubleClick={() => {
                              if (canEditQuestion(item.question!)) {
                                setEditingQuestion(item.question!);
                              }
                            }}
                            title={
                              canEditQuestion(item.question)
                                ? 'Nhấn đúp để sửa câu hỏi'
                                : undefined
                            }
                            className={`group rounded-[8px] -mx-2 px-2 py-1.5 transition-colors ${
                              canEditQuestion(item.question)
                                ? 'hover:bg-[#F7F9FC]'
                                : ''
                            }`}
                          >
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[14px] font-semibold text-[#202124]">
                                  {item.displayNumber || `Câu ${iIdx + 1}`}
                                </span>
                                <span className="rounded-[4px] bg-[#F1F3F4] px-1.5 py-0.5 font-mono text-[11px] text-[#5F6368]">
                                  ID {item.question.numericId}
                                </span>
                                <Badge tone="blue">
                                  {formatQuestionType(item.question.type)}
                                </Badge>
                                <InlinePointsBadge
                                  points={item.pointsOverride}
                                  editable={canEdit}
                                  onSave={(nextPts) =>
                                    handleUpdateItemPoints(
                                      sec,
                                      item.id,
                                      nextPts,
                                    )
                                  }
                                />
                              </div>

                              <div
                                className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
                                onDoubleClick={(e) => e.stopPropagation()}
                              >
                                <ActionBar
                                  actions={[
                                    {
                                      id: 'comments',
                                      label: 'Hỏi đáp',
                                      icon: (
                                        <MessageSquare
                                          className="h-4 w-4"
                                          strokeWidth={1.75}
                                        />
                                      ),
                                      onClick: () =>
                                        setCommentQuestion(item.question!),
                                    },
                                    {
                                      id: 'up',
                                      label: 'Chuyển câu lên',
                                      icon: (
                                        <ArrowUp
                                          className="h-4 w-4"
                                          strokeWidth={1.75}
                                        />
                                      ),
                                      onClick: () =>
                                        handleMoveItem(sec, iIdx, -1),
                                      disabled: iIdx === 0,
                                      hidden: !canEdit,
                                    },
                                    {
                                      id: 'down',
                                      label: 'Chuyển câu xuống',
                                      icon: (
                                        <ArrowDown
                                          className="h-4 w-4"
                                          strokeWidth={1.75}
                                        />
                                      ),
                                      onClick: () =>
                                        handleMoveItem(sec, iIdx, 1),
                                      disabled: iIdx === sec.items.length - 1,
                                      hidden: !canEdit,
                                    },
                                    {
                                      id: 'remove',
                                      label: 'Gỡ khỏi đề thi',
                                      icon: (
                                        <Trash2
                                          className="h-4 w-4"
                                          strokeWidth={1.75}
                                        />
                                      ),
                                      onClick: () =>
                                        setDeletingItem({
                                          sectionId: sec.id,
                                          itemId: item.id,
                                        }),
                                      tone: 'danger',
                                      hidden: !canEdit,
                                    },
                                  ]}
                                />
                              </div>
                            </div>

                            <QuestionRenderer
                              key={`${item.question.id}-${showAllAnswers}`}
                              question={item.question}
                              showMeta={false}
                              showAnswerDefault={showAllAnswers}
                            />
                          </div>
                        )}

                        {item.itemType === 'QUESTION_GROUP' &&
                          item.questionGroup && (
                            <div className="space-y-3">
                              <div
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  if (canEditGroup(item.questionGroup!)) {
                                    openEditGroupModal(item.questionGroup!);
                                  }
                                }}
                                title={
                                  canEditGroup(item.questionGroup)
                                    ? 'Nhấn đúp để sửa ngữ liệu nhóm'
                                    : undefined
                                }
                                className={`group rounded-[8px] border border-[#DCE5F7] bg-[#F6F9FE] p-3.5 space-y-2 transition-colors ${
                                  canEditGroup(item.questionGroup)
                                    ? 'hover:border-[#AECBFA]'
                                    : ''
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {item.displayNumber && (
                                      <span className="text-[14px] font-semibold text-[#202124]">
                                        {item.displayNumber}
                                      </span>
                                    )}
                                    <Badge tone="blue">Nhóm câu hỏi</Badge>
                                    <span className="rounded-[4px] bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#5F6368]">
                                      ID {item.questionGroup.numericId}
                                    </span>
                                    <span className="text-[14px] font-semibold text-[#202124]">
                                      {item.questionGroup.title ||
                                        item.questionGroup.label}
                                    </span>
                                  </div>

                                  <div
                                    className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
                                    onDoubleClick={(e) => e.stopPropagation()}
                                  >
                                    <ActionBar
                                      actions={[
                                        {
                                          id: 'open-group',
                                          label: 'Quản lý câu con của nhóm',
                                          icon: (
                                            <ExternalLink
                                              className="h-4 w-4"
                                              strokeWidth={1.75}
                                            />
                                          ),
                                          onClick: () =>
                                            navigate(
                                              `/question-groups/${item.questionGroup!.id}`,
                                            ),
                                          hidden: !canEdit,
                                        },
                                        {
                                          id: 'up',
                                          label: 'Chuyển nhóm lên',
                                          icon: (
                                            <ArrowUp
                                              className="h-4 w-4"
                                              strokeWidth={1.75}
                                            />
                                          ),
                                          onClick: () =>
                                            handleMoveItem(sec, iIdx, -1),
                                          disabled: iIdx === 0,
                                          hidden: !canEdit,
                                        },
                                        {
                                          id: 'down',
                                          label: 'Chuyển nhóm xuống',
                                          icon: (
                                            <ArrowDown
                                              className="h-4 w-4"
                                              strokeWidth={1.75}
                                            />
                                          ),
                                          onClick: () =>
                                            handleMoveItem(sec, iIdx, 1),
                                          disabled:
                                            iIdx === sec.items.length - 1,
                                          hidden: !canEdit,
                                        },
                                        {
                                          id: 'remove',
                                          label: 'Gỡ nhóm khỏi đề thi',
                                          icon: (
                                            <Trash2
                                              className="h-4 w-4"
                                              strokeWidth={1.75}
                                            />
                                          ),
                                          onClick: () =>
                                            setDeletingItem({
                                              sectionId: sec.id,
                                              itemId: item.id,
                                            }),
                                          tone: 'danger',
                                          hidden: !canEdit,
                                        },
                                      ]}
                                    />
                                  </div>
                                </div>
                                <ContentBlocksRenderer
                                  blocks={item.questionGroup.introduction}
                                />
                              </div>

                              <div className="space-y-3 pl-4 border-l-2 border-[#E4E6EB]">
                                {item.questionGroup.questions.map(
                                  (gq, gIdx) => (
                                    <div
                                      key={`${gq.itemId}-${showAllAnswers}`}
                                      onDoubleClick={(e) => {
                                        e.stopPropagation();
                                        if (canEditQuestion(gq.question)) {
                                          setEditingQuestion(gq.question);
                                        }
                                      }}
                                      title={
                                        canEditQuestion(gq.question)
                                          ? 'Nhấn đúp để sửa câu hỏi'
                                          : undefined
                                      }
                                      className={`group rounded-[8px] -mx-2 px-2 py-1.5 transition-colors ${
                                        canEditQuestion(gq.question)
                                          ? 'hover:bg-[#F7F9FC]'
                                          : ''
                                      }`}
                                    >
                                      <div className="mb-1.5 flex items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="text-[13px] font-semibold text-[#202124]">
                                            Câu {gIdx + 1}
                                          </span>
                                          <span className="rounded-[4px] bg-[#F1F3F4] px-1.5 py-0.5 font-mono text-[11px] text-[#5F6368]">
                                            ID {gq.question.numericId}
                                          </span>
                                          {gq.pointsOverride !== null &&
                                            gq.pointsOverride !== undefined && (
                                              <Badge tone="neutral">
                                                {gq.pointsOverride} điểm
                                              </Badge>
                                            )}
                                        </div>
                                        <button
                                          type="button"
                                          title="Hỏi đáp"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setCommentQuestion(gq.question);
                                          }}
                                          onDoubleClick={(e) =>
                                            e.stopPropagation()
                                          }
                                          className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#5F6368] opacity-0 group-hover:opacity-100 hover:bg-[#EAECEF] hover:text-[#202124] transition-opacity cursor-pointer"
                                        >
                                          <MessageSquare
                                            className="h-3.5 w-3.5"
                                            strokeWidth={1.75}
                                          />
                                        </button>
                                      </div>
                                      <QuestionRenderer
                                        question={gq.question}
                                        showMeta={false}
                                        showAnswerDefault={showAllAnswers}
                                      />
                                    </div>
                                  ),
                                )}
                              </div>
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {exam.closing && exam.closing.length > 0 && (
        <Card
          onDoubleClick={() => canEdit && setMetaOpen(true)}
          title={canEdit ? 'Nhấn đúp để sửa lời kết' : undefined}
          className={`p-4 ${canEdit ? 'hover:border-[#AECBFA] transition-colors' : ''}`}
        >
          <ContentBlocksRenderer blocks={exam.closing} />
        </Card>
      )}

      {/* Centered Exam Metadata Edit Modal */}
      <Modal
        open={metaOpen}
        onClose={() => !savingMeta && setMetaOpen(false)}
        title="Sửa thông tin đề thi"
        size="xl"
      >
        <form onSubmit={handleSaveMeta} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Input
                label="Tiêu đề đề thi"
                required
                value={metaForm.title}
                onChange={(e) =>
                  setMetaForm({ ...metaForm, title: e.target.value })
                }
              />
            </div>
            <Select
              label="Hiển thị"
              value={metaForm.visibility}
              onChange={(e) =>
                setMetaForm({
                  ...metaForm,
                  visibility: e.target.value as ContentVisibility,
                })
              }
            >
              <option value="PUBLIC">Công khai</option>
              <option value="PRIVATE">Riêng tư</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Môn học"
              value={metaForm.subject}
              onChange={(e) =>
                setMetaForm({ ...metaForm, subject: e.target.value })
              }
            />
            <Input
              label="Khối"
              value={metaForm.grade}
              onChange={(e) =>
                setMetaForm({ ...metaForm, grade: e.target.value })
              }
            />
            <Input
              label="Thời gian (phút)"
              type="number"
              min="1"
              value={metaForm.durationMinutes}
              onChange={(e) =>
                setMetaForm({ ...metaForm, durationMinutes: e.target.value })
              }
            />
            <Input
              label="Tổng điểm"
              type="number"
              step="0.25"
              value={metaForm.totalPoints}
              onChange={(e) =>
                setMetaForm({ ...metaForm, totalPoints: e.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input
              label="Kỳ thi"
              value={metaForm.examType}
              onChange={(e) =>
                setMetaForm({ ...metaForm, examType: e.target.value })
              }
            />
            <Input
              label="Mã đề"
              value={metaForm.examCode}
              onChange={(e) =>
                setMetaForm({ ...metaForm, examCode: e.target.value })
              }
            />
            <Input
              label="Năm học"
              value={metaForm.schoolYear}
              onChange={(e) =>
                setMetaForm({ ...metaForm, schoolYear: e.target.value })
              }
            />
            <Input
              label="Đơn vị"
              value={metaForm.organization}
              onChange={(e) =>
                setMetaForm({ ...metaForm, organization: e.target.value })
              }
            />
          </div>

          <ContentBlocksEditor
            label="Hướng dẫn đầu đề"
            value={instructions}
            onChange={setInstructions}
            compact
            visibility={metaForm.visibility}
          />

          <ContentBlocksEditor
            label="Lời kết cuối đề"
            value={closing}
            onChange={setClosing}
            compact
            visibility={metaForm.visibility}
          />

          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setMetaOpen(false)}
              disabled={savingMeta}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={savingMeta}
              icon={<Save className="h-4 w-4" strokeWidth={1.75} />}
            >
              Lưu thông tin
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={sectionModalOpen}
        onClose={() => setSectionModalOpen(false)}
        title={editingSection ? 'Cập nhật phần thi' : 'Thêm phần thi'}
        size="lg"
      >
        <form onSubmit={handleSaveSection} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Nhãn phần"
              value={secLabel}
              onChange={(e) => setSecLabel(e.target.value)}
              placeholder="Phần I"
            />
            <Input
              label="Tiêu đề"
              value={secTitle}
              onChange={(e) => setSecTitle(e.target.value)}
              placeholder="Trắc nghiệm"
            />
            <Input
              label="Tổng điểm phần"
              type="number"
              step="0.25"
              min="0"
              value={secPoints}
              onChange={(e) => setSecPoints(e.target.value)}
            />
          </div>

          <ContentBlocksEditor
            label="Giới thiệu / Ngữ liệu phần"
            value={secIntro}
            onChange={setSecIntro}
            compact
            visibility={exam.visibility}
          />

          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setSectionModalOpen(false)}
              disabled={savingSection}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingSection}>
              Lưu
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(addTargetSectionId)}
        onClose={() => setAddTargetSectionId(null)}
        title="Thêm câu hỏi / nhóm vào phần thi"
        size="xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-1">
            {(
              [
                { id: 'EXISTING_QUESTION', label: 'Chọn câu hỏi' },
                { id: 'NEW_QUESTION', label: 'Tạo câu mới' },
                { id: 'EXISTING_QUESTION_GROUP', label: 'Chọn nhóm' },
                { id: 'NEW_QUESTION_GROUP', label: 'Tạo nhóm mới' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setItemMode(m.id)}
                className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                  itemMode === m.id
                    ? 'bg-white text-[#1D5CE5]'
                    : 'text-[#5F6368]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {itemMode === 'EXISTING_QUESTION' && (
            <div className="space-y-3">
              <Input
                placeholder="Tìm nội dung hoặc ID câu hỏi..."
                value={pickerKeyword}
                onChange={(e) => setPickerKeyword(e.target.value)}
              />
              <div className="max-h-[340px] overflow-y-auto rounded-[6px] border border-[#DADCE0] divide-y divide-[#DADCE0]">
                {pickerQuestionsQuery.isLoading ? (
                  <div className="p-3">
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : !pickerQuestionsQuery.data ||
                  pickerQuestionsQuery.data.items.length === 0 ? (
                  <EmptyState title="Không tìm thấy câu hỏi" />
                ) : (
                  pickerQuestionsQuery.data.items.map((q) => {
                    const checked = selectedQuestionIds.includes(q.id);
                    return (
                      <label
                        key={q.id}
                        className="flex items-start gap-2.5 px-3 py-2.5 hover:bg-[#F8F9FA] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedQuestionIds(
                              e.target.checked
                                ? [...selectedQuestionIds, q.id]
                                : selectedQuestionIds.filter((x) => x !== q.id),
                            )
                          }
                          className="mt-1"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[12px] font-semibold">
                              ID {q.numericId}
                            </span>
                            <Badge tone="blue">
                              {formatQuestionType(q.type)}
                            </Badge>
                          </div>
                          <div className="mt-0.5 truncate text-[13px] text-[#202124]">
                            {q.plainTextPreview}
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setAddTargetSectionId(null)}
                >
                  Hủy
                </Button>
                <Button
                  variant="primary"
                  loading={addingItems}
                  onClick={handleAddBatchQuestions}
                >
                  Thêm ({selectedQuestionIds.length})
                </Button>
              </div>
            </div>
          )}

          {itemMode === 'NEW_QUESTION' && (
            <QuestionForm
              defaultSubject={exam.subject || ''}
              defaultGrade={exam.grade || ''}
              submitLabel="Tạo & gắn vào đề"
              loading={addingItems}
              onCancel={() => setAddTargetSectionId(null)}
              onSubmit={handleAddNewQuestion}
            />
          )}

          {itemMode === 'EXISTING_QUESTION_GROUP' && (
            <div className="space-y-3">
              <Input
                placeholder="Tìm nhóm câu hỏi hoặc ID..."
                value={pickerKeyword}
                onChange={(e) => setPickerKeyword(e.target.value)}
              />
              <div className="max-h-[340px] overflow-y-auto rounded-[6px] border border-[#DADCE0] divide-y divide-[#DADCE0]">
                {pickerGroupsQuery.isLoading ? (
                  <div className="p-3">
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : !pickerGroupsQuery.data ||
                  pickerGroupsQuery.data.items.length === 0 ? (
                  <EmptyState title="Không tìm thấy nhóm" />
                ) : (
                  pickerGroupsQuery.data.items.map((g) => {
                    const checked = selectedGroupIds.includes(g.id);
                    return (
                      <label
                        key={g.id}
                        className="flex items-start gap-2.5 px-3 py-2.5 hover:bg-[#F8F9FA] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedGroupIds(
                              e.target.checked
                                ? [...selectedGroupIds, g.id]
                                : selectedGroupIds.filter((x) => x !== g.id),
                            )
                          }
                          className="mt-1"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[12px] font-semibold">
                              ID {g.numericId}
                            </span>
                            <Badge tone="blue">{g.questionCount} câu con</Badge>
                          </div>
                          <div className="mt-0.5 truncate text-[13px] font-medium">
                            {g.title || g.label || g.plainTextPreview}
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setAddTargetSectionId(null)}
                >
                  Hủy
                </Button>
                <Button
                  variant="primary"
                  loading={addingItems}
                  onClick={handleAddBatchGroups}
                >
                  Thêm ({selectedGroupIds.length})
                </Button>
              </div>
            </div>
          )}

          {itemMode === 'NEW_QUESTION_GROUP' && (
            <form onSubmit={handleAddNewGroup} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Nhãn nhóm"
                  value={newGroupLabel}
                  onChange={(e) => setNewGroupLabel(e.target.value)}
                  placeholder="Bài đọc"
                />
                <Input
                  label="Tiêu đề nhóm"
                  value={newGroupTitle}
                  onChange={(e) => setNewGroupTitle(e.target.value)}
                />
              </div>
              <ContentBlocksEditor
                label="Ngữ liệu chung"
                value={newGroupIntro}
                onChange={setNewGroupIntro}
                visibility={exam.visibility}
              />
              <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
                <Button
                  variant="secondary"
                  onClick={() => setAddTargetSectionId(null)}
                >
                  Hủy
                </Button>
                <Button type="submit" variant="primary" loading={addingItems}>
                  Tạo & gắn vào đề
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(editingQuestion)}
        onClose={() => !savingQuestion && setEditingQuestion(null)}
        title={
          editingQuestion
            ? `Sửa câu hỏi ID ${editingQuestion.numericId}`
            : 'Sửa câu hỏi'
        }
        size="2xl"
      >
        {editingQuestion && (
          <QuestionForm
            key={editingQuestion.id}
            initial={editingQuestion}
            submitLabel="Cập nhật"
            loading={savingQuestion}
            onCancel={() => setEditingQuestion(null)}
            onSubmit={handleUpdateQuestion}
          />
        )}
      </Modal>

      <Modal
        open={Boolean(editingGroup)}
        onClose={() => !savingGroup && setEditingGroup(null)}
        title={
          editingGroup
            ? `Sửa ngữ liệu nhóm ID ${editingGroup.numericId}`
            : 'Sửa ngữ liệu nhóm'
        }
        size="xl"
      >
        {editingGroup && (
          <form onSubmit={handleUpdateGroup} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Nhãn"
                value={editGroupLabel}
                onChange={(e) => setEditGroupLabel(e.target.value)}
              />
              <Input
                label="Tiêu đề"
                value={editGroupTitle}
                onChange={(e) => setEditGroupTitle(e.target.value)}
              />
            </div>

            <ContentBlocksEditor
              label="Ngữ liệu chung"
              value={editGroupIntro}
              onChange={setEditGroupIntro}
              visibility={editingGroup.visibility}
            />

            <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-4">
              <Button
                variant="secondary"
                onClick={() => setEditingGroup(null)}
                disabled={savingGroup}
              >
                Hủy
              </Button>
              <Button type="submit" variant="primary" loading={savingGroup}>
                Lưu ngữ liệu
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(commentQuestion)}
        onClose={() => setCommentQuestion(null)}
        title={
          commentQuestion
            ? `Hỏi đáp Câu ID ${commentQuestion.numericId}`
            : 'Hỏi đáp'
        }
        size="xl"
      >
        {commentQuestion && (
          <QuestionCommentsPanel
            questionId={commentQuestion.id}
            questionOwnerId={commentQuestion.ownerId}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingSection) || Boolean(deletingItem)}
        onClose={() => {
          setDeletingSection(null);
          setDeletingItem(null);
        }}
        onConfirm={handleConfirmDelete}
        title={deletingSection ? 'Xóa phần thi' : 'Gỡ khỏi phần thi'}
        message={
          deletingSection
            ? 'Xóa phần thi này khỏi đề? Các câu hỏi trong ngân hàng vẫn giữ nguyên.'
            : 'Gỡ mục này khỏi phần thi? Dữ liệu gốc trong ngân hàng vẫn giữ nguyên.'
        }
        confirmLabel={deletingSection ? 'Xóa phần' : 'Gỡ'}
        loading={deletingBusy}
      />

      <StartPracticeModal
        open={practiceOpen}
        onClose={() => setPracticeOpen(false)}
        examId={exam.id}
        examTitle={exam.title}
        sections={exam.sections.map((s) => ({
          id: s.id,
          label: s.label,
          title: s.title,
        }))}
      />
    </div>
  );
}
