import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ClipboardCheck,
  Copy,
  Eye,
  Grid3x3,
  Pencil,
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
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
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

  const [tab, setTab] = useState<'edit' | 'preview'>('preview');
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [initializedTab, setInitializedTab] = useState(false);
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  // Metadata state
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

  // Section modal (add / edit)
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] =
    useState<ExamSectionDetailResponse | null>(null);
  const [secLabel, setSecLabel] = useState('');
  const [secTitle, setSecTitle] = useState('');
  const [secPoints, setSecPoints] = useState('');
  const [secIntro, setSecIntro] = useState<ContentBlock[]>([]);
  const [savingSection, setSavingSection] = useState(false);

  // Add item dual-mode modal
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

  // Editable section items state for reorder/displayNumber/pointsOverride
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

  // Comments Drawer
  const [commentQuestion, setCommentQuestion] =
    useState<QuestionResponse | null>(null);

  // In-place Question edit Drawer
  const [editingQuestion, setEditingQuestion] =
    useState<QuestionResponse | null>(null);
  const [savingQuestion, setSavingQuestion] = useState(false);

  // In-place Question Group edit Drawer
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
    setInitializedTab(false);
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
    if (!exam || initializedTab) return;
    setTab(canEdit ? 'edit' : 'preview');
    setInitializedTab(true);
  }, [exam?.id, canEdit, initializedTab]);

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
      toast.success(`Đã nhân bản đề #${cloned.numericId}`);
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
      toast.success('Đã đổi thứ tự phần thi');
      await refreshExam();
    } catch (err) {
      setLocalSections(prevSections);
      toast.error(toAppApiError(err).message);
    }
  };

  const moveItemInSection = (
    sectionId: string,
    index: number,
    dir: -1 | 1,
  ) => {
    setLocalSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const target = index + dir;
        if (target < 0 || target >= sec.items.length) return sec;
        const nextItems = [...sec.items];
        const [moved] = nextItems.splice(index, 1);
        nextItems.splice(target, 0, moved);
        return { ...sec, items: nextItems };
      }),
    );
  };

  const updateItemField = (
    sectionId: string,
    itemId: string,
    field: 'displayNumber' | 'pointsOverride',
    value: string,
  ) => {
    setLocalSections((prev) =>
      prev.map((sec) =>
        sec.id !== sectionId
          ? sec
          : {
              ...sec,
              items: sec.items.map((item) =>
                item.id !== itemId
                  ? item
                  : {
                      ...item,
                      [field]:
                        field === 'pointsOverride'
                          ? value !== ''
                            ? Number(value)
                            : null
                          : value,
                    },
              ),
            },
      ),
    );
  };

  const handleSaveSectionOrder = async (sec: ExamSectionDetailResponse) => {
    setSavingOrderSectionId(sec.id);
    try {
      await examsApi.reorderItems(id, sec.id, {
        items: sec.items.map((item) => ({
          itemId: item.id,
          displayNumber: item.displayNumber?.trim() || null,
          displayLabel: item.displayLabel || null,
          pointsOverride: item.pointsOverride,
        })),
      });
      toast.success('Đã lưu thứ tự câu hỏi');
      await refreshExam();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingOrderSectionId(null);
    }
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
      toast.success(`Đã cập nhật câu hỏi #${updated.numericId}`);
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

  const openEditGroupDrawer = (group: QuestionGroupResponse) => {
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
      toast.success(`Đã cập nhật ngữ liệu nhóm #${updated.numericId}`);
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
        await examsApi.removeItem(id, deletingItem.sectionId, deletingItem.itemId);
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
    <div className="space-y-5">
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
            #{exam.numericId}
          </Badge>
          <h1 className="text-[20px] font-semibold text-[#202124] truncate">
            {exam.title}
          </h1>
          <Badge tone={examTone(exam.status)}>
            {formatStatusLabel(exam.status)}
          </Badge>
          <Badge tone="neutral">{formatVisibilityLabel(exam.visibility)}</Badge>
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
          {exam.status === 'PUBLISHED' && (
            <>
              <Button
                variant="soft"
                icon={<Play className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => setPracticeOpen(true)}
              >
                Luyện tập
              </Button>
              {(user?.role === 'ADMIN' || user?.role === 'TEACHER') && (
                <Button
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
              <div className="inline-flex rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-0.5">
                <button
                  type="button"
                  onClick={() => setTab('edit')}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[13px] font-medium cursor-pointer ${
                    tab === 'edit'
                      ? 'bg-white text-[#1A73E8]'
                      : 'text-[#5F6368]'
                  }`}
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Soạn đề
                </button>
                <button
                  type="button"
                  onClick={() => setTab('preview')}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[13px] font-medium cursor-pointer ${
                    tab === 'preview'
                      ? 'bg-white text-[#1A73E8]'
                      : 'text-[#5F6368]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Xem đề
                </button>
              </div>

              <Select
                containerClassName="w-36 shrink-0"
                value={exam.status}
                onChange={(e) =>
                  handleStatusChange(e.target.value as ExamStatus)
                }
                className="h-9 text-[13px]"
              >
                <option value="DRAFT">Bản nháp</option>
                <option value="PUBLISHED">Đã xuất bản</option>
                <option value="ARCHIVED">Lưu trữ</option>
              </Select>

              <Button
                variant="secondary"
                icon={<Copy className="h-4 w-4" strokeWidth={1.75} />}
                onClick={handleClone}
              >
                Nhân bản
              </Button>
            </>
          )}
        </div>
      </div>

      {tab === 'edit' && canEdit ? (
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Thông tin chung"
              action={
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setMetaOpen((p) => !p)}
                >
                  {metaOpen ? 'Thu gọn' : 'Mở rộng'}
                </Button>
              }
            />
            {metaOpen && (
              <form onSubmit={handleSaveMeta} className="p-4 space-y-4">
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
                      setMetaForm({
                        ...metaForm,
                        durationMinutes: e.target.value,
                      })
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

                <div className="flex justify-end">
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
            )}
          </Card>

          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#202124]">
              Thành phần đề thi ({localSections.length})
            </h2>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => openSectionModal()}
            >
              Thêm phần
            </Button>
          </div>

          {localSections.length === 0 ? (
            <Card>
              <EmptyState
                title="Chưa có phần thi"
                action={
                  <Button variant="soft" onClick={() => openSectionModal()}>
                    Thêm phần đầu tiên
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {localSections.map((sec, sIdx) => (
                <Card key={sec.id}>
                  <CardHeader
                    title={
                      [sec.label, sec.title].filter(Boolean).join(' · ') ||
                      `Phần ${sIdx + 1}`
                    }
                    action={
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sec.points !== null && sec.points !== undefined && (
                          <Badge tone="neutral">{sec.points} điểm</Badge>
                        )}
                        <button
                          type="button"
                          disabled={sIdx === 0}
                          onClick={() => handleMoveSection(sIdx, -1)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          disabled={sIdx === localSections.length - 1}
                          onClick={() => handleMoveSection(sIdx, 1)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openSectionModal(sec)}
                        >
                          Sửa phần
                        </Button>
                        {sec.items.length > 0 && (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={savingOrderSectionId === sec.id}
                            onClick={() => handleSaveSectionOrder(sec)}
                          >
                            Lưu thứ tự
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="soft"
                          icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => openAddItemModal(sec.id)}
                        >
                          Thêm câu
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeletingSection(sec)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    }
                  />

                  <div className="p-4 space-y-3">
                    {sec.introduction && sec.introduction.length > 0 && (
                      <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
                        <ContentBlocksRenderer blocks={sec.introduction} />
                      </div>
                    )}

                    {sec.items.length === 0 ? (
                      <EmptyState title="Chưa có câu hỏi trong phần này" />
                    ) : (
                      sec.items.map((item, iIdx) => (
                        <div
                          key={item.id}
                          className="rounded-[8px] border border-[#DADCE0] p-3.5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] pb-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Input
                                containerClassName="w-28 shrink-0"
                                placeholder={`Câu ${iIdx + 1}`}
                                value={item.displayNumber || ''}
                                onChange={(e) =>
                                  updateItemField(
                                    sec.id,
                                    item.id,
                                    'displayNumber',
                                    e.target.value,
                                  )
                                }
                                className="h-7 text-[12px]"
                              />
                              <Input
                                containerClassName="w-20 shrink-0"
                                type="number"
                                step="0.05"
                                min="0"
                                placeholder="Điểm"
                                value={item.pointsOverride ?? ''}
                                onChange={(e) =>
                                  updateItemField(
                                    sec.id,
                                    item.id,
                                    'pointsOverride',
                                    e.target.value,
                                  )
                                }
                                className="h-7 text-[12px]"
                              />
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={iIdx === 0}
                                onClick={() =>
                                  moveItemInSection(sec.id, iIdx, -1)
                                }
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                disabled={iIdx === sec.items.length - 1}
                                onClick={() =>
                                  moveItemInSection(sec.id, iIdx, 1)
                                }
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                              </button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-[#C5221F] hover:bg-[#FCE8E6]"
                                onClick={() =>
                                  setDeletingItem({
                                    sectionId: sec.id,
                                    itemId: item.id,
                                  })
                                }
                              >
                                Gỡ
                              </Button>
                            </div>
                          </div>

                          {item.itemType === 'QUESTION' && item.question && (
                            <QuestionRenderer
                              question={item.question}
                              pointsOverride={item.pointsOverride}
                              showAnswerDefault
                              onOpenComments={setCommentQuestion}
                              actions={
                                canEditQuestion(item.question) ? (
                                  <Button
                                    size="sm"
                                    variant="soft"
                                    icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                    onClick={() =>
                                      setEditingQuestion(item.question!)
                                    }
                                  >
                                    Sửa
                                  </Button>
                                ) : undefined
                              }
                            />
                          )}

                          {item.itemType === 'QUESTION_GROUP' &&
                            item.questionGroup && (
                              <div className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <Badge tone="blue">Nhóm câu hỏi</Badge>
                                    <Badge tone="neutral" className="font-mono">
                                      #{item.questionGroup.numericId}
                                    </Badge>
                                    <span className="text-[14px] font-semibold">
                                      {item.questionGroup.title ||
                                        item.questionGroup.label}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {canEditGroup(item.questionGroup) && (
                                      <Button
                                        size="sm"
                                        variant="soft"
                                        icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                        onClick={() =>
                                          openEditGroupDrawer(
                                            item.questionGroup!,
                                          )
                                        }
                                      >
                                        Sửa ngữ liệu
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        navigate(
                                          `/question-groups/${item.questionGroup!.id}`,
                                        )
                                      }
                                    >
                                      Mở nhóm
                                    </Button>
                                  </div>
                                </div>
                                <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
                                  <ContentBlocksRenderer
                                    blocks={item.questionGroup.introduction}
                                  />
                                </div>
                                <div className="space-y-3 pl-4 border-l border-[#DADCE0]">
                                  {item.questionGroup.questions.map((gq) => (
                                    <QuestionRenderer
                                      key={gq.itemId}
                                      question={gq.question}
                                      pointsOverride={gq.pointsOverride}
                                      showAnswerDefault
                                      onOpenComments={setCommentQuestion}
                                      actions={
                                        canEditQuestion(gq.question) ? (
                                          <Button
                                            size="sm"
                                            variant="soft"
                                            icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                            onClick={() =>
                                              setEditingQuestion(gq.question)
                                            }
                                          >
                                            Sửa
                                          </Button>
                                        ) : undefined
                                      }
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {exam.organization && (
                  <div className="text-[12px] font-medium uppercase text-[#5F6368]">
                    {exam.organization}
                  </div>
                )}
                <h2 className="text-[18px] font-semibold text-[#202124]">
                  {exam.title}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[#5F6368]">
                  {exam.subject && <span>Môn: {exam.subject}</span>}
                  {exam.grade && <span>· Khối {exam.grade}</span>}
                  {exam.examCode && <span>· Mã đề {exam.examCode}</span>}
                  {exam.durationMinutes && (
                    <span>· {exam.durationMinutes} phút</span>
                  )}
                  <span>· {exam.totalQuestions} câu hỏi</span>
                </div>
              </div>

              {(exam.hasAnswers || exam.hasSolutions) && (
                <Button
                  size="sm"
                  variant={showAllAnswers ? 'soft' : 'secondary'}
                  onClick={() => setShowAllAnswers((prev) => !prev)}
                >
                  {showAllAnswers ? 'Ẩn tất cả đáp án' : 'Hiện tất cả đáp án'}
                </Button>
              )}
            </div>

            {exam.instructions && exam.instructions.length > 0 && (
              <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
                <ContentBlocksRenderer blocks={exam.instructions} />
              </div>
            )}
          </Card>

          {exam.sections.length === 0 ? (
            <Card>
              <EmptyState title="Đề thi chưa có nội dung" />
            </Card>
          ) : (
            exam.sections.map((sec, sIdx) => (
              <Card key={sec.id}>
                <CardHeader
                  title={
                    [sec.label, sec.title].filter(Boolean).join(' · ') ||
                    `Phần ${sIdx + 1}`
                  }
                  action={
                    sec.points !== null && sec.points !== undefined ? (
                      <Badge tone="neutral">{sec.points} điểm</Badge>
                    ) : undefined
                  }
                />
                <div className="p-4 space-y-4">
                  {sec.introduction && sec.introduction.length > 0 && (
                    <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
                      <ContentBlocksRenderer blocks={sec.introduction} />
                    </div>
                  )}

                  {sec.items.map((item, iIdx) => (
                    <div
                      key={item.id}
                      className="border-b border-[#DADCE0] last:border-b-0 pb-4 last:pb-0"
                    >
                      {item.itemType === 'QUESTION' && item.question && (
                        <QuestionRenderer
                          key={`${item.question.id}-${showAllAnswers}`}
                          question={item.question}
                          displayPrefix={item.displayNumber || `Câu ${iIdx + 1}`}
                          pointsOverride={item.pointsOverride}
                          showAnswerDefault={showAllAnswers}
                          onOpenComments={setCommentQuestion}
                          actions={
                            canEditQuestion(item.question) ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                onClick={() =>
                                  setEditingQuestion(item.question!)
                                }
                              >
                                Sửa
                              </Button>
                            ) : undefined
                          }
                        />
                      )}

                      {item.itemType === 'QUESTION_GROUP' &&
                        item.questionGroup && (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {item.displayNumber && (
                                  <span className="text-[14px] font-semibold">
                                    {item.displayNumber}
                                  </span>
                                )}
                                <Badge tone="blue">Nhóm câu hỏi</Badge>
                                <span className="text-[14px] font-semibold text-[#202124]">
                                  {item.questionGroup.title ||
                                    item.questionGroup.label}
                                </span>
                              </div>
                              {canEditGroup(item.questionGroup) && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                  onClick={() =>
                                    openEditGroupDrawer(item.questionGroup!)
                                  }
                                >
                                  Sửa ngữ liệu
                                </Button>
                              )}
                            </div>
                            <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
                              <ContentBlocksRenderer
                                blocks={item.questionGroup.introduction}
                              />
                            </div>
                            <div className="space-y-4 pl-4 border-l border-[#DADCE0]">
                              {item.questionGroup.questions.map((gq, gIdx) => (
                                <QuestionRenderer
                                  key={`${gq.itemId}-${showAllAnswers}`}
                                  question={gq.question}
                                  displayPrefix={`Câu ${gIdx + 1}`}
                                  pointsOverride={gq.pointsOverride}
                                  showAnswerDefault={showAllAnswers}
                                  onOpenComments={setCommentQuestion}
                                  actions={
                                    canEditQuestion(gq.question) ? (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                                        onClick={() =>
                                          setEditingQuestion(gq.question)
                                        }
                                      >
                                        Sửa
                                      </Button>
                                    ) : undefined
                                  }
                                />
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </Card>
            ))
          )}

          {exam.closing && exam.closing.length > 0 && (
            <Card className="p-4">
              <ContentBlocksRenderer blocks={exam.closing} />
            </Card>
          )}
        </div>
      )}

      <Modal
        open={sectionModalOpen}
        onClose={() => setSectionModalOpen(false)}
        title={editingSection ? 'Cập nhật phần thi' : 'Thêm phần thi'}
        className="max-w-[680px]"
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
        className="max-w-[840px]"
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
                    ? 'bg-white text-[#1A73E8]'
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
                placeholder="Tìm nội dung câu hỏi..."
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
                              #{q.numericId}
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
            <div className="max-h-[70vh] overflow-y-auto pr-1">
              <QuestionForm
                defaultSubject={exam.subject || ''}
                defaultGrade={exam.grade || ''}
                submitLabel="Tạo & gắn vào đề"
                loading={addingItems}
                onCancel={() => setAddTargetSectionId(null)}
                onSubmit={handleAddNewQuestion}
              />
            </div>
          )}

          {itemMode === 'EXISTING_QUESTION_GROUP' && (
            <div className="space-y-3">
              <Input
                placeholder="Tìm nhóm câu hỏi..."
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
                              #{g.numericId}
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

      <Drawer
        open={Boolean(editingQuestion)}
        onClose={() => !savingQuestion && setEditingQuestion(null)}
        title={
          editingQuestion
            ? `Sửa câu hỏi #${editingQuestion.numericId}`
            : 'Sửa câu hỏi'
        }
        size="xl"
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
      </Drawer>

      <Drawer
        open={Boolean(editingGroup)}
        onClose={() => !savingGroup && setEditingGroup(null)}
        title={
          editingGroup
            ? `Sửa ngữ liệu nhóm #${editingGroup.numericId}`
            : 'Sửa ngữ liệu nhóm'
        }
        size="lg"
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
      </Drawer>

      <Drawer
        open={Boolean(commentQuestion)}
        onClose={() => setCommentQuestion(null)}
        title={
          commentQuestion
            ? `Hỏi đáp Câu #${commentQuestion.numericId}`
            : 'Hỏi đáp'
        }
        size="lg"
      >
        {commentQuestion && (
          <QuestionCommentsPanel
            questionId={commentQuestion.id}
            questionOwnerId={commentQuestion.ownerId}
          />
        )}
      </Drawer>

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
