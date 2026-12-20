import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ExternalLink,
  Eye,
  FileUp,
  RefreshCw,
  ScanText,
  Trash2,
} from 'lucide-react';
import { filesApi } from '@/api/files.api';
import { ocrApi } from '@/api/ocr.api';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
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
  formatDurationMs,
  formatStatusLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ContentVisibility } from '@/types/content';
import type {
  AiServiceJobLogResponse,
  OcrJobResponse,
  OcrJobStatus,
  OcrJobSummaryResponse,
} from '@/types/ocr';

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

export function OcrPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'ADMIN';

  const [sourceMode, setSourceMode] = useState<'upload' | 'existing'>('upload');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [sourceFileId, setSourceFileId] = useState('');
  const [configCode, setConfigCode] = useState('');
  const [autoImport, setAutoImport] = useState(true);
  const [syncMode, setSyncMode] = useState(false);
  const [submittingJob, setSubmittingJob] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<OcrJobStatus | ''>('');
  const [page, setPage] = useState(0);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // Detail drawer
  const [selectedJob, setSelectedJob] = useState<OcrJobResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [jobLogs, setJobLogs] = useState<AiServiceJobLogResponse[] | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [importTitle, setImportTitle] = useState('');
  const [importSubject, setImportSubject] = useState('');
  const [importGrade, setImportGrade] = useState('');
  const [importVisibility, setImportVisibility] =
    useState<ContentVisibility>('PRIVATE');
  const [importingExam, setImportingExam] = useState(false);

  // Delete confirmation
  const [deletingJob, setDeletingJob] =
    useState<OcrJobSummaryResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const catalogQuery = useQuery({
    queryKey: ['ocr', 'catalog'],
    queryFn: () => ocrApi.getCatalog(),
  });
  const catalogOptions = catalogQuery.data?.options ?? [];

  const existingPdfsQuery = useQuery({
    queryKey: ['files', 'ocr-pdfs'],
    queryFn: () =>
      filesApi.searchFiles({
        category: 'EXAM_DOCUMENT',
        status: 'ACTIVE',
        page: 0,
        size: 50,
      }),
    enabled: sourceMode === 'existing',
  });

  const jobsQuery = useQuery({
    queryKey: ['ocr', 'jobs', keyword, statusFilter, page],
    queryFn: () =>
      ocrApi.searchJobs({
        keyword: keyword.trim() || undefined,
        status: statusFilter,
        page,
        size: 12,
        sortBy: 'createdAt',
        sortDir: 'DESC',
      }),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      const hasInFlight = items.some(
        (j) => j.status === 'QUEUED' || j.status === 'RUNNING',
      );
      return hasInFlight ? 4000 : false;
    },
  });

  const defaultCfg =
    catalogOptions.find(
      (c) => c.code === catalogQuery.data?.default_option_code || c.is_default,
    ) ?? catalogOptions[0];

  const handleSubmitOcr = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingJob(true);
    try {
      let job: OcrJobResponse;
      if (sourceMode === 'upload') {
        if (!pdfFile) {
          toast.warning('Vui lòng chọn tệp PDF');
          setSubmittingJob(false);
          return;
        }
        job = await ocrApi.uploadAndSubmitJob(pdfFile, {
          configCode: configCode || undefined,
          sync: syncMode,
          autoImport,
        });
        setPdfFile(null);
      } else {
        if (!sourceFileId) {
          toast.warning('Vui lòng chọn tệp PDF');
          setSubmittingJob(false);
          return;
        }
        job = await ocrApi.submitJob({
          sourceFileId,
          configCode: configCode || undefined,
          sync: syncMode,
          autoImport,
        });
      }

      toast.success(
        job.status === 'SUCCEEDED'
          ? 'OCR hoàn tất'
          : 'Đã gửi tác vụ OCR vào hàng đợi',
      );
      await queryClient.invalidateQueries({ queryKey: ['ocr', 'jobs'] });
      await queryClient.invalidateQueries({ queryKey: ['exams'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSubmittingJob(false);
    }
  };

  const loadJobLogs = async (jobId: string) => {
    if (!isAdmin) return;
    setLoadingLogs(true);
    try {
      const logs = await ocrApi.getJobLogs(jobId, 100);
      setJobLogs(logs);
    } catch (err) {
      toast.error(toAppApiError(err).message);
      setJobLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  };

  const openDetail = async (jobId: string) => {
    setLoadingDetail(true);
    setJobLogs(null);
    try {
      const detail = await ocrApi.getJob(jobId);
      setSelectedJob(detail);
      setImportTitle('');
      setImportSubject('');
      setImportGrade('');
      setImportVisibility('PRIVATE');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSync = async (jobId: string) => {
    setSyncingId(jobId);
    try {
      const updated = await ocrApi.syncJob(jobId);
      if (selectedJob?.id === updated.id) {
        setSelectedJob(updated);
      }
      toast.success(`Trạng thái: ${formatStatusLabel(updated.status)}`);
      await queryClient.invalidateQueries({ queryKey: ['ocr', 'jobs'] });
      await queryClient.invalidateQueries({ queryKey: ['exams'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSyncingId(null);
    }
  };

  const handleImportExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    setImportingExam(true);
    try {
      const exam = await ocrApi.importExam(selectedJob.id, {
        titleOverride: importTitle.trim() || null,
        subjectOverride: importSubject.trim() || null,
        gradeOverride: importGrade.trim() || null,
        visibility: importVisibility,
      });
      toast.success(`Đã tạo đề thi #${exam.numericId}`);
      await queryClient.invalidateQueries({ queryKey: ['ocr', 'jobs'] });
      await queryClient.invalidateQueries({ queryKey: ['exams'] });
      setSelectedJob(null);
      navigate(`/exams/${exam.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setImportingExam(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingJob) return;
    setDeletingBusy(true);
    try {
      await ocrApi.deleteJob(deletingJob.id);
      if (selectedJob?.id === deletingJob.id) {
        setSelectedJob(null);
      }
      setDeletingJob(null);
      toast.success('Đã xóa lịch sử OCR');
      await queryClient.invalidateQueries({ queryKey: ['ocr', 'jobs'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">OCR PDF</h1>
        <Button
          variant="secondary"
          icon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() =>
            queryClient.invalidateQueries({ queryKey: ['ocr', 'jobs'] })
          }
        >
          Làm mới
        </Button>
      </div>

      <Card>
        <CardHeader title="Tạo tác vụ OCR" />
        <form onSubmit={handleSubmitOcr} className="p-4 space-y-4">
          <div className="inline-flex rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-0.5">
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                sourceMode === 'upload'
                  ? 'bg-white text-[#1A73E8]'
                  : 'text-[#5F6368]'
              }`}
            >
              Tải PDF mới
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('existing')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                sourceMode === 'existing'
                  ? 'bg-white text-[#1A73E8]'
                  : 'text-[#5F6368]'
              }`}
            >
              Từ tệp đã tải
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sourceMode === 'upload' ? (
              <div className="lg:col-span-2">
                <label className="block text-[13px] font-medium text-[#202124] mb-1.5">
                  Tệp PDF đề thi
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                  className="block w-full h-9 rounded-[6px] border border-[#DADCE0] bg-white px-3 py-1.5 text-[13px]"
                />
              </div>
            ) : (
              <div className="lg:col-span-2">
                <Select
                  label="Chọn tệp PDF"
                  value={sourceFileId}
                  onChange={(e) => setSourceFileId(e.target.value)}
                >
                  <option value="">Chọn tệp EXAM_DOCUMENT</option>
                  {(existingPdfsQuery.data?.items ?? []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.originalFilename}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="lg:col-span-2">
              <Select
                label="Chế độ OCR"
                value={configCode}
                onChange={(e) => setConfigCode(e.target.value)}
              >
                <option value="">
                  {defaultCfg
                    ? `Mặc định (${defaultCfg.name})`
                    : 'Mặc định (AI Service)'}
                </option>
                {catalogOptions.map((cfg) => (
                  <option key={cfg.code} value={cfg.code}>
                    {cfg.name}
                    {cfg.tier ? ` · ${cfg.tier}` : ''} ({cfg.code})
                  </option>
                ))}
              </Select>
              {(() => {
                const activeOpt =
                  catalogOptions.find((c) => c.code === configCode) ?? defaultCfg;
                return activeOpt?.description ? (
                  <p className="mt-1 text-[11px] text-[#5F6368]">
                    {activeOpt.description}
                  </p>
                ) : null;
              })()}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-[13px] text-[#202124]">
                <input
                  type="checkbox"
                  checked={autoImport}
                  onChange={(e) => setAutoImport(e.target.checked)}
                />
                Tự động tạo Đề thi nháp
              </label>
              <label className="inline-flex items-center gap-2 text-[13px] text-[#202124]">
                <input
                  type="checkbox"
                  checked={syncMode}
                  onChange={(e) => setSyncMode(e.target.checked)}
                />
                Chạy đồng bộ
              </label>
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={submittingJob}
              icon={<FileUp className="h-4 w-4" strokeWidth={1.75} />}
            >
              Gửi OCR
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            placeholder="Tìm tên tệp PDF..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OcrJobStatus | '');
              setPage(0);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="QUEUED">Chờ xử lý</option>
            <option value="RUNNING">Đang chạy</option>
            <option value="SUCCEEDED">Hoàn tất</option>
            <option value="FAILED">Lỗi</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {jobsQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : !jobsQuery.data || jobsQuery.data.items.length === 0 ? (
          <EmptyState
            title="Chưa có lịch sử OCR"
            icon={<ScanText className="h-7 w-7" strokeWidth={1.5} />}
          />
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Tệp PDF</TableHeaderCell>
                  <TableHeaderCell>{isAdmin ? 'Cấu hình / Model' : 'Chế độ OCR'}</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Thời gian / Tokens</TableHeaderCell>
                  <TableHeaderCell>Đề thi</TableHeaderCell>
                  <TableHeaderCell>Tạo lúc</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {jobsQuery.data.items.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="max-w-[190px]">
                      <div className="truncate font-medium text-[#202124]">
                        {job.sourceFilename}
                      </div>
                      {job.errorMessage && (
                        <div className="truncate text-[11px] text-[#C5221F]">
                          {job.errorMessage}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-[13px] font-medium">
                        {job.configCode || '—'}
                      </div>
                      {isAdmin && (
                        <div className="font-mono text-[11px] text-[#5F6368]">
                          {job.model || job.pipelineType || '—'}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge tone={ocrTone(job.status)}>
                        {formatStatusLabel(job.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[12px] text-[#5F6368] tabular-nums">
                      <div>{formatDurationMs(job.durationMs)}</div>
                      <div>
                        {job.inputTokens + job.outputTokens > 0
                          ? `${job.inputTokens + job.outputTokens} tok`
                          : '—'}
                      </div>
                    </TableCell>
                    <TableCell>
                      {job.importedExamId ? (
                        <Button
                          size="sm"
                          variant="soft"
                          icon={<ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => navigate(`/exams/${job.importedExamId}`)}
                        >
                          Mở đề
                        </Button>
                      ) : (
                        <span className="text-[12px] text-[#5F6368]">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-[#5F6368] text-[12px] whitespace-nowrap">
                      {formatDateTime(job.createdAt)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => openDetail(job.id)}
                        >
                          Chi tiết
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Đồng bộ"
                          aria-label="Đồng bộ"
                          className="px-2"
                          loading={syncingId === job.id}
                          icon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => handleSync(job.id)}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Xóa"
                          aria-label="Xóa"
                          className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                          icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => setDeletingJob(job)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={jobsQuery.data.page}
              totalPages={jobsQuery.data.totalPages}
              totalElements={jobsQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Drawer
        open={Boolean(selectedJob) || loadingDetail}
        onClose={() => setSelectedJob(null)}
        title={selectedJob?.sourceFilename || 'Chi tiết tác vụ OCR'}
        size="xl"
      >
        {loadingDetail ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          selectedJob && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-[6px] border border-[#DADCE0] p-3">
                  <div className="text-[11px] text-[#5F6368]">Trạng thái</div>
                  <div className="mt-1">
                    <Badge tone={ocrTone(selectedJob.status)}>
                      {formatStatusLabel(selectedJob.status)}
                    </Badge>
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#DADCE0] p-3">
                  <div className="text-[11px] text-[#5F6368]">Tokens</div>
                  <div className="mt-1 text-[14px] font-semibold tabular-nums">
                    {selectedJob.inputTokens} / {selectedJob.outputTokens}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#DADCE0] p-3">
                  <div className="text-[11px] text-[#5F6368]">Chi phí</div>
                  <div className="mt-1 text-[14px] font-semibold tabular-nums">
                    {selectedJob.costUsd !== null
                      ? `$${selectedJob.costUsd}`
                      : '—'}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#DADCE0] p-3">
                  <div className="text-[11px] text-[#5F6368]">Thời lượng</div>
                  <div className="mt-1 text-[14px] font-semibold tabular-nums">
                    {formatDurationMs(selectedJob.durationMs)}
                  </div>
                </div>
              </div>

              {selectedJob.schemaErrors &&
                selectedJob.schemaErrors.length > 0 && (
                  <div className="rounded-[6px] border border-[#FEF7E0] bg-[#FEF7E0] p-3 text-[12px] text-[#B06000] space-y-1">
                    {selectedJob.schemaErrors.map((err, i) => (
                      <div key={i}>• {err}</div>
                    ))}
                  </div>
                )}

              {selectedJob.status === 'SUCCEEDED' &&
                !selectedJob.importedExamId && (
                  <Card>
                    <CardHeader title="Import thành Đề thi" />
                    <form
                      onSubmit={handleImportExam}
                      className="p-4 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          label="Tiêu đề ghi đè"
                          value={importTitle}
                          onChange={(e) => setImportTitle(e.target.value)}
                          placeholder="Giữ theo OCR"
                        />
                        <Select
                          label="Hiển thị"
                          value={importVisibility}
                          onChange={(e) =>
                            setImportVisibility(
                              e.target.value as ContentVisibility,
                            )
                          }
                        >
                          <option value="PRIVATE">Riêng tư</option>
                          <option value="PUBLIC">Công khai</option>
                        </Select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          label="Môn học"
                          value={importSubject}
                          onChange={(e) => setImportSubject(e.target.value)}
                        />
                        <Input
                          label="Khối / Lớp"
                          value={importGrade}
                          onChange={(e) => setImportGrade(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          variant="primary"
                          loading={importingExam}
                        >
                          Import Đề thi
                        </Button>
                      </div>
                    </form>
                  </Card>
                )}

              {selectedJob.importedExamId && (
                <div className="flex items-center justify-between rounded-[8px] border border-[#E6F4EA] bg-[#E6F4EA]/70 p-3.5">
                  <span className="text-[13px] font-medium text-[#137333]">
                    Đã import thành đề thi
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    onClick={() => navigate(`/exams/${selectedJob.importedExamId}`)}
                  >
                    Mở đề thi
                  </Button>
                </div>
              )}

              {isAdmin && (
                <Card>
                  <CardHeader
                    title="Nhật ký xử lý AI"
                    action={
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={loadingLogs}
                        icon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        onClick={() => loadJobLogs(selectedJob.id)}
                      >
                        {jobLogs === null ? 'Tải nhật ký' : 'Làm mới'}
                      </Button>
                    }
                  />
                  {jobLogs !== null && (
                    jobLogs.length === 0 ? (
                      <div className="p-4 text-[13px] text-[#5F6368]">
                        Chưa có nhật ký xử lý từ AI Service.
                      </div>
                    ) : (
                      <TableContainer>
                        <TableHead>
                          <tr>
                            <TableHeaderCell>Bước</TableHeaderCell>
                            <TableHeaderCell>Trạng thái</TableHeaderCell>
                            <TableHeaderCell>Lần thử</TableHeaderCell>
                            <TableHeaderCell>Thời lượng</TableHeaderCell>
                            <TableHeaderCell>Tokens</TableHeaderCell>
                            <TableHeaderCell>Thời điểm</TableHeaderCell>
                          </tr>
                        </TableHead>
                        <tbody>
                          {jobLogs.map((log) => (
                            <TableRow key={log.id}>
                              <TableCell className="font-mono text-[12px]">{log.step}</TableCell>
                              <TableCell>
                                <Badge tone={log.status === 'FAILED' ? 'danger' : 'neutral'}>
                                  {log.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="tabular-nums text-[12px]">
                                {log.attempt ?? 1}
                              </TableCell>
                              <TableCell className="tabular-nums text-[12px]">
                                {formatDurationMs(log.duration_ms)}
                              </TableCell>
                              <TableCell className="tabular-nums text-[12px]">
                                {log.tokens_in ?? 0} / {log.tokens_out ?? 0}
                              </TableCell>
                              <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                                {formatDateTime(log.created_at)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </tbody>
                      </TableContainer>
                    )
                  )}
                </Card>
              )}

              <div>
                <div className="mb-1.5 text-[13px] font-medium text-[#202124]">
                  Raw JSON Output
                </div>
                <pre className="max-h-[380px] overflow-auto rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 font-mono text-[12px]">
                  {selectedJob.rawOutput
                    ? JSON.stringify(selectedJob.rawOutput, null, 2)
                    : 'Chưa có dữ liệu'}
                </pre>
              </div>
            </div>
          )
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deletingJob)}
        onClose={() => setDeletingJob(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa bản ghi OCR"
        message={`Xóa lịch sử OCR "${deletingJob?.sourceFilename}"? Đề thi đã import và tệp PDF gốc vẫn được giữ nguyên.`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
