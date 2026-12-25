import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Eye,
  FileText,
  FileUp,
  Grid3x3,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { examsApi } from '@/api/exams.api';
import { ocrApi } from '@/api/ocr.api';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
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
import {
  formatDateTime,
  formatFileSize,
  formatStatusLabel,
  formatVisibilityLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentVisibility } from '@/types/content';
import type { ExamStatus, ExamSummaryResponse } from '@/types/exam';
import type { OcrJobStatus } from '@/types/ocr';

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

function ocrTone(status: OcrJobStatus): BadgeTone {
  switch (status) {
    case 'SUCCEEDED':
      return 'success';
    case 'RUNNING':
      return 'blue';
    case 'QUEUED':
      return 'warning';
    case 'FAILED':
      return 'danger';
  }
}

export function ExamsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const canAuthor = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const [keyword, setKeyword] = useState(searchParams.get('keyword') || '');
  const [numericIdText, setNumericIdText] = useState(
    searchParams.get('numericId') || '',
  );
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExamStatus | ''>('');
  const [page, setPage] = useState(0);

  // Create modal ('manual' | 'pdf')
  const [createOpen, setCreateOpen] = useState(false);
  const [createTab, setCreateTab] = useState<'manual' | 'pdf'>('manual');
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    subject: '',
    grade: '',
    examType: '',
    examCode: '',
    schoolYear: '',
    organization: '',
    durationMinutes: '90',
    totalPoints: '10',
    visibility: 'PUBLIC' as ContentVisibility,
  });

  // PDF upload state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [syncingJobId, setSyncingJobId] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const activeJobIdsRef = useRef<Set<string>>(new Set());

  // Delete confirmation
  const [deletingExam, setDeletingExam] =
    useState<ExamSummaryResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  // Sync URL query params (from Header search or Dashboard quick actions)
  const urlKeyword = searchParams.get('keyword');
  const urlNumericId = searchParams.get('numericId');
  const urlUploadPdf = searchParams.get('uploadPdf') === '1';
  const urlCreate = searchParams.get('create') === '1';

  useEffect(() => {
    if (urlKeyword !== null) {
      setKeyword(urlKeyword);
      setPage(0);
    }
    if (urlNumericId !== null) {
      setNumericIdText(urlNumericId);
      setPage(0);
    }
  }, [urlKeyword, urlNumericId]);

  useEffect(() => {
    if (canAuthor && (urlUploadPdf || urlCreate)) {
      setCreateTab(urlUploadPdf ? 'pdf' : 'manual');
      setPdfFile(null);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      setCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('uploadPdf');
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [canAuthor, urlUploadPdf, urlCreate, searchParams, setSearchParams]);

  const parsedNumericId =
    numericIdText.trim() && !Number.isNaN(Number(numericIdText.trim()))
      ? Number(numericIdText.trim())
      : undefined;

  const examsQuery = useQuery({
    queryKey: [
      'exams',
      keyword,
      parsedNumericId ?? '',
      subject,
      grade,
      statusFilter,
      page,
    ],
    queryFn: () =>
      examsApi.searchExams({
        keyword: keyword.trim() || undefined,
        numericId: parsedNumericId,
        subject: subject.trim() || undefined,
        grade: grade.trim() || undefined,
        status: statusFilter,
        page,
        size: 15,
        sortBy: 'numericId',
        sortDir: 'DESC',
      }),
  });

  const pdfJobsQuery = useQuery({
    queryKey: ['exams', 'pdf-jobs', user?.id],
    queryFn: () =>
      ocrApi.searchJobs({
        ownerId: user?.id,
        page: 0,
        size: 5,
        sortBy: 'createdAt',
        sortDir: 'DESC',
      }),
    enabled: canAuthor && Boolean(user?.id),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      const hasInFlight = items.some(
        (j) => j.status === 'QUEUED' || j.status === 'RUNNING',
      );
      return hasInFlight ? 3000 : false;
    },
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['exams'] });
    await queryClient.invalidateQueries({ queryKey: ['overview'] });
  };

  // Notify when a tracked in-flight PDF job completes or fails
  useEffect(() => {
    const items = pdfJobsQuery.data?.items ?? [];
    for (const job of items) {
      if (job.status === 'QUEUED' || job.status === 'RUNNING') {
        activeJobIdsRef.current.add(job.id);
        continue;
      }
      if (!activeJobIdsRef.current.has(job.id)) {
        continue;
      }
      activeJobIdsRef.current.delete(job.id);
      if (job.status === 'SUCCEEDED' && job.importedExamId) {
        const examId = job.importedExamId;
        void invalidate();
        toast.success('Đã tạo đề thi từ PDF', {
          detail: job.sourceFilename,
          actionLabel: 'Mở đề',
          onAction: () => navigate(`/exams/${examId}`),
        });
      } else if (job.status === 'FAILED') {
        toast.error(job.errorMessage || 'Xử lý PDF thất bại');
      }
    }
  }, [pdfJobsQuery.data, navigate]);

  const inFlightPdfJobs = (pdfJobsQuery.data?.items ?? []).filter(
    (j) => j.status === 'QUEUED' || j.status === 'RUNNING',
  );

  const openModal = (initialTab: 'manual' | 'pdf') => {
    setCreateTab(initialTab);
    setPdfFile(null);
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    setCreateForm({
      title: '',
      subject: '',
      grade: '',
      examType: '',
      examCode: '',
      schoolYear: '',
      organization: '',
      durationMinutes: '90',
      totalPoints: '10',
      visibility: 'PUBLIC',
    });
    setCreateOpen(true);
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.title.trim()) {
      toast.warning('Vui lòng nhập tiêu đề đề thi');
      return;
    }
    setCreating(true);
    try {
      const created = await examsApi.createExam({
        title: createForm.title.trim(),
        subject: createForm.subject.trim() || null,
        grade: createForm.grade.trim() || null,
        examType: createForm.examType.trim() || null,
        examCode: createForm.examCode.trim() || null,
        schoolYear: createForm.schoolYear.trim() || null,
        organization: createForm.organization.trim() || null,
        durationMinutes: createForm.durationMinutes
          ? Number(createForm.durationMinutes)
          : null,
        totalPoints: createForm.totalPoints
          ? Number(createForm.totalPoints)
          : null,
        visibility: createForm.visibility,
      });
      setCreateOpen(false);
      toast.success(`Đã tạo đề thi #${created.numericId}`);
      await invalidate();
      navigate(`/exams/${created.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  const handleUploadPdfSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile) {
      toast.warning('Vui lòng chọn tệp PDF');
      return;
    }
    setUploadingPdf(true);
    try {
      const job = await ocrApi.uploadAndSubmitJob(pdfFile, {
        autoImport: true,
        sync: false,
      });
      activeJobIdsRef.current.add(job.id);
      setCreateOpen(false);
      setPdfFile(null);
      toast.success('Đã tải PDF lên', { detail: 'Đang xử lý tạo đề thi' });
      await queryClient.invalidateQueries({ queryKey: ['exams', 'pdf-jobs'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSyncJob = async (jobId: string) => {
    setSyncingJobId(jobId);
    try {
      const updated = await ocrApi.syncJob(jobId);
      await queryClient.invalidateQueries({ queryKey: ['exams', 'pdf-jobs'] });
      if (updated.status === 'SUCCEEDED' && updated.importedExamId) {
        activeJobIdsRef.current.delete(updated.id);
        await invalidate();
        const examId = updated.importedExamId;
        toast.success('Đã tạo đề thi từ PDF', {
          detail: updated.sourceFilename,
          actionLabel: 'Mở đề',
          onAction: () => navigate(`/exams/${examId}`),
        });
      } else if (updated.status === 'FAILED') {
        activeJobIdsRef.current.delete(updated.id);
        toast.error(updated.errorMessage || 'Xử lý PDF thất bại');
      } else {
        toast.info(`Trạng thái: ${formatStatusLabel(updated.status)}`);
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSyncingJobId(null);
    }
  };

  const handleClone = async (examId: string) => {
    try {
      const cloned = await examsApi.cloneExam(examId);
      toast.success(`Đã nhân bản thành #${cloned.numericId}`);
      await invalidate();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingExam) return;
    setDeletingBusy(true);
    try {
      await examsApi.deleteExam(deletingExam.id);
      setDeletingExam(null);
      if (page > 0 && examsQuery.data && examsQuery.data.items.length === 1) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa đề thi');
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
        <h1 className="text-[20px] font-semibold text-[#202124]">Đề thi</h1>
        {canAuthor && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              icon={<Grid3x3 className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate('/exam-matrices')}
            >
              Sinh từ ma trận
            </Button>
            <Button
              variant="soft"
              icon={<FileUp className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => openModal('pdf')}
            >
              Tải PDF lên
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => openModal('manual')}
            >
              Tạo đề thi
            </Button>
          </div>
        )}
      </div>

      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            placeholder="Tìm tiêu đề, mã đề..."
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
          {canAuthor ? (
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ExamStatus | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="PUBLISHED">Đã xuất bản</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
          ) : (
            <Button
              variant="secondary"
              onClick={() => {
                setKeyword('');
                setNumericIdText('');
                setSubject('');
                setGrade('');
                setPage(0);
                if (searchParams.has('keyword') || searchParams.has('numericId')) {
                  const next = new URLSearchParams(searchParams);
                  next.delete('keyword');
                  next.delete('numericId');
                  setSearchParams(next, { replace: true });
                }
              }}
            >
              Đặt lại
            </Button>
          )}
        </div>
      </Card>

      {canAuthor && inFlightPdfJobs.length > 0 && (
        <Card className="divide-y divide-[#DADCE0] overflow-hidden">
          {inFlightPdfJobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#F8F9FA]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText
                  className="h-4 w-4 shrink-0 text-[#1A73E8]"
                  strokeWidth={1.75}
                />
                <span className="truncate text-[13px] font-medium text-[#202124]">
                  {job.sourceFilename}
                </span>
                <Badge tone={ocrTone(job.status)}>
                  {formatStatusLabel(job.status)}
                </Badge>
              </div>
              <Button
                size="sm"
                variant="secondary"
                loading={syncingJobId === job.id}
                icon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => handleSyncJob(job.id)}
              >
                Đồng bộ
              </Button>
            </div>
          ))}
        </Card>
      )}

      <Card className="overflow-hidden">
        {examsQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : examsQuery.isError ? (
          <QueryErrorState
            error={examsQuery.error}
            onRetry={() => void examsQuery.refetch()}
          />
        ) : !examsQuery.data || examsQuery.data.items.length === 0 ? (
          <>
            <EmptyState
              title="Chưa có đề thi"
              action={
                canAuthor ? (
                  <div className="flex items-center gap-2">
                    <Button variant="soft" onClick={() => openModal('pdf')}>
                      Tải PDF lên
                    </Button>
                    <Button variant="secondary" onClick={() => openModal('manual')}>
                      Tạo đề thi
                    </Button>
                  </div>
                ) : undefined
              }
            />
            {examsQuery.data && page > 0 && examsQuery.data.totalElements > 0 && (
              <Pagination
                page={examsQuery.data.page}
                totalPages={examsQuery.data.totalPages}
                totalElements={examsQuery.data.totalElements}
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
                  <TableHeaderCell>Cấu trúc</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Cập nhật</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {examsQuery.data.items.map((exam) => {
                  const isOwnerOrAdmin =
                    user?.role === 'ADMIN' ||
                    (user?.role === 'TEACHER' && exam.ownerId === user.id);
                  return (
                    <TableRow key={exam.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => navigate(`/exams/${exam.id}`)}
                          className="rounded-[4px] bg-[#F1F3F4] px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#202124] hover:bg-[#E8F0FE] hover:text-[#1A73E8] cursor-pointer"
                        >
                          #{exam.numericId}
                        </button>
                      </TableCell>
                      <TableCell className="max-w-[240px]">
                        <div
                          className="truncate font-medium text-[#202124] cursor-pointer hover:text-[#1A73E8]"
                          onClick={() => navigate(`/exams/${exam.id}`)}
                        >
                          {exam.title}
                        </div>
                        <div className="truncate text-[11px] text-[#5F6368]">
                          {[exam.examType, exam.examCode, exam.schoolYear]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </div>
                      </TableCell>
                      <TableCell className="text-[#5F6368]">
                        {[exam.subject, exam.grade ? `Khối ${exam.grade}` : null]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </TableCell>
                      <TableCell className="tabular-nums text-[12px] text-[#202124] whitespace-nowrap">
                        {exam.totalQuestions} câu · {exam.sectionCount} phần
                        {exam.durationMinutes
                          ? ` · ${exam.durationMinutes}'`
                          : ''}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Badge tone={examTone(exam.status)}>
                            {formatStatusLabel(exam.status)}
                          </Badge>
                          <Badge tone="neutral">
                            {formatVisibilityLabel(exam.visibility)}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-[#5F6368] text-[12px] whitespace-nowrap">
                        {formatDateTime(exam.updatedAt)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => navigate(`/exams/${exam.id}`)}
                          >
                            Mở
                          </Button>
                          {canAuthor && (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Nhân bản"
                              aria-label="Nhân bản"
                              className="px-2"
                              icon={<Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              onClick={() => handleClone(exam.id)}
                            />
                          )}
                          {isOwnerOrAdmin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Xóa"
                              aria-label="Xóa"
                              className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                              icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              onClick={() => setDeletingExam(exam)}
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
              page={examsQuery.data.page}
              totalPages={examsQuery.data.totalPages}
              totalElements={examsQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={createOpen}
        onClose={() => {
          if (!creating && !uploadingPdf) {
            setCreateOpen(false);
          }
        }}
        title="Tạo đề thi mới"
        className="max-w-[600px]"
      >
        <div className="space-y-4">
          <div className="inline-flex rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-0.5">
            <button
              type="button"
              onClick={() => setCreateTab('manual')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                createTab === 'manual'
                  ? 'bg-white text-[#1A73E8]'
                  : 'text-[#5F6368]'
              }`}
            >
              Nhập thủ công
            </button>
            <button
              type="button"
              onClick={() => setCreateTab('pdf')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                createTab === 'pdf'
                  ? 'bg-white text-[#1A73E8]'
                  : 'text-[#5F6368]'
              }`}
            >
              Tải PDF lên
            </button>
          </div>

          {createTab === 'manual' ? (
            <form onSubmit={handleCreateManual} className="space-y-3.5">
              <Input
                label="Tiêu đề đề thi"
                required
                value={createForm.title}
                onChange={(e) =>
                  setCreateForm({ ...createForm, title: e.target.value })
                }
                placeholder="Đề kiểm tra giữa kỳ 1 Toán 12"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Môn học"
                  value={createForm.subject}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, subject: e.target.value })
                  }
                  placeholder="Toán"
                />
                <Input
                  label="Khối / Lớp"
                  value={createForm.grade}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, grade: e.target.value })
                  }
                  placeholder="12"
                />
                <Select
                  label="Hiển thị"
                  value={createForm.visibility}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      visibility: e.target.value as ContentVisibility,
                    })
                  }
                >
                  <option value="PUBLIC">Công khai</option>
                  <option value="PRIVATE">Riêng tư</option>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Kỳ thi / Loại đề"
                  value={createForm.examType}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, examType: e.target.value })
                  }
                  placeholder="THPT Quốc gia"
                />
                <Input
                  label="Mã đề"
                  value={createForm.examCode}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, examCode: e.target.value })
                  }
                  placeholder="101"
                />
                <Input
                  label="Năm học"
                  value={createForm.schoolYear}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, schoolYear: e.target.value })
                  }
                  placeholder="2025-2026"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Đơn vị ra đề"
                  value={createForm.organization}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      organization: e.target.value,
                    })
                  }
                />
                <Input
                  label="Thời gian (phút)"
                  type="number"
                  min="1"
                  value={createForm.durationMinutes}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      durationMinutes: e.target.value,
                    })
                  }
                />
                <Input
                  label="Tổng điểm"
                  type="number"
                  step="0.25"
                  min="0"
                  value={createForm.totalPoints}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, totalPoints: e.target.value })
                  }
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
                <Button
                  variant="secondary"
                  onClick={() => setCreateOpen(false)}
                  disabled={creating}
                >
                  Hủy
                </Button>
                <Button type="submit" variant="primary" loading={creating}>
                  Tạo đề thi
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleUploadPdfSubmit} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#202124] mb-1.5">
                  Tệp PDF đề thi
                </label>
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />

                {pdfFile ? (
                  <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText
                        className="h-4 w-4 shrink-0 text-[#1A73E8]"
                        strokeWidth={1.75}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-[#202124]">
                          {pdfFile.name}
                        </div>
                        <div className="text-[11px] text-[#5F6368]">
                          {formatFileSize(pdfFile.size)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Bỏ chọn tệp"
                      onClick={() => {
                        setPdfFile(null);
                        if (pdfInputRef.current) pdfInputRef.current.value = '';
                      }}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#ECEEF1] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-[6px] border border-dashed border-[#DADCE0] bg-[#F8F9FA] px-4 py-6 text-[13px] font-medium text-[#202124] hover:border-[#AECBFA] hover:bg-[#E8F0FE]/50 hover:text-[#1A73E8] transition-colors cursor-pointer"
                  >
                    <FileUp className="h-4 w-4" strokeWidth={1.75} />
                    Chọn tệp PDF
                  </button>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
                <Button
                  variant="secondary"
                  onClick={() => setCreateOpen(false)}
                  disabled={uploadingPdf}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={uploadingPdf}
                  icon={<FileUp className="h-4 w-4" strokeWidth={1.75} />}
                >
                  Tải PDF & tạo đề
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingExam)}
        onClose={() => setDeletingExam(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa đề thi"
        message={`Xóa đề thi #${deletingExam?.numericId} "${deletingExam?.title}"? Các câu hỏi trong ngân hàng vẫn được giữ nguyên.`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
