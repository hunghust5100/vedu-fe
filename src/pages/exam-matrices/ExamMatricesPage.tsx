import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Grid3x3,
  Layers,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { examMatricesApi } from '@/api/examMatrices.api';
import { MatrixPreviewGenerateModal } from '@/components/matrix/MatrixPreviewGenerateModal';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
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
  formatDateTime,
  formatStatusLabel,
  formatVisibilityLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentVisibility } from '@/types/content';
import type {
  ExamMatrixStatus,
  ExamMatrixSummaryResponse,
  MatrixVisibilityScope,
} from '@/types/examMatrix';

function matrixTone(status: ExamMatrixStatus): BadgeTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'ARCHIVED':
      return 'neutral';
    case 'DELETED':
      return 'danger';
  }
}

export function ExamMatricesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [keyword, setKeyword] = useState('');
  const [numericIdText, setNumericIdText] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExamMatrixStatus | ''>('');
  const [visibilityFilter, setVisibilityFilter] = useState<ContentVisibility | ''>('');
  const [bankScope, setBankScope] =
    useState<MatrixVisibilityScope>('ALL_ACCESSIBLE');
  const [page, setPage] = useState(0);

  const [generatingMatrix, setGeneratingMatrix] =
    useState<ExamMatrixSummaryResponse | null>(null);
  const [deletingMatrix, setDeletingMatrix] =
    useState<ExamMatrixSummaryResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const parsedNumericId =
    numericIdText.trim() && !Number.isNaN(Number(numericIdText.trim()))
      ? Number(numericIdText.trim())
      : undefined;

  const bankSummaryQuery = useQuery({
    queryKey: ['exam-matrices', 'bank-summary', subject, grade, bankScope],
    queryFn: () =>
      examMatricesApi.getBankSummary({
        subject: subject.trim() || undefined,
        grade: grade.trim() || undefined,
        visibilityScope: bankScope,
      }),
  });

  const matricesQuery = useQuery({
    queryKey: [
      'exam-matrices',
      keyword,
      parsedNumericId ?? '',
      subject,
      grade,
      statusFilter,
      visibilityFilter,
      page,
    ],
    queryFn: () =>
      examMatricesApi.searchMatrices({
        keyword: keyword.trim() || undefined,
        numericId: parsedNumericId,
        subject: subject.trim() || undefined,
        grade: grade.trim() || undefined,
        status: statusFilter,
        visibility: visibilityFilter,
        page,
        size: 15,
        sortBy: 'numericId',
        sortDir: 'DESC',
      }),
  });

  const handleCopyNumber = async (numericId: number) => {
    try {
      await navigator.clipboard.writeText(`#${numericId}`);
    } catch {
      // ignore headless fallback
    }
    toast.info(`Đã sao chép #${numericId}`);
  };

  const handleClone = async (matrixId: string) => {
    try {
      const cloned = await examMatricesApi.cloneMatrix(matrixId);
      toast.success(`Đã nhân bản thành mẫu #${cloned.numericId}`);
      await queryClient.invalidateQueries({ queryKey: ['exam-matrices'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingMatrix) return;
    setDeletingBusy(true);
    try {
      await examMatricesApi.deleteMatrix(deletingMatrix.id);
      setDeletingMatrix(null);
      if (page > 0 && matricesQuery.data && matricesQuery.data.items.length === 1) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa mẫu ma trận');
      await queryClient.invalidateQueries({ queryKey: ['exam-matrices'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  const bank = bankSummaryQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Ma trận đề thi</h1>
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => navigate('/exam-matrices/new')}
        >
          Tạo ma trận mới
        </Button>
      </div>

      {/* Bank summary KPI cards */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] font-medium uppercase tracking-wider text-[#5F6368]">
            Thống kê kho khả dụng để sinh đề
          </p>
          <Select
            containerClassName="w-52"
            value={bankScope}
            onChange={(e) => setBankScope(e.target.value as MatrixVisibilityScope)}
            className="h-8 text-[12px]"
          >
            <option value="ALL_ACCESSIBLE">Tất cả câu truy cập được</option>
            <option value="OWN_ONLY">Chỉ câu hỏi của tôi</option>
            <option value="PUBLIC_ONLY">Chỉ ngân hàng công khai</option>
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-3.5">
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Câu đơn hợp lệ</span>
              <Grid3x3 className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-1.5 text-[22px] font-semibold tabular-nums text-[#202124]">
              {bankSummaryQuery.isLoading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                bank?.totalSingleQuestions ?? 0
              )}
            </div>
          </Card>

          <Card className="p-3.5">
            <div className="flex items-center justify-between text-[#5F6368]">
              <span className="text-[12px] font-medium">Nhóm câu hợp lệ</span>
              <Layers className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="mt-1.5 text-[22px] font-semibold tabular-nums text-[#202124]">
              {bankSummaryQuery.isLoading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                bank?.totalQuestionGroups ?? 0
              )}
            </div>
          </Card>

          <Card className="p-3.5 sm:col-span-2">
            <div className="text-[12px] font-medium text-[#5F6368]">
              Câu đơn theo mức độ nhận thức
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {bankSummaryQuery.isLoading ? (
                <Skeleton className="h-6 w-full" />
              ) : (
                <>
                  <Badge tone="neutral">
                    M1: {bank?.singleByDifficulty?.['1'] ?? 0}
                  </Badge>
                  <Badge tone="neutral">
                    M2: {bank?.singleByDifficulty?.['2'] ?? 0}
                  </Badge>
                  <Badge tone="blue">
                    M3: {bank?.singleByDifficulty?.['3'] ?? 0}
                  </Badge>
                  <Badge tone="warning">
                    M4: {bank?.singleByDifficulty?.['4'] ?? 0}
                  </Badge>
                  {(bank?.singleUnratedDifficulty ?? 0) > 0 && (
                    <Badge tone="neutral">
                      Chưa gắn: {bank?.singleUnratedDifficulty}
                    </Badge>
                  )}
                </>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <Input
            placeholder="Tìm tiêu đề..."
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
          <Input
            placeholder="Môn học"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setPage(0);
            }}
          />
          <Input
            placeholder="Khối / Lớp"
            value={grade}
            onChange={(e) => {
              setGrade(e.target.value);
              setPage(0);
            }}
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ExamMatrixStatus | '');
              setPage(0);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="ARCHIVED">Lưu trữ</option>
          </Select>
          <Select
            value={visibilityFilter}
            onChange={(e) => {
              setVisibilityFilter(e.target.value as ContentVisibility | '');
              setPage(0);
            }}
          >
            <option value="">Tất cả hiển thị</option>
            <option value="PRIVATE">Riêng tư</option>
            <option value="PUBLIC">Công khai</option>
          </Select>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {matricesQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : matricesQuery.isError ? (
          <QueryErrorState
            error={matricesQuery.error}
            onRetry={() => void matricesQuery.refetch()}
          />
        ) : !matricesQuery.data || matricesQuery.data.items.length === 0 ? (
          <>
            <EmptyState
              title="Chưa có mẫu ma trận đề thi"
              icon={<Grid3x3 className="h-7 w-7" strokeWidth={1.5} />}
            />
            {matricesQuery.data && page > 0 && matricesQuery.data.totalElements > 0 && (
              <Pagination
                page={matricesQuery.data.page}
                totalPages={matricesQuery.data.totalPages}
                totalElements={matricesQuery.data.totalElements}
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
                  <TableHeaderCell>Tiêu đề</TableHeaderCell>
                  <TableHeaderCell>Môn / Khối</TableHeaderCell>
                  <TableHeaderCell>Cấu trúc dự kiến</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Hiển thị</TableHeaderCell>
                  <TableHeaderCell>Cập nhật</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {matricesQuery.data.items.map((m) => {
                  const canDelete =
                    user?.role === 'ADMIN' || m.ownerId === user?.id;
                  const questionRange =
                    m.expectedTotalQuestionsMax &&
                    m.expectedTotalQuestionsMax !== m.expectedTotalQuestionsMin
                      ? `${m.expectedTotalQuestionsMin}–${m.expectedTotalQuestionsMax} câu`
                      : `${m.expectedTotalQuestionsMin} câu`;
                  return (
                    <TableRow
                      key={m.id}
                      onClick={() => navigate(`/exam-matrices/${m.id}`)}
                    >
                      <TableCell>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopyNumber(m.numericId);
                          }}
                          className="inline-flex items-center gap-1 rounded-[4px] bg-[#F1F3F4] px-1.5 py-0.5 font-mono text-[12px] hover:bg-[#E8F0FE] hover:text-[#1A73E8] cursor-pointer"
                        >
                          #{m.numericId}
                          <Copy className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      </TableCell>
                      <TableCell className="max-w-[260px]">
                        <div className="truncate font-medium text-[#202124]">
                          {m.title}
                        </div>
                        <div className="truncate text-[11px] text-[#5F6368]">
                          {m.durationMinutes ? `${m.durationMinutes} phút` : '—'}
                          {m.totalPoints !== null ? ` · ${m.totalPoints} điểm` : ''}
                        </div>
                      </TableCell>
                      <TableCell className="text-[13px] text-[#5F6368] whitespace-nowrap">
                        {[m.subject, m.grade].filter(Boolean).join(' · ') || '—'}
                      </TableCell>
                      <TableCell className="text-[12px] text-[#202124] whitespace-nowrap">
                        <div>
                          {m.sectionCount} phần · {questionRange}
                        </div>
                        <div className="text-[11px] text-[#5F6368]">
                          {m.expectedSingleQuestions} câu đơn, {m.expectedGroupCount}{' '}
                          nhóm
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge tone={matrixTone(m.status)}>
                          {formatStatusLabel(m.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge tone={m.visibility === 'PUBLIC' ? 'success' : 'neutral'}>
                          {formatVisibilityLabel(m.visibility)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                        {formatDateTime(m.updatedAt)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div
                          className="inline-flex items-center gap-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            size="sm"
                            variant="soft"
                            icon={<Play className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => setGeneratingMatrix(m)}
                          >
                            Sinh đề
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Mở / Sửa"
                            aria-label="Mở / Sửa"
                            className="px-2"
                            icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => navigate(`/exam-matrices/${m.id}`)}
                          />
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Nhân bản"
                            aria-label="Nhân bản"
                            className="px-2"
                            icon={<Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => handleClone(m.id)}
                          />
                          {canDelete && (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Xóa"
                              aria-label="Xóa"
                              className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                              icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              onClick={() => setDeletingMatrix(m)}
                            />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </tbody>
            </TableContainer>
            <Pagination
              page={matricesQuery.data.page}
              totalPages={matricesQuery.data.totalPages}
              totalElements={matricesQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <MatrixPreviewGenerateModal
        open={Boolean(generatingMatrix)}
        onClose={() => setGeneratingMatrix(null)}
        savedMatrixId={generatingMatrix?.id}
        savedMatrixTitle={generatingMatrix?.title}
        savedMatrixDefaults={
          generatingMatrix
            ? {
                examType: generatingMatrix.examType,
                schoolYear: generatingMatrix.schoolYear,
                durationMinutes: generatingMatrix.durationMinutes,
                totalPoints: generatingMatrix.totalPoints,
                visibility: generatingMatrix.visibility,
              }
            : undefined
        }
      />

      <ConfirmDialog
        open={Boolean(deletingMatrix)}
        onClose={() => setDeletingMatrix(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa mẫu ma trận"
        message={`Xóa mẫu ma trận "${deletingMatrix?.title}"? Các đề thi đã sinh từ mẫu này vẫn được giữ nguyên.`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
