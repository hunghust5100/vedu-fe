import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Layers, Plus } from 'lucide-react';
import { questionGroupsApi } from '@/api/questionGroups.api';
import { questionsApi } from '@/api/questions.api';
import { QuestionCommentsPanel } from '@/components/comments/QuestionCommentsPanel';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { TopicTreeSelect } from '@/components/content/TopicTreeSelect';
import { QuestionCard } from '@/components/questions/QuestionCard';
import { QuestionForm } from '@/components/questions/QuestionForm';
import { QuestionGroupCard } from '@/components/questions/QuestionGroupCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { formatStatusLabel, formatVisibilityLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentBlock, ContentVisibility } from '@/types/content';
import type {
  CreateQuestionRequest,
  QuestionDifficulty,
  QuestionResponse,
  QuestionStatus,
  QuestionType,
} from '@/types/question';
import type {
  QuestionGroupResponse,
  QuestionGroupStatus,
} from '@/types/questionGroup';
import type { EducationLevel } from '@/types/topic';

type BankTab = 'questions' | 'groups';

export function QuestionBankPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const canModify = (ownerId: string) =>
    user?.role === 'ADMIN' || (user?.role === 'TEACHER' && ownerId === user.id);

  const activeTab: BankTab =
    searchParams.get('tab') === 'groups' ? 'groups' : 'questions';

  const setActiveTab = (tab: BankTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'groups') {
      next.set('tab', 'groups');
    } else {
      next.delete('tab');
    }
    setSearchParams(next, { replace: true });
  };

  // --- Questions state ---
  const [qKeyword, setQKeyword] = useState('');
  const [qType, setQType] = useState<QuestionType | ''>('');
  const [qDifficulty, setQDifficulty] = useState('');
  const [qEducationLevel, setQEducationLevel] = useState<EducationLevel | ''>('');
  const [qTopicId, setQTopicId] = useState('');
  const [qIncludeSubTopics, setQIncludeSubTopics] = useState(true);
  const [qStatus, setQStatus] = useState<QuestionStatus | ''>('');
  const [qVisibility, setQVisibility] = useState<ContentVisibility | ''>('');
  const [qSortBy, setQSortBy] = useState('numericId');
  const [qPage, setQPage] = useState(0);

  // Question Modals
  const [viewingQuestion, setViewingQuestion] =
    useState<QuestionResponse | null>(null);
  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] =
    useState<QuestionResponse | null>(null);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [deletingQuestion, setDeletingQuestion] =
    useState<QuestionResponse | null>(null);
  const [deletingQuestionBusy, setDeletingQuestionBusy] = useState(false);

  // --- Groups state ---
  const [gKeyword, setGKeyword] = useState('');
  const [gEducationLevel, setGEducationLevel] = useState<EducationLevel | ''>('');
  const [gTopicId, setGTopicId] = useState('');
  const [gStatus, setGStatus] = useState<QuestionGroupStatus | ''>('');
  const [gVisibility, setGVisibility] = useState<ContentVisibility | ''>('');
  const [gPage, setGPage] = useState(0);

  // Group Modals
  const [viewingGroup, setViewingGroup] =
    useState<QuestionGroupResponse | null>(null);
  const [groupFormOpen, setGroupFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] =
    useState<QuestionGroupResponse | null>(null);
  const [groupLabel, setGroupLabel] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [groupSubject, setGroupSubject] = useState('');
  const [groupGrade, setGroupGrade] = useState('');
  const [groupTopicId, setGroupTopicId] = useState('');
  const [groupStatus, setGroupStatus] = useState<QuestionGroupStatus>('ACTIVE');
  const [groupVisibility, setGroupVisibility] =
    useState<ContentVisibility>('PUBLIC');
  const [groupIntro, setGroupIntro] = useState<ContentBlock[]>([
    { type: 'text', text: '' },
  ]);
  const [savingGroup, setSavingGroup] = useState(false);
  const [deletingGroup, setDeletingGroup] =
    useState<QuestionGroupResponse | null>(null);
  const [deletingGroupBusy, setDeletingGroupBusy] = useState(false);

  // Quick inline update busy map
  const [updatingIds, setUpdatingIds] = useState<Record<string, boolean>>({});

  const qFilterCount = [
    qType,
    qDifficulty,
    qEducationLevel,
    qTopicId,
    qStatus,
    qVisibility,
    qSortBy !== 'numericId' ? qSortBy : '',
  ].filter(Boolean).length;

  const gFilterCount = [
    gEducationLevel,
    gTopicId,
    gStatus,
    gVisibility,
  ].filter(Boolean).length;

  const questionsQuery = useQuery({
    queryKey: [
      'questions',
      'detailed',
      qKeyword,
      qType,
      qDifficulty,
      qEducationLevel,
      qTopicId,
      qIncludeSubTopics,
      qStatus,
      qVisibility,
      qSortBy,
      qPage,
    ],
    queryFn: () =>
      questionsApi.searchQuestionsDetailed({
        keyword: qKeyword.trim() || undefined,
        type: qType,
        difficultyLevel: qDifficulty ? Number(qDifficulty) : undefined,
        educationLevel: qEducationLevel,
        topicId: qTopicId || undefined,
        includeSubTopics: qIncludeSubTopics,
        status: qStatus,
        visibility: qVisibility,
        sortBy: qSortBy,
        sortDir: qSortBy === 'difficultyLevel' ? 'ASC' : 'DESC',
        page: qPage,
        size: 10,
      }),
    enabled: activeTab === 'questions',
  });

  const groupsQuery = useQuery({
    queryKey: [
      'question-groups',
      'detailed',
      gKeyword,
      gEducationLevel,
      gTopicId,
      gStatus,
      gVisibility,
      gPage,
    ],
    queryFn: () =>
      questionGroupsApi.searchGroupsDetailed({
        keyword: gKeyword.trim() || undefined,
        educationLevel: gEducationLevel,
        topicId: gTopicId || undefined,
        status: gStatus,
        visibility: gVisibility,
        sortBy: 'numericId',
        sortDir: 'DESC',
        page: gPage,
        size: 8,
      }),
    enabled: activeTab === 'groups',
  });

  const invalidateQuestions = async () => {
    await queryClient.invalidateQueries({ queryKey: ['questions'] });
    await queryClient.invalidateQueries({
      queryKey: ['overview', 'questions-total'],
    });
  };

  const invalidateGroups = async () => {
    await queryClient.invalidateQueries({ queryKey: ['question-groups'] });
  };

  // --- Question Handlers ---
  const openViewQuestion = (q: QuestionResponse) => {
    setViewingQuestion(q);
  };

  const openCreateQuestion = () => {
    setEditingQuestion(null);
    setQuestionFormOpen(true);
  };

  const openEditQuestion = (q: QuestionResponse) => {
    setEditingQuestion(q);
    setQuestionFormOpen(true);
  };

  const handleSaveQuestion = async (payload: CreateQuestionRequest) => {
    setSavingQuestion(true);
    try {
      if (editingQuestion) {
        const updated = await questionsApi.updateQuestion(
          editingQuestion.id,
          payload,
        );
        if (viewingQuestion?.id === updated.id) {
          setViewingQuestion(updated);
        }
        toast.success(`Đã cập nhật câu hỏi ID ${updated.numericId}`);
      } else {
        const created = await questionsApi.createQuestion(payload);
        toast.success(`Đã tạo câu hỏi ID ${created.numericId}`);
      }
      setQuestionFormOpen(false);
      await invalidateQuestions();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleQuickUpdateQuestion = async (
    q: QuestionResponse,
    patch: { difficulty?: QuestionDifficulty | null; topicId?: string | null },
  ) => {
    setUpdatingIds((prev) => ({ ...prev, [q.id]: true }));
    try {
      const nextDifficulty =
        'difficulty' in patch ? patch.difficulty : q.difficulty;
      const nextTopicId =
        'topicId' in patch ? patch.topicId : (q.topic?.id ?? null);
      const updated = await questionsApi.updateQuestion(q.id, {
        type: q.type,
        content: sanitizeContentBlocks(q.content),
        payload: q.payload,
        answer: q.answer,
        solution: q.solution ? sanitizeContentBlocks(q.solution) : null,
        defaultPoints: q.defaultPoints,
        subject:
          'topicId' in patch && patch.topicId ? null : (q.subject ?? null),
        grade: q.grade,
        difficulty: nextDifficulty,
        topicId: nextTopicId,
        tags: q.tags,
        status: q.status,
        visibility: q.visibility,
        sourceMeta: q.sourceMeta,
        ocrFlags: q.ocrFlags,
      });
      if (viewingQuestion?.id === updated.id) {
        setViewingQuestion(updated);
      }
      await invalidateQuestions();
      toast.success(`Đã cập nhật ID ${updated.numericId}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUpdatingIds((prev) => ({ ...prev, [q.id]: false }));
    }
  };

  const handleQuickUpdateGroupTopic = async (
    g: QuestionGroupResponse,
    nextTopicId: string | null,
  ) => {
    setUpdatingIds((prev) => ({ ...prev, [g.id]: true }));
    try {
      const updated = await questionGroupsApi.updateGroup(g.id, {
        label: g.label,
        title: g.title,
        introduction: sanitizeContentBlocks(g.introduction),
        defaultPoints: g.defaultPoints,
        subject: nextTopicId ? null : g.subject,
        grade: g.grade,
        topicId: nextTopicId,
        tags: g.tags,
        sourceMeta: g.sourceMeta,
        status: g.status,
        visibility: g.visibility,
      });
      if (viewingGroup?.id === updated.id) {
        setViewingGroup(updated);
      }
      await invalidateGroups();
      toast.success(`Đã cập nhật nhóm ID ${updated.numericId}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUpdatingIds((prev) => ({ ...prev, [g.id]: false }));
    }
  };

  const handleCloneQuestion = async (id: string) => {
    try {
      const cloned = await questionsApi.cloneQuestion(id);
      toast.success(`Đã nhân bản thành ID ${cloned.numericId}`);
      await invalidateQuestions();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleDeleteQuestionConfirm = async () => {
    if (!deletingQuestion) return;
    setDeletingQuestionBusy(true);
    try {
      await questionsApi.deleteQuestion(deletingQuestion.id);
      if (viewingQuestion?.id === deletingQuestion.id) {
        setViewingQuestion(null);
      }
      setDeletingQuestion(null);
      if (
        qPage > 0 &&
        questionsQuery.data &&
        questionsQuery.data.items.length === 1
      ) {
        setQPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa câu hỏi');
      await invalidateQuestions();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingQuestionBusy(false);
    }
  };

  const resetQuestionFilters = () => {
    setQType('');
    setQDifficulty('');
    setQEducationLevel('');
    setQTopicId('');
    setQIncludeSubTopics(true);
    setQStatus('');
    setQVisibility('');
    setQSortBy('numericId');
    setQPage(0);
  };

  // --- Group Handlers ---
  const openCreateGroup = () => {
    setEditingGroup(null);
    setGroupLabel('');
    setGroupTitle('');
    setGroupSubject('');
    setGroupGrade('');
    setGroupTopicId('');
    setGroupStatus('ACTIVE');
    setGroupVisibility('PUBLIC');
    setGroupIntro([{ type: 'text', text: '' }]);
    setGroupFormOpen(true);
  };

  const openQuickEditGroup = (g: QuestionGroupResponse) => {
    setEditingGroup(g);
    setGroupLabel(g.label || '');
    setGroupTitle(g.title || '');
    setGroupSubject(g.subject || '');
    setGroupGrade(g.grade || '');
    setGroupTopicId(g.topic?.id || '');
    setGroupStatus(g.status);
    setGroupVisibility(g.visibility);
    setGroupIntro(
      g.introduction && g.introduction.length > 0
        ? g.introduction
        : [{ type: 'text', text: '' }],
    );
    setGroupFormOpen(true);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIntro = sanitizeContentBlocks(groupIntro);
    if (cleanIntro.length === 0) {
      toast.warning('Vui lòng nhập ngữ liệu nhóm');
      return;
    }
    setSavingGroup(true);
    try {
      if (editingGroup) {
        const updated = await questionGroupsApi.updateGroup(editingGroup.id, {
          label: groupLabel.trim() || null,
          title: groupTitle.trim() || null,
          introduction: cleanIntro,
          subject: groupSubject.trim() || null,
          grade: groupGrade.trim() || null,
          topicId: groupTopicId || null,
          defaultPoints: editingGroup.defaultPoints ?? undefined,
          tags: editingGroup.tags,
          sourceMeta: editingGroup.sourceMeta ?? undefined,
          status: groupStatus,
          visibility: groupVisibility,
        });
        if (viewingGroup?.id === updated.id) {
          setViewingGroup(updated);
        }
        setGroupFormOpen(false);
        toast.success(`Đã cập nhật nhóm ID ${updated.numericId}`);
        await invalidateGroups();
      } else {
        const created = await questionGroupsApi.createGroup({
          label: groupLabel.trim() || null,
          title: groupTitle.trim() || null,
          introduction: cleanIntro,
          subject: groupSubject.trim() || null,
          grade: groupGrade.trim() || null,
          topicId: groupTopicId || null,
          status: groupStatus,
          visibility: groupVisibility,
        });
        setGroupFormOpen(false);
        toast.success(`Đã tạo nhóm ID ${created.numericId}`);
        await invalidateGroups();
        navigate(`/question-groups/${created.id}`);
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingGroup(false);
    }
  };

  const handleDeleteGroupConfirm = async () => {
    if (!deletingGroup) return;
    setDeletingGroupBusy(true);
    try {
      await questionGroupsApi.deleteGroup(deletingGroup.id);
      if (viewingGroup?.id === deletingGroup.id) {
        setViewingGroup(null);
      }
      setDeletingGroup(null);
      if (gPage > 0 && groupsQuery.data && groupsQuery.data.items.length === 1) {
        setGPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa nhóm câu hỏi');
      await invalidateGroups();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingGroupBusy(false);
    }
  };

  const resetGroupFilters = () => {
    setGEducationLevel('');
    setGTopicId('');
    setGStatus('');
    setGVisibility('');
    setGPage(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">
          Ngân hàng câu hỏi
        </h1>
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          onClick={
            activeTab === 'questions' ? openCreateQuestion : openCreateGroup
          }
        >
          {activeTab === 'questions' ? 'Tạo câu hỏi' : 'Tạo nhóm câu hỏi'}
        </Button>
      </div>

      {/* Unified tabs */}
      <div className="flex items-center gap-1 border-b border-[#DADCE0]">
        <button
          type="button"
          onClick={() => setActiveTab('questions')}
          className={cn(
            'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[14px] font-medium transition-colors cursor-pointer -mb-px',
            activeTab === 'questions'
              ? 'border-[#1D5CE5] text-[#1D5CE5]'
              : 'border-transparent text-[#5F6368] hover:text-[#202124]',
          )}
        >
          <span>Câu hỏi</span>
          {questionsQuery.data && (
            <Badge tone={activeTab === 'questions' ? 'blue' : 'neutral'}>
              {questionsQuery.data.totalElements}
            </Badge>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('groups')}
          className={cn(
            'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[14px] font-medium transition-colors cursor-pointer -mb-px',
            activeTab === 'groups'
              ? 'border-[#1D5CE5] text-[#1D5CE5]'
              : 'border-transparent text-[#5F6368] hover:text-[#202124]',
          )}
        >
          <Layers className="h-4 w-4" strokeWidth={1.75} />
          <span>Nhóm câu hỏi</span>
          {groupsQuery.data && (
            <Badge tone={activeTab === 'groups' ? 'blue' : 'neutral'}>
              {groupsQuery.data.totalElements}
            </Badge>
          )}
        </button>
      </div>

      {activeTab === 'questions' ? (
        <div className="space-y-4">
          <SearchFilterBar
            value={qKeyword}
            onChange={(val) => {
              setQKeyword(val);
              setQPage(0);
            }}
            placeholder="Tìm theo nội dung hoặc ID câu hỏi..."
            filterCount={qFilterCount}
            onResetFilters={resetQuestionFilters}
            filters={
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Select
                    value={qType}
                    onChange={(e) => {
                      setQType(e.target.value as QuestionType | '');
                      setQPage(0);
                    }}
                  >
                    <option value="">Tất cả loại câu</option>
                    <option value="SINGLE_CHOICE">Một đáp án</option>
                    <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
                    <option value="SHORT_ANSWER">Trả lời ngắn</option>
                    <option value="ESSAY">Tự luận</option>
                    <option value="TRUE_FALSE">Đúng / Sai</option>
                    <option value="TRUE_FALSE_MULTI">Đúng / Sai nhiều ý</option>
                    <option value="DRAG_AND_DROP">Kéo thả</option>
                  </Select>
                  <Select
                    value={qDifficulty}
                    onChange={(e) => {
                      setQDifficulty(e.target.value);
                      setQPage(0);
                    }}
                  >
                    <option value="">Tất cả mức độ</option>
                    <option value="1">Mức 1 · Nhận biết</option>
                    <option value="2">Mức 2 · Thông hiểu</option>
                    <option value="3">Mức 3 · Vận dụng</option>
                    <option value="4">Mức 4 · Vận dụng cao</option>
                  </Select>
                  <Select
                    value={qEducationLevel}
                    onChange={(e) => {
                      setQEducationLevel(e.target.value as EducationLevel | '');
                      setQTopicId('');
                      setQPage(0);
                    }}
                  >
                    <option value="">Tất cả cấp học</option>
                    <option value="TIEU_HOC">Tiểu học</option>
                    <option value="THCS">THCS</option>
                    <option value="THPT">THPT</option>
                    <option value="DAI_HOC">Đại học</option>
                    <option value="CHUNG_CHI">Chứng chỉ</option>
                    <option value="OTHER">Khác</option>
                  </Select>
                  <Select
                    value={qSortBy}
                    onChange={(e) => {
                      setQSortBy(e.target.value);
                      setQPage(0);
                    }}
                  >
                    <option value="numericId">Mới nhất (ID)</option>
                    <option value="difficultyLevel">Mức độ 1 → 4</option>
                    <option value="updatedAt">Cập nhật gần nhất</option>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
                  <div className="lg:col-span-2">
                    <TopicTreeSelect
                      value={qTopicId}
                      educationLevel={qEducationLevel}
                      onChange={(val) => {
                        setQTopicId(val);
                        setQPage(0);
                      }}
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-[13px] text-[#202124] px-1">
                    <input
                      type="checkbox"
                      checked={qIncludeSubTopics}
                      onChange={(e) => {
                        setQIncludeSubTopics(e.target.checked);
                        setQPage(0);
                      }}
                    />
                    Gồm topic con
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={qStatus}
                      onChange={(e) => {
                        setQStatus(e.target.value as QuestionStatus | '');
                        setQPage(0);
                      }}
                    >
                      <option value="">Trạng thái</option>
                      <option value="ACTIVE">Hoạt động</option>
                      <option value="DRAFT">Nháp</option>
                      <option value="ARCHIVED">Lưu trữ</option>
                    </Select>
                    <Select
                      value={qVisibility}
                      onChange={(e) => {
                        setQVisibility(
                          e.target.value as ContentVisibility | '',
                        );
                        setQPage(0);
                      }}
                    >
                      <option value="">Hiển thị</option>
                      <option value="PUBLIC">Công khai</option>
                      <option value="PRIVATE">Riêng tư</option>
                    </Select>
                  </div>
                </div>
              </div>
            }
          />

          {questionsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-44 w-full" />
            </div>
          ) : questionsQuery.isError ? (
            <Card className="p-4">
              <QueryErrorState
                error={questionsQuery.error}
                onRetry={() => void questionsQuery.refetch()}
              />
            </Card>
          ) : !questionsQuery.data || questionsQuery.data.items.length === 0 ? (
            <Card>
              <EmptyState
                title="Chưa có câu hỏi"
                action={
                  <Button variant="soft" onClick={openCreateQuestion}>
                    Tạo câu hỏi
                  </Button>
                }
              />
              {questionsQuery.data &&
                qPage > 0 &&
                questionsQuery.data.totalElements > 0 && (
                  <Pagination
                    page={questionsQuery.data.page}
                    totalPages={questionsQuery.data.totalPages}
                    totalElements={questionsQuery.data.totalElements}
                    onPageChange={setQPage}
                  />
                )}
            </Card>
          ) : (
            <div className="space-y-3">
              {questionsQuery.data.items.map((q) => (
                <QuestionCard
                  key={q.id}
                  question={q}
                  canModify={canModify(q.ownerId)}
                  updating={Boolean(updatingIds[q.id])}
                  onQuickUpdate={(patch) =>
                    void handleQuickUpdateQuestion(q, patch)
                  }
                  onView={() => openViewQuestion(q)}
                  onEdit={() => openEditQuestion(q)}
                  onClone={() => void handleCloneQuestion(q.id)}
                  onDelete={() => setDeletingQuestion(q)}
                />
              ))}
              <Card className="overflow-hidden">
                <Pagination
                  page={questionsQuery.data.page}
                  totalPages={questionsQuery.data.totalPages}
                  totalElements={questionsQuery.data.totalElements}
                  onPageChange={setQPage}
                />
              </Card>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <SearchFilterBar
            value={gKeyword}
            onChange={(val) => {
              setGKeyword(val);
              setGPage(0);
            }}
            placeholder="Tìm theo ngữ liệu, tiêu đề hoặc ID nhóm..."
            filterCount={gFilterCount}
            onResetFilters={resetGroupFilters}
            filters={
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Select
                  value={gEducationLevel}
                  onChange={(e) => {
                    setGEducationLevel(e.target.value as EducationLevel | '');
                    setGTopicId('');
                    setGPage(0);
                  }}
                >
                  <option value="">Tất cả cấp học</option>
                  <option value="TIEU_HOC">Tiểu học</option>
                  <option value="THCS">THCS</option>
                  <option value="THPT">THPT</option>
                  <option value="DAI_HOC">Đại học</option>
                  <option value="CHUNG_CHI">Chứng chỉ</option>
                  <option value="OTHER">Khác</option>
                </Select>
                <TopicTreeSelect
                  value={gTopicId}
                  educationLevel={gEducationLevel}
                  onChange={(val) => {
                    setGTopicId(val);
                    setGPage(0);
                  }}
                />
                <Select
                  value={gStatus}
                  onChange={(e) => {
                    setGStatus(e.target.value as QuestionGroupStatus | '');
                    setGPage(0);
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="DRAFT">Nháp</option>
                  <option value="ARCHIVED">Lưu trữ</option>
                </Select>
                <Select
                  value={gVisibility}
                  onChange={(e) => {
                    setGVisibility(e.target.value as ContentVisibility | '');
                    setGPage(0);
                  }}
                >
                  <option value="">Tất cả hiển thị</option>
                  <option value="PUBLIC">Công khai</option>
                  <option value="PRIVATE">Riêng tư</option>
                </Select>
              </div>
            }
          />

          {groupsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-52 w-full" />
              <Skeleton className="h-52 w-full" />
            </div>
          ) : groupsQuery.isError ? (
            <Card className="p-4">
              <QueryErrorState
                error={groupsQuery.error}
                onRetry={() => void groupsQuery.refetch()}
              />
            </Card>
          ) : !groupsQuery.data || groupsQuery.data.items.length === 0 ? (
            <Card>
              <EmptyState
                title="Chưa có nhóm câu hỏi"
                action={
                  <Button variant="soft" onClick={openCreateGroup}>
                    Tạo nhóm đầu tiên
                  </Button>
                }
              />
              {groupsQuery.data &&
                gPage > 0 &&
                groupsQuery.data.totalElements > 0 && (
                  <Pagination
                    page={groupsQuery.data.page}
                    totalPages={groupsQuery.data.totalPages}
                    totalElements={groupsQuery.data.totalElements}
                    onPageChange={setGPage}
                  />
                )}
            </Card>
          ) : (
            <div className="space-y-3">
              {groupsQuery.data.items.map((g) => (
                <QuestionGroupCard
                  key={g.id}
                  group={g}
                  canModify={canModify(g.ownerId)}
                  updating={Boolean(updatingIds[g.id])}
                  onQuickUpdateTopic={(topicId) =>
                    void handleQuickUpdateGroupTopic(g, topicId)
                  }
                  onViewDetail={() => setViewingGroup(g)}
                  onQuickEdit={() => openQuickEditGroup(g)}
                  onOpenManagePage={() => navigate(`/question-groups/${g.id}`)}
                  onDelete={() => setDeletingGroup(g)}
                />
              ))}
              <Card className="overflow-hidden">
                <Pagination
                  page={groupsQuery.data.page}
                  totalPages={groupsQuery.data.totalPages}
                  totalElements={groupsQuery.data.totalElements}
                  onPageChange={setGPage}
                />
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Centered Unified View + Hỏi đáp Modal */}
      <Modal
        open={Boolean(viewingQuestion)}
        onClose={() => setViewingQuestion(null)}
        title={
          viewingQuestion
            ? `Câu hỏi ID ${viewingQuestion.numericId}`
            : 'Chi tiết câu hỏi'
        }
        size="xl"
      >
        {viewingQuestion && (
          <div className="space-y-5">
            <QuestionRenderer question={viewingQuestion} showAnswerDefault />

            <div className="border-t border-[#DADCE0] pt-4 space-y-3">
              <h4 className="text-[14px] font-semibold text-[#202124]">
                Hỏi đáp
              </h4>
              <QuestionCommentsPanel
                questionId={viewingQuestion.id}
                questionOwnerId={viewingQuestion.ownerId}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Centered Create / Edit Question Modal */}
      <Modal
        open={questionFormOpen}
        onClose={() => !savingQuestion && setQuestionFormOpen(false)}
        title={
          editingQuestion
            ? `Sửa câu hỏi ID ${editingQuestion.numericId}`
            : 'Tạo câu hỏi mới'
        }
        size="2xl"
      >
        {questionFormOpen && (
          <QuestionForm
            key={editingQuestion?.id ?? 'new'}
            initial={editingQuestion}
            submitLabel={editingQuestion ? 'Cập nhật' : 'Tạo câu hỏi'}
            loading={savingQuestion}
            onCancel={() => setQuestionFormOpen(false)}
            onSubmit={handleSaveQuestion}
          />
        )}
      </Modal>

      {/* Centered View Group Modal */}
      <Modal
        open={Boolean(viewingGroup)}
        onClose={() => setViewingGroup(null)}
        title={
          viewingGroup
            ? `Nhóm câu hỏi ID ${viewingGroup.numericId}`
            : 'Chi tiết nhóm câu hỏi'
        }
        size="xl"
        footer={
          viewingGroup && (
            <>
              <Button
                variant="secondary"
                onClick={() => setViewingGroup(null)}
              >
                Đóng
              </Button>
              {canModify(viewingGroup.ownerId) && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    const g = viewingGroup;
                    setViewingGroup(null);
                    openQuickEditGroup(g);
                  }}
                >
                  Sửa ngữ liệu
                </Button>
              )}
              <Button
                variant="primary"
                icon={<ExternalLink className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => navigate(`/question-groups/${viewingGroup.id}`)}
              >
                Quản lý câu con
              </Button>
            </>
          )
        }
      >
        {viewingGroup && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[15px] font-semibold text-[#202124]">
                {viewingGroup.title || viewingGroup.label || 'Nhóm câu hỏi'}
              </span>
              <Badge tone="blue">{viewingGroup.questions.length} câu</Badge>
              <Badge
                tone={
                  viewingGroup.status === 'ACTIVE'
                    ? 'success'
                    : viewingGroup.status === 'DRAFT'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {formatStatusLabel(viewingGroup.status)}
              </Badge>
              <Badge tone="neutral">
                {formatVisibilityLabel(viewingGroup.visibility)}
              </Badge>
            </div>

            <div className="rounded-[8px] border border-[#DCE5F7] bg-[#F6F9FE] p-4 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#1D5CE5]">
                {viewingGroup.label || 'Ngữ liệu chung'}
              </div>
              <ContentBlocksRenderer blocks={viewingGroup.introduction} />
            </div>

            {viewingGroup.questions.length > 0 ? (
              <div className="space-y-3">
                {viewingGroup.questions.map((item, idx) => (
                  <div
                    key={item.itemId}
                    className="rounded-[8px] border border-[#DADCE0] p-4"
                  >
                    <QuestionRenderer
                      question={item.question}
                      displayPrefix={`Câu ${idx + 1}`}
                      pointsOverride={item.pointsOverride}
                      showAnswerDefault
                    />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="Nhóm chưa có câu hỏi con" />
            )}
          </div>
        )}
      </Modal>

      {/* Centered Create / Quick Edit Group Modal */}
      <Modal
        open={groupFormOpen}
        onClose={() => !savingGroup && setGroupFormOpen(false)}
        title={
          editingGroup
            ? `Sửa nhóm câu hỏi ID ${editingGroup.numericId}`
            : 'Tạo nhóm câu hỏi'
        }
        size="xl"
      >
        <form onSubmit={handleSaveGroup} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nhãn"
              value={groupLabel}
              onChange={(e) => setGroupLabel(e.target.value)}
              placeholder="Đoạn văn 1"
            />
            <Input
              label="Tiêu đề"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Đọc hiểu"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <TopicTreeSelect
              label="Topic"
              value={groupTopicId}
              onChange={setGroupTopicId}
              placeholder="Không chọn"
            />
            <Input
              label="Môn học"
              value={groupSubject}
              onChange={(e) => setGroupSubject(e.target.value)}
            />
            <Input
              label="Khối / Lớp"
              value={groupGrade}
              onChange={(e) => setGroupGrade(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Trạng thái"
              value={groupStatus}
              onChange={(e) =>
                setGroupStatus(e.target.value as QuestionGroupStatus)
              }
            >
              <option value="ACTIVE">Hoạt động</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
            <Select
              label="Hiển thị"
              value={groupVisibility}
              onChange={(e) =>
                setGroupVisibility(e.target.value as ContentVisibility)
              }
            >
              <option value="PUBLIC">Công khai</option>
              <option value="PRIVATE">Riêng tư</option>
            </Select>
          </div>

          <ContentBlocksEditor
            label="Ngữ liệu chung"
            value={groupIntro}
            onChange={setGroupIntro}
            visibility={groupVisibility}
          />

          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setGroupFormOpen(false)}
              disabled={savingGroup}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingGroup}>
              {editingGroup ? 'Cập nhật nhóm' : 'Tạo nhóm'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingQuestion)}
        onClose={() => setDeletingQuestion(null)}
        onConfirm={handleDeleteQuestionConfirm}
        title="Xóa câu hỏi"
        message={`Xóa câu hỏi ID ${deletingQuestion?.numericId}? Hệ thống chặn xóa nếu câu hỏi đang thuộc đề thi đã xuất bản.`}
        confirmLabel="Xóa"
        loading={deletingQuestionBusy}
      />

      <ConfirmDialog
        open={Boolean(deletingGroup)}
        onClose={() => setDeletingGroup(null)}
        onConfirm={handleDeleteGroupConfirm}
        title="Xóa nhóm câu hỏi"
        message={`Xóa nhóm ID ${deletingGroup?.numericId}? Các câu hỏi con trong ngân hàng vẫn được giữ nguyên.`}
        confirmLabel="Xóa"
        loading={deletingGroupBusy}
      />
    </div>
  );
}
