import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  List,
  Network,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { topicsApi } from '@/api/topics.api';
import { TopicTreeSelect } from '@/components/content/TopicTreeSelect';
import { ActionBar } from '@/components/ui/ActionBar';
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
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import { Textarea } from '@/components/ui/Textarea';
import { formatEducationLevel, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type {
  EducationLevel,
  TopicResponse,
  TopicStatus,
  TopicTreeNodeResponse,
} from '@/types/topic';

interface TopicFormState {
  id?: string;
  code: string;
  educationLevel: EducationLevel;
  subject: string;
  name: string;
  parentId: string;
  description: string;
  sortOrder: string;
  status: TopicStatus;
}

const DEFAULT_FORM: TopicFormState = {
  code: '',
  educationLevel: 'THPT',
  subject: '',
  name: '',
  parentId: '',
  description: '',
  sortOrder: '0',
  status: 'ACTIVE',
};

export function TopicsPage() {
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'tree' | 'list'>('tree');
  const [keyword, setKeyword] = useState('');
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>('');
  const [subject, setSubject] = useState('');
  const [statusFilter, setStatusFilter] = useState<TopicStatus | ''>('');
  const [page, setPage] = useState(0);

  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<TopicFormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  const [deletingTopic, setDeletingTopic] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const treeQuery = useQuery({
    queryKey: ['topics', 'tree-page', educationLevel, subject, statusFilter],
    queryFn: () =>
      topicsApi.getTopicTree({
        educationLevel,
        subject: subject.trim() || undefined,
        includeArchived: statusFilter === '' || statusFilter === 'ARCHIVED',
      }),
    enabled: viewMode === 'tree',
  });

  const listQuery = useQuery({
    queryKey: [
      'topics',
      'list-page',
      keyword,
      educationLevel,
      subject,
      statusFilter,
      page,
    ],
    queryFn: () =>
      topicsApi.searchTopics({
        keyword: keyword.trim() || undefined,
        educationLevel,
        subject: subject.trim() || undefined,
        status: statusFilter,
        page,
        size: 15,
        sortBy: 'fullPath',
        sortDir: 'ASC',
      }),
    enabled: viewMode === 'list',
  });

  const invalidateTopics = async () => {
    await queryClient.invalidateQueries({ queryKey: ['topics'] });
    await queryClient.invalidateQueries({ queryKey: ['overview', 'topics-total'] });
  };

  const openCreateModal = (parent?: {
    id: string;
    educationLevel: EducationLevel;
    subject: string;
  }) => {
    setForm({
      ...DEFAULT_FORM,
      parentId: parent?.id ?? '',
      educationLevel: parent?.educationLevel ?? 'THPT',
      subject: parent?.subject ?? '',
    });
    setModalOpen(true);
  };

  const openEditModal = async (topicId: string) => {
    try {
      const detail: TopicResponse = await topicsApi.getTopic(topicId);
      setForm({
        id: detail.id,
        code: detail.code,
        educationLevel: detail.educationLevel,
        subject: detail.subject,
        name: detail.name,
        parentId: detail.parentId ?? '',
        description: detail.description ?? '',
        sortOrder: String(detail.sortOrder ?? 0),
        status: detail.status,
      });
      setModalOpen(true);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.name.trim()) {
      toast.warning('Vui lòng nhập môn học và tên topic');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: form.code.trim() || undefined,
        educationLevel: form.educationLevel,
        subject: form.subject.trim(),
        name: form.name.trim(),
        parentId: form.parentId || null,
        description: form.description.trim() || undefined,
        sortOrder: Number(form.sortOrder) || 0,
        status: form.status,
      };
      if (form.id) {
        await topicsApi.updateTopic(form.id, payload);
        toast.success('Đã cập nhật topic');
      } else {
        await topicsApi.createTopic(payload);
        toast.success('Đã tạo topic');
      }
      setModalOpen(false);
      await invalidateTopics();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTopic) return;
    setDeletingBusy(true);
    try {
      await topicsApi.deleteTopic(deletingTopic.id);
      setDeletingTopic(null);
      if (
        viewMode === 'list' &&
        page > 0 &&
        listQuery.data &&
        listQuery.data.items.length === 1
      ) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa topic');
      await invalidateTopics();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  const toggleNode = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filterTreeNodes = (nodes: TopicTreeNodeResponse[]): TopicTreeNodeResponse[] => {
    const q = keyword.trim().toLowerCase();
    const onlyArchived = statusFilter === 'ARCHIVED';
    const result: TopicTreeNodeResponse[] = [];
    for (const node of nodes) {
      const filteredChildren = node.children ? filterTreeNodes(node.children) : [];
      const matchesKw =
        !q ||
        node.fullPath.toLowerCase().includes(q) ||
        node.name.toLowerCase().includes(q) ||
        node.code.toLowerCase().includes(q);
      const matchesStatus = !onlyArchived || node.status === 'ARCHIVED';
      if ((matchesKw && matchesStatus) || filteredChildren.length > 0) {
        result.push({ ...node, children: filteredChildren });
      }
    }
    return result;
  };

  const filteredTree = treeQuery.data ? filterTreeNodes(treeQuery.data) : [];
  const hasKeywordFilter = keyword.trim().length > 0;

  const renderTreeNodes = (nodes: TopicTreeNodeResponse[], level = 0) => {
    return nodes.map((node) => {
      const hasChildren = node.children && node.children.length > 0;
      const isCollapsed = hasKeywordFilter ? false : Boolean(collapsedIds[node.id]);

      return (
        <div key={node.id}>
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADCE0] px-4 py-2.5 hover:bg-[#F8F9FA]"
            style={{ paddingLeft: `${16 + level * 24}px` }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleNode(node.id)}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#E8F0FE] hover:text-[#1A73E8] cursor-pointer"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              ) : (
                <span className="inline-block w-6 shrink-0" />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-medium text-[#202124]">
                    {node.name}
                  </span>
                  <span className="font-mono text-[11px] text-[#5F6368]">
                    {node.code}
                  </span>
                  <Badge tone="blue">{node.educationLevelLabel}</Badge>
                  <Badge tone="neutral">{node.subject}</Badge>
                  <Badge tone="neutral">{node.questionCount} câu</Badge>
                  {node.status === 'ARCHIVED' && (
                    <Badge tone="warning">Lưu trữ</Badge>
                  )}
                </div>
                <div className="text-[12px] text-[#5F6368] truncate">
                  {node.fullPath}
                </div>
              </div>
            </div>

            <ActionBar
              actions={[
                {
                  id: 'add-child',
                  label: 'Thêm nhánh con',
                  icon: <Plus className="h-4 w-4" strokeWidth={1.75} />,
                  onClick: () =>
                    openCreateModal({
                      id: node.id,
                      educationLevel: node.educationLevel,
                      subject: node.subject,
                    }),
                  hidden: node.depth >= 5,
                },
                {
                  id: 'edit',
                  label: 'Chỉnh sửa',
                  icon: <Pencil className="h-4 w-4" strokeWidth={1.75} />,
                  onClick: () => void openEditModal(node.id),
                },
                {
                  id: 'delete',
                  label: 'Xóa chuyên đề',
                  icon: <Trash2 className="h-4 w-4" strokeWidth={1.75} />,
                  onClick: () =>
                    setDeletingTopic({ id: node.id, name: node.name }),
                  tone: 'danger',
                },
              ]}
            />
          </div>

          {hasChildren && !isCollapsed && renderTreeNodes(node.children, level + 1)}
        </div>
      );
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Chuyên đề</h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[13px] font-medium cursor-pointer ${
                viewMode === 'tree'
                  ? 'bg-white text-[#1A73E8] shadow-xs'
                  : 'text-[#5F6368]'
              }`}
            >
              <Network className="h-3.5 w-3.5" strokeWidth={1.75} />
              Cây phân tầng
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[13px] font-medium cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#1A73E8] shadow-xs'
                  : 'text-[#5F6368]'
              }`}
            >
              <List className="h-3.5 w-3.5" strokeWidth={1.75} />
              Danh sách
            </button>
          </div>

          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => openCreateModal()}
          >
            Tạo topic
          </Button>
        </div>
      </div>

      <SearchFilterBar
        value={keyword}
        onChange={(val) => {
          setKeyword(val);
          setPage(0);
        }}
        placeholder="Tìm theo tên, đường dẫn hoặc mã chuyên đề..."
        filterCount={[educationLevel, subject.trim(), statusFilter].filter(Boolean).length}
        onResetFilters={() => {
          setEducationLevel('');
          setSubject('');
          setStatusFilter('');
          setPage(0);
        }}
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              value={educationLevel}
              onChange={(e) => {
                setEducationLevel(e.target.value as EducationLevel | '');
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
            <Input
              placeholder="Lọc môn học"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setPage(0);
              }}
            />
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as TopicStatus | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
          </div>
        }
      />

      <Card className="overflow-hidden">
        {viewMode === 'tree' ? (
          treeQuery.isLoading ? (
            <div className="p-4 space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : treeQuery.isError ? (
            <QueryErrorState
              error={treeQuery.error}
              onRetry={() => void treeQuery.refetch()}
            />
          ) : filteredTree.length === 0 ? (
            <EmptyState
              title="Chưa có topic phù hợp"
              action={
                <Button variant="soft" onClick={() => openCreateModal()}>
                  Tạo topic đầu tiên
                </Button>
              }
            />
          ) : (
            <div>{renderTreeNodes(filteredTree)}</div>
          )
        ) : listQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : listQuery.isError ? (
          <QueryErrorState
            error={listQuery.error}
            onRetry={() => void listQuery.refetch()}
          />
        ) : !listQuery.data || listQuery.data.items.length === 0 ? (
          <>
            <EmptyState title="Không có topic phù hợp" />
            {listQuery.data && page > 0 && listQuery.data.totalElements > 0 && (
              <Pagination
                page={listQuery.data.page}
                totalPages={listQuery.data.totalPages}
                totalElements={listQuery.data.totalElements}
                onPageChange={setPage}
              />
            )}
          </>
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Mã chuyên đề</TableHeaderCell>
                  <TableHeaderCell>Đường dẫn đầy đủ</TableHeaderCell>
                  <TableHeaderCell>Cấp học</TableHeaderCell>
                  <TableHeaderCell>Môn</TableHeaderCell>
                  <TableHeaderCell>Số câu</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {listQuery.data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-[12px] text-[#5F6368]">
                      {item.code}
                    </TableCell>
                    <TableCell className="font-medium">{item.fullPath}</TableCell>
                    <TableCell>
                      <Badge tone="blue">
                        {formatEducationLevel(item.educationLevel)}
                      </Badge>
                    </TableCell>
                    <TableCell>{item.subject}</TableCell>
                    <TableCell className="tabular-nums">
                      {item.questionCount}
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={item.status === 'ACTIVE' ? 'success' : 'warning'}
                      >
                        {formatStatusLabel(item.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <ActionBar
                        actions={[
                          {
                            id: 'edit',
                            label: 'Chỉnh sửa',
                            icon: <Pencil className="h-4 w-4" strokeWidth={1.75} />,
                            onClick: () => void openEditModal(item.id),
                          },
                          {
                            id: 'delete',
                            label: 'Xóa chuyên đề',
                            icon: <Trash2 className="h-4 w-4" strokeWidth={1.75} />,
                            onClick: () =>
                              setDeletingTopic({ id: item.id, name: item.name }),
                            tone: 'danger',
                          },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={listQuery.data.page}
              totalPages={listQuery.data.totalPages}
              totalElements={listQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Cập nhật topic' : 'Tạo topic mới'}
        className="max-w-[540px]"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Cấp học"
              value={form.educationLevel}
              onChange={(e) =>
                setForm({
                  ...form,
                  educationLevel: e.target.value as EducationLevel,
                  parentId: '',
                })
              }
            >
              <option value="TIEU_HOC">Tiểu học</option>
              <option value="THCS">THCS</option>
              <option value="THPT">THPT</option>
              <option value="DAI_HOC">Đại học</option>
              <option value="CHUNG_CHI">Chứng chỉ</option>
              <option value="OTHER">Khác</option>
            </Select>

            <Input
              label="Môn học"
              required
              value={form.subject}
              onChange={(e) =>
                setForm({ ...form, subject: e.target.value, parentId: '' })
              }
              placeholder="Toán"
            />
          </div>

          <Input
            label="Tên chuyên đề / Dạng bài"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Hàm số"
          />

          <TopicTreeSelect
            label="Chuyên đề cha"
            value={form.parentId}
            onChange={(val) => setForm({ ...form, parentId: val })}
            educationLevel={form.educationLevel}
            subject={form.subject.trim() || undefined}
            excludeIds={form.id ? [form.id] : undefined}
            placeholder="Không có (Chuyên đề gốc)"
            includeArchived={Boolean(form.id)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Mã chuyên đề"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="Tự sinh"
            />
            <Input
              label="Thứ tự"
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
            <Select
              label="Trạng thái"
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as TopicStatus })
              }
            >
              <option value="ACTIVE">Hoạt động</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
          </div>

          <Textarea
            label="Mô tả"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="flex items-center justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Lưu
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTopic)}
        onClose={() => setDeletingTopic(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa chuyên đề"
        message={`Xóa chuyên đề "${deletingTopic?.name}"? Không thể xóa nếu chuyên đề còn mục con hoặc câu hỏi đang sử dụng.`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
