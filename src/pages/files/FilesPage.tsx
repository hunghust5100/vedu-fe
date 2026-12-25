import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, Eye, Trash2, Upload } from 'lucide-react';
import {
  filesApi,
  type FileCategory,
  type FileResponse,
  type FileStatus,
  type FileVisibility,
} from '@/api/files.api';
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
import {
  formatDateTime,
  formatFileCategory,
  formatFileSize,
  formatStatusLabel,
  formatVisibilityLabel,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';

export function FilesPage() {
  const queryClient = useQueryClient();

  const [keyword, setKeyword] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FileCategory | ''>('');
  const [visibilityFilter, setVisibilityFilter] = useState<FileVisibility | ''>('');
  const [statusFilter, setStatusFilter] = useState<FileStatus | ''>('ACTIVE');
  const [page, setPage] = useState(0);

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<'direct' | 'presign'>('direct');
  const [uploadCategory, setUploadCategory] =
    useState<FileCategory>('MEDIA_IMAGE');
  const [uploadVisibility, setUploadVisibility] =
    useState<FileVisibility>('PRIVATE');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Preview modal
  const [previewData, setPreviewData] = useState<{
    file: FileResponse;
    url: string;
  } | null>(null);

  // Delete dialog
  const [deletingFile, setDeletingFile] = useState<FileResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filesQuery = useQuery({
    queryKey: [
      'files',
      keyword,
      categoryFilter,
      visibilityFilter,
      statusFilter,
      page,
    ],
    queryFn: () =>
      filesApi.searchFiles({
        keyword: keyword.trim() || undefined,
        category: categoryFilter,
        visibility: visibilityFilter,
        status: statusFilter,
        page,
        size: 15,
        sortBy: 'createdAt',
        sortDir: 'DESC',
      }),
  });

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.warning('Vui lòng chọn tệp');
      return;
    }
    setUploading(true);
    try {
      const uploaded =
        uploadMode === 'direct'
          ? await filesApi.uploadFile(selectedFile, uploadCategory, uploadVisibility)
          : await filesApi.uploadViaPresigned(
              selectedFile,
              uploadCategory,
              uploadVisibility,
            );
      setUploadOpen(false);
      setSelectedFile(null);
      toast.success(`Đã tải ${uploaded.originalFilename}`);
      await queryClient.invalidateQueries({ queryKey: ['files'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handlePreview = async (file: FileResponse) => {
    try {
      const res = await filesApi.getPresignedDownload(file.id, true);
      setPreviewData({ file, url: res.downloadUrl });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleDownload = async (file: FileResponse) => {
    try {
      const res = await filesApi.getPresignedDownload(file.id, false);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      toast.info('Đã sao chép File ID');
    } catch {
      toast.error('Không thể sao chép vào clipboard');
    }
  };

  const closeUploadModal = () => {
    if (uploading) return;
    setUploadOpen(false);
    setSelectedFile(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingFile) return;
    setDeletingBusy(true);
    try {
      await filesApi.deleteFile(deletingFile.id);
      setDeletingFile(null);
      if (page > 0 && filesQuery.data && filesQuery.data.items.length === 1) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã đánh dấu xóa tệp');
      await queryClient.invalidateQueries({ queryKey: ['files'] });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Tệp tin</h1>
        <Button
          variant="primary"
          icon={<Upload className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => setUploadOpen(true)}
        >
          Tải tệp lên
        </Button>
      </div>

      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            placeholder="Tìm tên tệp..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
          />
          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as FileCategory | '');
              setPage(0);
            }}
          >
            <option value="">Tất cả loại tệp</option>
            <option value="MEDIA_IMAGE">Ảnh nội dung</option>
            <option value="MEDIA_AUDIO">Âm thanh</option>
            <option value="MEDIA_VIDEO">Video</option>
            <option value="EXAM_DOCUMENT">PDF Đề thi</option>
            <option value="OCR_IMAGE">Ảnh trích xuất đề</option>
            <option value="COMMENT_ATTACHMENT">Ảnh bình luận</option>
            <option value="USER_AVATAR">Ảnh đại diện</option>
            <option value="ATTACHMENT">Tài liệu</option>
            <option value="LESSON_MATERIAL">Tài liệu bài học</option>
            <option value="SUBMISSION_ATTACHMENT">Tệp bài làm</option>
          </Select>
          <Select
            value={visibilityFilter}
            onChange={(e) => {
              setVisibilityFilter(e.target.value as FileVisibility | '');
              setPage(0);
            }}
          >
            <option value="">Tất cả hiển thị</option>
            <option value="PUBLIC">Công khai</option>
            <option value="PRIVATE">Riêng tư</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as FileStatus | '');
              setPage(0);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="PENDING_UPLOAD">Chờ tải lên</option>
            <option value="DELETED">Đã xóa</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filesQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : filesQuery.isError ? (
          <QueryErrorState
            error={filesQuery.error}
            onRetry={() => void filesQuery.refetch()}
          />
        ) : !filesQuery.data || filesQuery.data.items.length === 0 ? (
          <>
            <EmptyState title="Chưa có tệp tin" />
            {filesQuery.data && page > 0 && filesQuery.data.totalElements > 0 && (
              <Pagination
                page={filesQuery.data.page}
                totalPages={filesQuery.data.totalPages}
                totalElements={filesQuery.data.totalElements}
                onPageChange={setPage}
              />
            )}
          </>
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Tên tệp</TableHeaderCell>
                  <TableHeaderCell>Phân loại</TableHeaderCell>
                  <TableHeaderCell>Dung lượng</TableHeaderCell>
                  <TableHeaderCell>Hiển thị</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Tạo lúc</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {filesQuery.data.items.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="max-w-[200px]">
                      <div className="truncate font-medium text-[#202124]">
                        {f.originalFilename}
                      </div>
                      <div className="truncate font-mono text-[11px] text-[#5F6368]">
                        {f.contentType}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge tone="blue">{formatFileCategory(f.category)}</Badge>
                    </TableCell>
                    <TableCell className="tabular-nums text-[12px] text-[#5F6368] whitespace-nowrap">
                      {formatFileSize(f.sizeBytes)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={f.visibility === 'PUBLIC' ? 'success' : 'neutral'}
                      >
                        {formatVisibilityLabel(f.visibility)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={
                          f.status === 'ACTIVE'
                            ? 'success'
                            : f.status === 'DELETED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {formatStatusLabel(f.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[#5F6368] text-[12px] whitespace-nowrap">
                      {formatDateTime(f.createdAt)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        {f.status === 'ACTIVE' && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Xem"
                              aria-label="Xem"
                              className="px-2"
                              icon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              onClick={() => handlePreview(f)}
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Tải"
                              aria-label="Tải"
                              className="px-2"
                              icon={<Download className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              onClick={() => handleDownload(f)}
                            />
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Sao chép ID"
                          aria-label="Sao chép ID"
                          className="px-2"
                          icon={<Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => handleCopyId(f.id)}
                        />
                        {f.status !== 'DELETED' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Xóa"
                            aria-label="Xóa"
                            className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                            icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                            onClick={() => setDeletingFile(f)}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={filesQuery.data.page}
              totalPages={filesQuery.data.totalPages}
              totalElements={filesQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={uploadOpen}
        onClose={closeUploadModal}
        title="Tải tệp lên"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-3.5">
          <div className="inline-flex rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-0.5">
            <button
              type="button"
              onClick={() => setUploadMode('direct')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                uploadMode === 'direct' ? 'bg-white text-[#1A73E8]' : 'text-[#5F6368]'
              }`}
            >
              Tải trực tiếp
            </button>
            <button
              type="button"
              onClick={() => setUploadMode('presign')}
              className={`rounded-[4px] px-3 py-1 text-[13px] font-medium cursor-pointer ${
                uploadMode === 'presign' ? 'bg-white text-[#1D5CE5]' : 'text-[#5F6368]'
              }`}
            >
              Tải nhanh
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Phân loại"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as FileCategory)}
            >
              <option value="MEDIA_IMAGE">Ảnh nội dung</option>
              <option value="MEDIA_AUDIO">Âm thanh</option>
              <option value="MEDIA_VIDEO">Video</option>
              <option value="EXAM_DOCUMENT">PDF Đề thi</option>
              <option value="ATTACHMENT">Tài liệu</option>
              <option value="LESSON_MATERIAL">Tài liệu bài học</option>
              <option value="USER_AVATAR">Ảnh đại diện</option>
            </Select>

            <Select
              label="Hiển thị"
              value={uploadVisibility}
              onChange={(e) =>
                setUploadVisibility(e.target.value as FileVisibility)
              }
            >
              <option value="PRIVATE">Riêng tư</option>
              <option value="PUBLIC">Công khai</option>
            </Select>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#202124] mb-1.5">
              Chọn tệp
            </label>
            <input
              type="file"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-[6px] border border-[#DADCE0] bg-white px-3 py-2 text-[13px]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={closeUploadModal}
              disabled={uploading}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={uploading}>
              Tải lên
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(previewData)}
        onClose={() => setPreviewData(null)}
        title={previewData?.file.originalFilename || 'Xem tệp'}
        className="max-w-[760px]"
      >
        {previewData && (
          <div className="space-y-3">
            {previewData.file.contentType.startsWith('image/') ? (
              <img
                src={previewData.url}
                alt={previewData.file.originalFilename}
                className="mx-auto max-h-[65vh] rounded-[6px] object-contain"
              />
            ) : previewData.file.contentType.startsWith('audio/') ? (
              <audio controls src={previewData.url} className="w-full" />
            ) : previewData.file.contentType.startsWith('video/') ? (
              <video
                controls
                src={previewData.url}
                className="max-h-[65vh] w-full rounded-[6px] bg-black"
              />
            ) : (
              <iframe
                title={previewData.file.originalFilename}
                src={previewData.url}
                className="h-[65vh] w-full rounded-[6px] border border-[#DADCE0]"
              />
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingFile)}
        onClose={() => setDeletingFile(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa tệp tin"
        message={`Xóa tệp "${deletingFile?.originalFilename}"? Tệp sẽ bị xóa vĩnh viễn khỏi hệ thống.`}
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}
