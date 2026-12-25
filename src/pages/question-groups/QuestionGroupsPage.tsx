import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, Trash2 } from 'lucide-react';
import { questionGroupsApi } from '@/api/questionGroups.api';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { TopicTreeSelect } from '@/components/content/TopicTreeSelect';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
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
import { formatStatusLabel, formatVisibilityLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentBlock, ContentVisibility } from '@/types/content';
import type {
  QuestionGroupStatus,
  QuestionGroupSummaryResponse,
} from '@/types/questionGroup';
import type { EducationLevel } from '@/types/topic';

export function QuestionGroupsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canModify = (ownerId: string) =>
    user?.role === 'ADMIN' || (user?.role === 'TEACHER' && ownerId === user.id);

  const [keyword, setKeyword] = useState('');
  const [numericIdText, setNumericIdText] = useState('');
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>('');
  const [topicId, setTopicId] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuestionGroupStatus | ''>('');
  const [page, setPage] = useState(0);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [groupTopicId, setGroupTopicId] = useState('');
  const [status, setStatus] = useState<QuestionGroupStatus>('ACTIVE');
  const [visibility, setVisibility] = useState<ContentVisibility>('PUBLIC');
  const [introduction, setIntroduction] = useState<ContentBlock[]>([
    { type: 'text', text: '' },
  ]);
  const [creating, setCreating] = useState(false);

  // Delete confirmation
  const [deletingGroup, setDeletingGroup] =
    useState<QuestionGroupSummaryResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const parsedNumericId =
    numericIdText.trim() && !Number.isNaN(Number(numericIdText.trim()))
      ? Number(numericIdText.trim())
      : undefined;

  const groupsQuery = useQuery({
    queryKey: [
      'question-groups',
      keyword,
      parsedNumericId ?? '',
      educationLevel,
      topicId,
      statusFilter,
      page,
    ],
    queryFn: () =>
      questionGroupsApi.searchGroups({
        keyword: keyword.trim() || undefined,
        numericId: parsedNumericId,
        educationLevel,
        topicId: topicId || undefined,
        status: statusFilter,
        page,
        size: 15,
        sortBy: 'numericId',
        sortDir: 'DESC',
      }),
  });

  const openCreateModal = () => {
    setLabel('');
    setTitle('');
    setSubject('');
    setGrade('');
    setGroupTopicId('');
    setStatus('ACTIVE');
    setVisibility('PUBLIC');
    setIntroduction([{ type: 'text', text: '' }]);
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIntro = sanitizeContentBlocks(introduction);
    if (cleanIntro.length === 0) {
      toast.warning('Vui lòng nhập ngữ liệu nhóm');
      return;
    }
    setCreating(true);
    try {
      const created = await questionGroupsApi.createGroup({
        label: label.trim() || null,
        title: title.trim() || null,
        introduction: cleanIntro,
        subject: subject.trim() || null,
        grade: grade.trim() || null,
        topicId: groupTopicId || null,
        status,
        visibility,
      });
      setCreateOpen(false);
      toast.success(`Đã tạo nhóm #${created.numericId}`);
      await queryClient.invalidateQueries({ queryKey: ['question-groups'] });
      navigate(`/question-groups/${created.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingGroup) return;
    setDeletingBusy(true);
    try {
      await questionGroupsApi.deleteGroup(deletingGroup.id);
      setDeletingGroup(null);
      if (page > 0 && groupsQuery.data && groupsQuery.data.items.length === 1) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa nhóm câu hỏi');
      await queryClient.invalidateQueries({ queryKey: ['question-groups'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Nhóm câu hỏi</h1>
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          onClick={openCreateModal}
        >
          Tạo nhóm
        </Button>
      </div>

      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            placeholder="Tìm ngữ liệu, tiêu đề..."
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
          <TopicTreeSelect
            value={topicId}
            educationLevel={educationLevel}
            onChange={(val) => {
              setTopicId(val);
              setPage(0);
            }}
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as QuestionGroupStatus | '');
              setPage(0);
            }}
          >
            <option value="">Trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="DRAFT">Nháp</option>
            <option value="ARCHIVED">Lưu trữ</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {groupsQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : groupsQuery.isError ? (
          <QueryErrorState
            error={groupsQuery.error}
            onRetry={() => void groupsQuery.refetch()}
          />
        ) : !groupsQuery.data || groupsQuery.data.items.length === 0 ? (
          <>
            <EmptyState
              title="Chưa có nhóm câu hỏi"
              action={
                <Button variant="soft" onClick={openCreateModal}>
                  Tạo nhóm đầu tiên
                </Button>
              }
            />
            {groupsQuery.data && page > 0 && groupsQuery.data.totalElements > 0 && (
              <Pagination
                page={groupsQuery.data.page}
                totalPages={groupsQuery.data.totalPages}
                totalElements={groupsQuery.data.totalElements}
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
                  <TableHeaderCell>Nhóm / Ngữ liệu</TableHeaderCell>
                  <TableHeaderCell>Số câu con</TableHeaderCell>
                  <TableHeaderCell>Topic</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {groupsQuery.data.items.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => navigate(`/question-groups/${g.id}`)}
                        className="rounded-[4px] bg-[#F1F3F4] px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#202124] hover:bg-[#E8F0FE] hover:text-[#1A73E8] cursor-pointer"
                      >
                        #{g.numericId}
                      </button>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <div
                        className="truncate font-medium text-[#202124] cursor-pointer hover:text-[#1A73E8]"
                        onClick={() => navigate(`/question-groups/${g.id}`)}
                      >
                        {g.title || g.label || g.plainTextPreview}
                      </div>
                      <div className="truncate text-[12px] text-[#5F6368]">
                        {g.plainTextPreview}
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <Badge tone="blue">{g.questionCount} câu</Badge>
                    </TableCell>
                    <TableCell className="max-w-[160px] truncate text-[12px] text-[#5F6368]">
                      {g.topic?.fullPath || g.subject || '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Badge
                          tone={
                            g.status === 'ACTIVE'
                              ? 'success'
                              : g.status === 'DRAFT'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {formatStatusLabel(g.status)}
                        </Badge>
                        <Badge tone="neutral">
                          {formatVisibilityLabel(g.visibility)}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => navigate(`/question-groups/${g.id}`)}
                        >
                          Chi tiết
                        </Button>
                        {canModify(g.ownerId) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Xóa"
                            aria-label="Xóa"
                            className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                            icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => setDeletingGroup(g)}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={groupsQuery.data.page}
              totalPages={groupsQuery.data.totalPages}
              totalElements={groupsQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo nhóm câu hỏi"
        className="max-w-[720px]"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nhãn"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Đoạn văn 1"
            />
            <Input
              label="Tiêu đề"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <Input
              label="Khối / Lớp"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Trạng thái"
              value={status}
              onChange={(e) => setStatus(e.target.value as QuestionGroupStatus)}
            >
              <option value="ACTIVE">Hoạt động</option>
              <option value="DRAFT">Bản nháp</option>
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
            label="Ngữ liệu chung"
            value={introduction}
            onChange={setIntroduction}
            visibility={visibility}
          />

          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Tạo nhóm
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingGroup)}
        onClose={() => setDeletingGroup(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa nhóm câu hỏi"
        message={`Xóa nhóm #${deletingGroup?.numericId}? Các câu hỏi con trong ngân hàng vẫn được giữ nguyên.`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
