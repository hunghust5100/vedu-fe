import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Eye, MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import { questionsApi } from '@/api/questions.api';
import { QuestionCommentsPanel } from '@/components/comments/QuestionCommentsPanel';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { TopicTreeSelect } from '@/components/content/TopicTreeSelect';
import { QuestionForm } from '@/components/questions/QuestionForm';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import {
  formatDifficultyLabel,
  formatQuestionType,
  formatStatusLabel,
  formatVisibilityLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentVisibility } from '@/types/content';
import type {
  CreateQuestionRequest,
  QuestionResponse,
  QuestionStatus,
  QuestionSummaryResponse,
  QuestionType,
} from '@/types/question';
import type { EducationLevel } from '@/types/topic';

export function QuestionsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canModify = (ownerId: string) =>
    user?.role === 'ADMIN' || (user?.role === 'TEACHER' && ownerId === user.id);
  const detailReqIdRef = useRef(0);

  const [keyword, setKeyword] = useState('');
  const [numericIdText, setNumericIdText] = useState('');
  const [typeFilter, setTypeFilter] = useState<QuestionType | ''>('');
  const [difficultyLevel, setDifficultyLevel] = useState('');
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>('');
  const [topicId, setTopicId] = useState('');
  const [includeSubTopics, setIncludeSubTopics] = useState(true);
  const [statusFilter, setStatusFilter] = useState<QuestionStatus | ''>('');
  const [visibilityFilter, setVisibilityFilter] = useState<
    ContentVisibility | ''
  >('');
  const [sortBy, setSortBy] = useState('numericId');
  const [page, setPage] = useState(0);

  // View Drawer
  const [viewingQuestion, setViewingQuestion] =
    useState<QuestionResponse | null>(null);
  const [viewTab, setViewTab] = useState<'detail' | 'comments'>('detail');
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Form Drawer (create/edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] =
    useState<QuestionResponse | null>(null);
  const [savingForm, setSavingForm] = useState(false);

  // Delete confirmation
  const [deletingQuestion, setDeletingQuestion] =
    useState<QuestionSummaryResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const parsedNumericId =
    numericIdText.trim() && !Number.isNaN(Number(numericIdText.trim()))
      ? Number(numericIdText.trim())
      : undefined;

  const questionsQuery = useQuery({
    queryKey: [
      'questions',
      keyword,
      parsedNumericId ?? '',
      typeFilter,
      difficultyLevel,
      educationLevel,
      topicId,
      includeSubTopics,
      statusFilter,
      visibilityFilter,
      sortBy,
      page,
    ],
    queryFn: () =>
      questionsApi.searchQuestions({
        keyword: keyword.trim() || undefined,
        numericId: parsedNumericId,
        type: typeFilter,
        difficultyLevel: difficultyLevel ? Number(difficultyLevel) : undefined,
        educationLevel,
        topicId: topicId || undefined,
        includeSubTopics,
        status: statusFilter,
        visibility: visibilityFilter,
        sortBy,
        sortDir: sortBy === 'difficultyLevel' ? 'ASC' : 'DESC',
        page,
        size: 15,
      }),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['questions'] });
    await queryClient.invalidateQueries({
      queryKey: ['overview', 'questions-total'],
    });
  };

  const openDetail = async (id: string, tab: 'detail' | 'comments' = 'detail') => {
    const reqId = ++detailReqIdRef.current;
    setLoadingDetail(true);
    setViewTab(tab);
    try {
      const detail = await questionsApi.getQuestion(id, true);
      if (reqId !== detailReqIdRef.current) return;
      setViewingQuestion(detail);
    } catch (err) {
      if (reqId !== detailReqIdRef.current) return;
      toast.error(toAppApiError(err).message);
    } finally {
      if (reqId === detailReqIdRef.current) {
        setLoadingDetail(false);
      }
    }
  };

  const closeDetailDrawer = () => {
    detailReqIdRef.current += 1;
    setLoadingDetail(false);
    setViewingQuestion(null);
  };

  const openCreate = () => {
    setEditingQuestion(null);
    setFormOpen(true);
  };

  const openEdit = async (id: string) => {
    try {
      const detail = await questionsApi.getQuestion(id, true);
      setEditingQuestion(detail);
      setFormOpen(true);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleSaveQuestion = async (payload: CreateQuestionRequest) => {
    setSavingForm(true);
    try {
      if (editingQuestion) {
        const updated = await questionsApi.updateQuestion(
          editingQuestion.id,
          payload,
        );
        if (viewingQuestion?.id === updated.id) {
          setViewingQuestion(updated);
        }
        toast.success(`Đã cập nhật #${updated.numericId}`);
      } else {
        const created = await questionsApi.createQuestion(payload);
        toast.success(`Đã tạo câu hỏi #${created.numericId}`);
      }
      setFormOpen(false);
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingForm(false);
    }
  };

  const handleClone = async (id: string) => {
    try {
      const cloned = await questionsApi.cloneQuestion(id);
      toast.success(`Đã nhân bản thành #${cloned.numericId}`);
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingQuestion) return;
    setDeletingBusy(true);
    try {
      await questionsApi.deleteQuestion(deletingQuestion.id);
      if (viewingQuestion?.id === deletingQuestion.id) {
        setViewingQuestion(null);
      }
      setDeletingQuestion(null);
      if (page > 0 && questionsQuery.data && questionsQuery.data.items.length === 1) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa câu hỏi');
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">
          Ngân hàng câu hỏi
        </h1>
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          onClick={openCreate}
        >
          Tạo câu hỏi
        </Button>
      </div>

      <Card className="p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            placeholder="Tìm nội dung..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
          />
          <Input
            placeholder="Mã #ID"
            type="number"
            min="1"
            value={numericIdText}
            onChange={(e) => {
              setNumericIdText(e.target.value);
              setPage(0);
            }}
          />
          <Select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as QuestionType | '');
              setPage(0);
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
            value={difficultyLevel}
            onChange={(e) => {
              setDifficultyLevel(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Tất cả mức độ</option>
            <option value="1">Mức 1 · Nhận biết</option>
            <option value="2">Mức 2 · Thông hiểu</option>
            <option value="3">Mức 3 · Vận dụng</option>
            <option value="4">Mức 4 · Vận dụng cao</option>
          </Select>
          <Select
            value={educationLevel}
            onChange={(e) => {
              setEducationLevel(e.target.value as EducationLevel | '');
              setTopicId('');
              setPage(0);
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
          <div className="lg:col-span-2">
            <TopicTreeSelect
              value={topicId}
              educationLevel={educationLevel}
              onChange={(val) => {
                setTopicId(val);
                setPage(0);
              }}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-[13px] text-[#202124] px-1">
            <input
              type="checkbox"
              checked={includeSubTopics}
              onChange={(e) => {
                setIncludeSubTopics(e.target.checked);
                setPage(0);
              }}
            />
            Gồm topic con
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as QuestionStatus | '');
                setPage(0);
              }}
            >
              <option value="">Trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="DRAFT">Nháp</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
            <Select
              value={visibilityFilter}
              onChange={(e) => {
                setVisibilityFilter(e.target.value as ContentVisibility | '');
                setPage(0);
              }}
            >
              <option value="">Hiển thị</option>
              <option value="PUBLIC">Công khai</option>
              <option value="PRIVATE">Riêng tư</option>
            </Select>
          </div>
          <Select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(0);
            }}
          >
            <option value="numericId">Mới nhất (#ID)</option>
            <option value="difficultyLevel">Mức độ 1 → 4</option>
            <option value="updatedAt">Cập nhật gần nhất</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {questionsQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : questionsQuery.isError ? (
          <QueryErrorState
            error={questionsQuery.error}
            onRetry={() => void questionsQuery.refetch()}
          />
        ) : !questionsQuery.data || questionsQuery.data.items.length === 0 ? (
          <>
            <EmptyState
              title="Chưa có câu hỏi"
              action={
                <Button variant="soft" onClick={openCreate}>
                  Tạo câu hỏi
                </Button>
              }
            />
            {questionsQuery.data && page > 0 && questionsQuery.data.totalElements > 0 && (
              <Pagination
                page={questionsQuery.data.page}
                totalPages={questionsQuery.data.totalPages}
                totalElements={questionsQuery.data.totalElements}
                onPageChange={setPage}
              />
            )}
          </>
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Mã</TableHeaderCell>
                  <TableHeaderCell>Nội dung</TableHeaderCell>
                  <TableHeaderCell>Loại</TableHeaderCell>
                  <TableHeaderCell>Mức độ</TableHeaderCell>
                  <TableHeaderCell>Chuyên đề</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {questionsQuery.data.items.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => openDetail(q.id, 'detail')}
                        className="rounded-[4px] bg-[#F1F3F4] px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#202124] hover:bg-[#E8F0FE] hover:text-[#1A73E8] cursor-pointer"
                      >
                        #{q.numericId}
                      </button>
                    </TableCell>
                    <TableCell className="max-w-[230px]">
                      <div
                        className="truncate text-[13px] font-medium text-[#202124] cursor-pointer hover:text-[#1A73E8]"
                        onClick={() => openDetail(q.id, 'detail')}
                      >
                        {q.plainTextPreview || '—'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5F6368]">
                        {q.subject || '—'}
                        {q.grade ? ` · Khối ${q.grade}` : ''}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge tone="blue">{formatQuestionType(q.type)}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {q.difficultyLevel ? (
                        <Badge
                          tone="neutral"
                          title={formatDifficultyLabel(q.difficulty, q.difficultyLevel)}
                        >
                          Mức {q.difficultyLevel}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="max-w-[150px] truncate text-[12px] text-[#5F6368]">
                      {q.topic?.fullPath || '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Badge
                          tone={
                            q.status === 'ACTIVE'
                              ? 'success'
                              : q.status === 'DRAFT'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {formatStatusLabel(q.status)}
                        </Badge>
                        <Badge tone="neutral">
                          {formatVisibilityLabel(q.visibility)}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => openDetail(q.id, 'detail')}
                        >
                          Xem
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Hỏi đáp"
                          aria-label="Hỏi đáp"
                          className="px-2"
                          icon={<MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => openDetail(q.id, 'comments')}
                        />
                        {canModify(q.ownerId) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Sửa"
                            aria-label="Sửa"
                            className="px-2"
                            icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => openEdit(q.id)}
                          />
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Nhân bản"
                          aria-label="Nhân bản"
                          className="px-2"
                          icon={<Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => handleClone(q.id)}
                        />
                        {canModify(q.ownerId) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Xóa"
                            aria-label="Xóa"
                            className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                            icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => setDeletingQuestion(q)}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={questionsQuery.data.page}
              totalPages={questionsQuery.data.totalPages}
              totalElements={questionsQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Drawer
        open={Boolean(viewingQuestion) || loadingDetail}
        onClose={closeDetailDrawer}
        title={
          viewingQuestion
            ? `Câu hỏi #${viewingQuestion.numericId}`
            : 'Chi tiết câu hỏi'
        }
        size="lg"
        headerExtra={
          viewingQuestion && (
            <div className="inline-flex rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-0.5">
              <button
                type="button"
                onClick={() => setViewTab('detail')}
                className={`rounded-[4px] px-2.5 py-0.5 text-[12px] font-medium cursor-pointer ${
                  viewTab === 'detail'
                    ? 'bg-white text-[#1A73E8]'
                    : 'text-[#5F6368]'
                }`}
              >
                Nội dung
              </button>
              <button
                type="button"
                onClick={() => setViewTab('comments')}
                className={`rounded-[4px] px-2.5 py-0.5 text-[12px] font-medium cursor-pointer ${
                  viewTab === 'comments'
                    ? 'bg-white text-[#1A73E8]'
                    : 'text-[#5F6368]'
                }`}
              >
                Hỏi đáp
              </button>
            </div>
          )
        }
      >
        {loadingDetail ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          viewingQuestion &&
          (viewTab === 'detail' ? (
            <div className="space-y-4">
              <QuestionRenderer question={viewingQuestion} showAnswerDefault />
              {canModify(viewingQuestion.ownerId) && (
                <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-4">
                  <Button
                    variant="secondary"
                    onClick={() => openEdit(viewingQuestion.id)}
                  >
                    Chỉnh sửa
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <QuestionCommentsPanel
              questionId={viewingQuestion.id}
              questionOwnerId={viewingQuestion.ownerId}
            />
          ))
        )}
      </Drawer>

      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingQuestion
            ? `Sửa câu hỏi #${editingQuestion.numericId}`
            : 'Tạo câu hỏi mới'
        }
        size="xl"
      >
        {formOpen && (
          <QuestionForm
            key={editingQuestion?.id ?? 'new'}
            initial={editingQuestion}
            submitLabel={editingQuestion ? 'Cập nhật' : 'Tạo câu hỏi'}
            loading={savingForm}
            onCancel={() => setFormOpen(false)}
            onSubmit={handleSaveQuestion}
          />
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deletingQuestion)}
        onClose={() => setDeletingQuestion(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa câu hỏi"
        message={`Xóa câu hỏi #${deletingQuestion?.numericId}? Hệ thống chặn xóa nếu câu hỏi đang thuộc đề thi đã xuất bản.`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
