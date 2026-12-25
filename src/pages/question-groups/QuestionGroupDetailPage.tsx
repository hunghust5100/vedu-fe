import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { questionGroupsApi } from '@/api/questionGroups.api';
import { questionsApi } from '@/api/questions.api';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { TopicTreeSelect } from '@/components/content/TopicTreeSelect';
import { QuestionForm } from '@/components/questions/QuestionForm';
import { Badge } from '@/components/ui/Badge';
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
import { formatQuestionType } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentBlock, ContentVisibility } from '@/types/content';
import type { CreateQuestionRequest, QuestionResponse } from '@/types/question';
import type {
  QuestionGroupItemResponse,
  QuestionGroupStatus,
} from '@/types/questionGroup';

export function QuestionGroupDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const groupQuery = useQuery({
    queryKey: ['question-group', id],
    queryFn: () => questionGroupsApi.getGroup(id, true),
    enabled: Boolean(id),
  });

  // Group edit state
  const [label, setLabel] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [topicId, setTopicId] = useState('');
  const [status, setStatus] = useState<QuestionGroupStatus>('ACTIVE');
  const [visibility, setVisibility] = useState<ContentVisibility>('PUBLIC');
  const [introduction, setIntroduction] = useState<ContentBlock[]>([]);
  const [items, setItems] = useState<QuestionGroupItemResponse[]>([]);
  const [savingGroup, setSavingGroup] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);

  // Add child question modal (dual mode)
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'bank' | 'new'>('bank');
  const [bankKeyword, setBankKeyword] = useState('');
  const [selectedBankIds, setSelectedBankIds] = useState<string[]>([]);
  const [addingChildren, setAddingChildren] = useState(false);

  // Remove child confirmation
  const [removingQuestionId, setRemovingQuestionId] = useState<string | null>(
    null,
  );
  const [removingBusy, setRemovingBusy] = useState(false);

  // Edit child question Drawer
  const [editingQuestion, setEditingQuestion] =
    useState<QuestionResponse | null>(null);
  const [savingChildQuestion, setSavingChildQuestion] = useState(false);

  const resetAddModal = () => {
    setAddModalOpen(false);
    setAddMode('bank');
    setBankKeyword('');
    setSelectedBankIds([]);
  };

  useEffect(() => {
    setAddModalOpen(false);
    setAddMode('bank');
    setBankKeyword('');
    setSelectedBankIds([]);
    setRemovingQuestionId(null);
    setEditingQuestion(null);
    setLabel('');
    setTitle('');
    setSubject('');
    setGrade('');
    setTopicId('');
    setIntroduction([]);
    setItems([]);
  }, [id]);

  useEffect(() => {
    const g = groupQuery.data;
    if (!g) return;
    setLabel(g.label || '');
    setTitle(g.title || '');
    setSubject(g.subject || '');
    setGrade(g.grade || '');
    setTopicId(g.topic?.id || '');
    setStatus(g.status);
    setVisibility(g.visibility);
    setIntroduction(g.introduction);
    setItems(g.questions);
  }, [groupQuery.data]);

  const excludeIds = items.map((i) => i.question.id);
  const bankQuery = useQuery({
    queryKey: ['questions', 'picker-group', bankKeyword, excludeIds.join(',')],
    queryFn: () =>
      questionsApi.searchQuestions({
        keyword: bankKeyword.trim() || undefined,
        excludeIds,
        page: 0,
        size: 12,
      }),
    enabled: addModalOpen && addMode === 'bank',
  });

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIntro = sanitizeContentBlocks(introduction);
    if (cleanIntro.length === 0) {
      toast.warning('Vui lòng nhập ngữ liệu nhóm');
      return;
    }
    const group = groupQuery.data;
    if (!group) return;
    setSavingGroup(true);
    try {
      await questionGroupsApi.updateGroup(id, {
        label: label.trim() || null,
        title: title.trim() || null,
        introduction: cleanIntro,
        subject: subject.trim() || null,
        grade: grade.trim() || null,
        topicId: topicId || null,
        defaultPoints: group.defaultPoints ?? undefined,
        tags: group.tags,
        sourceMeta: group.sourceMeta ?? undefined,
        status,
        visibility,
      });
      toast.success('Đã cập nhật nhóm');
      await queryClient.invalidateQueries({ queryKey: ['question-group', id] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingGroup(false);
    }
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setItems(copy);
  };

  const handleSaveOrder = async () => {
    if (items.length === 0) return;
    setSavingOrder(true);
    try {
      await questionGroupsApi.reorderQuestions(id, {
        items: items.map((item) => ({
          questionId: item.question.id,
          pointsOverride: item.pointsOverride,
        })),
      });
      toast.success('Đã lưu thứ tự câu hỏi');
      await queryClient.invalidateQueries({ queryKey: ['question-group', id] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleAddFromBank = async () => {
    if (selectedBankIds.length === 0) {
      toast.warning('Chọn ít nhất 1 câu hỏi');
      return;
    }
    setAddingChildren(true);
    try {
      await questionGroupsApi.addQuestions(id, {
        questions: selectedBankIds.map((qId) => ({ questionId: qId })),
      });
      setAddModalOpen(false);
      setSelectedBankIds([]);
      toast.success('Đã thêm câu hỏi vào nhóm');
      await queryClient.invalidateQueries({ queryKey: ['question-group', id] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAddingChildren(false);
    }
  };

  const handleAddInlineNew = async (payload: CreateQuestionRequest) => {
    setAddingChildren(true);
    try {
      await questionGroupsApi.addQuestions(id, {
        questions: [{ newQuestion: payload }],
      });
      setAddModalOpen(false);
      toast.success('Đã tạo và gắn câu hỏi vào nhóm');
      await queryClient.invalidateQueries({ queryKey: ['question-group', id] });
      await queryClient.invalidateQueries({ queryKey: ['questions'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setAddingChildren(false);
    }
  };

  const handleUpdateChildQuestion = async (payload: CreateQuestionRequest) => {
    if (!editingQuestion) return;
    setSavingChildQuestion(true);
    try {
      const updated = await questionsApi.updateQuestion(
        editingQuestion.id,
        payload,
      );
      setEditingQuestion(null);
      toast.success(`Đã cập nhật câu hỏi #${updated.numericId}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['question-group', id] }),
        queryClient.invalidateQueries({ queryKey: ['questions'] }),
      ]);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingChildQuestion(false);
    }
  };

  const handleRemoveConfirm = async () => {
    if (!removingQuestionId) return;
    setRemovingBusy(true);
    try {
      await questionGroupsApi.removeQuestion(id, removingQuestionId);
      setRemovingQuestionId(null);
      toast.success('Đã gỡ câu hỏi khỏi nhóm');
      await queryClient.invalidateQueries({ queryKey: ['question-group', id] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setRemovingBusy(false);
    }
  };

  if (groupQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (groupQuery.isError) {
    return (
      <QueryErrorState
        error={groupQuery.error}
        onRetry={() => void groupQuery.refetch()}
      />
    );
  }

  const group = groupQuery.data;
  if (!group) {
    return <EmptyState title="Không tìm thấy nhóm câu hỏi" />;
  }
  const canEdit =
    user?.role === 'ADMIN' ||
    (user?.role === 'TEACHER' && group.ownerId === user.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => navigate('/question-groups')}
          >
            Nhóm câu hỏi
          </Button>
          <Badge tone="neutral" className="font-mono">
            #{group.numericId}
          </Badge>
          <h1 className="text-[20px] font-semibold text-[#202124]">
            {group.title || group.label || 'Chi tiết nhóm'}
          </h1>
        </div>
      </div>

      <Card>
        <CardHeader title="Thông tin & Ngữ liệu chung" />
        <form onSubmit={handleSaveMeta} className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Nhãn"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <Input
              label="Tiêu đề"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <TopicTreeSelect
              label="Topic"
              value={topicId}
              onChange={setTopicId}
              placeholder="Không chọn"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input
              label="Môn học"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <Input
              label="Khối / Lớp"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
            <Select
              label="Trạng thái"
              value={status}
              onChange={(e) => setStatus(e.target.value as QuestionGroupStatus)}
            >
              <option value="ACTIVE">Hoạt động</option>
              <option value="DRAFT">Nháp</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
            <Select
              label="Hiển thị"
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as ContentVisibility)
              }
            >
              <option value="PUBLIC">Công khai</option>
              <option value="PRIVATE">Riêng tư</option>
            </Select>
          </div>

          <ContentBlocksEditor
            label="Ngữ liệu"
            value={introduction}
            onChange={setIntroduction}
            visibility={visibility}
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              loading={savingGroup}
              icon={<Save className="h-4 w-4" strokeWidth={1.75} />}
            >
              Lưu ngữ liệu
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader
          title={`Câu hỏi con (${items.length})`}
          action={
            <div className="flex items-center gap-2">
              {items.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={savingOrder}
                  icon={<Save className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={handleSaveOrder}
                >
                  Lưu thứ tự
                </Button>
              )}
              <Button
                size="sm"
                variant="primary"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => {
                  setAddMode('bank');
                  setBankKeyword('');
                  setSelectedBankIds([]);
                  setAddModalOpen(true);
                }}
              >
                Thêm câu hỏi
              </Button>
            </div>
          }
        />

        <div className="p-4 space-y-3">
          {items.length === 0 ? (
            <EmptyState title="Chưa có câu hỏi con" />
          ) : (
            items.map((item, idx) => (
              <div
                key={item.itemId}
                className="rounded-[8px] border border-[#DADCE0] p-4 space-y-3"
              >
                <QuestionRenderer
                  question={item.question}
                  displayPrefix={`Câu ${idx + 1}`}
                  pointsOverride={item.pointsOverride}
                  actions={
                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="soft"
                          icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => setEditingQuestion(item.question)}
                        >
                          Sửa
                        </Button>
                      )}
                      <Input
                        containerClassName="w-20 shrink-0"
                        type="number"
                        step="0.05"
                        min="0"
                        placeholder="Điểm"
                        value={item.pointsOverride ?? ''}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = {
                            ...item,
                            pointsOverride:
                              e.target.value !== ''
                                ? Number(e.target.value)
                                : null,
                          };
                          setItems(next);
                        }}
                        className="h-7 text-[12px]"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemovingQuestionId(item.question.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  }
                />
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal
        open={addModalOpen}
        onClose={resetAddModal}
        title="Thêm câu hỏi vào nhóm"
        className="max-w-[820px]"
      >
        <div className="space-y-4">
          <div className="inline-flex rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-0.5">
            <button
              type="button"
              onClick={() => setAddMode('bank')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                addMode === 'bank' ? 'bg-white text-[#1A73E8]' : 'text-[#5F6368]'
              }`}
            >
              Chọn từ ngân hàng
            </button>
            <button
              type="button"
              onClick={() => setAddMode('new')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                addMode === 'new' ? 'bg-white text-[#1A73E8]' : 'text-[#5F6368]'
              }`}
            >
              Tạo câu mới
            </button>
          </div>

          {addMode === 'bank' ? (
            <div className="space-y-3">
              <Input
                placeholder="Tìm nội dung hoặc mã..."
                value={bankKeyword}
                onChange={(e) => setBankKeyword(e.target.value)}
              />
              <div className="max-h-[340px] overflow-y-auto rounded-[6px] border border-[#DADCE0] divide-y divide-[#DADCE0]">
                {bankQuery.isLoading ? (
                  <div className="p-3">
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : !bankQuery.data || bankQuery.data.items.length === 0 ? (
                  <EmptyState title="Không có câu hỏi khả dụng" />
                ) : (
                  bankQuery.data.items.map((q) => {
                    const checked = selectedBankIds.includes(q.id);
                    return (
                      <label
                        key={q.id}
                        className="flex items-start gap-2.5 px-3 py-2.5 hover:bg-[#F8F9FA] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedBankIds([...selectedBankIds, q.id]);
                            } else {
                              setSelectedBankIds(
                                selectedBankIds.filter((i) => i !== q.id),
                              );
                            }
                          }}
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
                  onClick={resetAddModal}
                >
                  Hủy
                </Button>
                <Button
                  variant="primary"
                  loading={addingChildren}
                  onClick={handleAddFromBank}
                >
                  Thêm ({selectedBankIds.length})
                </Button>
              </div>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-y-auto pr-1">
              <QuestionForm
                defaultSubject={subject}
                defaultGrade={grade}
                defaultTopicId={topicId}
                submitLabel="Tạo & gắn vào nhóm"
                loading={addingChildren}
                onCancel={resetAddModal}
                onSubmit={handleAddInlineNew}
              />
            </div>
          )}
        </div>
      </Modal>

      <Drawer
        open={Boolean(editingQuestion)}
        onClose={() => !savingChildQuestion && setEditingQuestion(null)}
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
            loading={savingChildQuestion}
            onCancel={() => setEditingQuestion(null)}
            onSubmit={handleUpdateChildQuestion}
          />
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(removingQuestionId)}
        onClose={() => setRemovingQuestionId(null)}
        onConfirm={handleRemoveConfirm}
        title="Gỡ câu hỏi"
        message="Gỡ câu hỏi này khỏi nhóm? Câu hỏi vẫn tồn tại trong Ngân hàng câu hỏi."
        confirmLabel="Gỡ"
        loading={removingBusy}
      />
    </div>
  );
}
