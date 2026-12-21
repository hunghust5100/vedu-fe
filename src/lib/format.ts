import type { UserRole, UserStatus } from '@/types/auth';
import type { ContentVisibility } from '@/types/content';
import type { OutboxEventStatus, OutboxEventType } from '@/types/outbox';
import type { QuestionDifficulty, QuestionType } from '@/types/question';
import type { EducationLevel } from '@/types/topic';

export function formatRoleLabel(role?: UserRole | null): string {
  switch (role) {
    case 'ADMIN':
      return 'Quản trị viên';
    case 'TEACHER':
      return 'Giáo viên';
    case 'STUDENT':
      return 'Học sinh';
    default:
      return '—';
  }
}

export function formatStatusLabel(status?: UserStatus | string | null): string {
  switch (status) {
    case 'ACTIVE':
      return 'Hoạt động';
    case 'INACTIVE':
      return 'Tạm ngưng';
    case 'LOCKED':
      return 'Đã khóa';
    case 'PENDING_VERIFICATION':
      return 'Chờ xác minh';
    case 'DRAFT':
      return 'Bản nháp';
    case 'PUBLISHED':
      return 'Đã xuất bản';
    case 'ARCHIVED':
      return 'Lưu trữ';
    case 'QUEUED':
      return 'Chờ xử lý';
    case 'RUNNING':
      return 'Đang chạy';
    case 'SUCCEEDED':
      return 'Hoàn tất';
    case 'FAILED':
      return 'Lỗi';
    case 'PENDING':
      return 'Chờ xử lý';
    case 'PROCESSING':
      return 'Đang xử lý';
    case 'PROCESSED':
      return 'Đã xử lý';
    case 'DEAD':
      return 'Lỗi (Dead)';
    case 'PENDING_UPLOAD':
      return 'Chờ tải lên';
    case 'DELETED':
      return 'Đã xóa';
    case 'HIDDEN':
      return 'Đã ẩn';
    case 'REJECTED':
      return 'Đã từ chối';
    case 'REMOVED':
      return 'Đã gỡ';
    case 'CLOSED':
      return 'Đã đóng';
    case 'IN_PROGRESS':
      return 'Đang làm';
    case 'SUBMITTED':
      return 'Đã nộp';
    case 'AUTO_GRADED':
      return 'Đã tự chấm';
    case 'PENDING_MANUAL_GRADING':
    case 'PENDING_MANUAL':
      return 'Chờ chấm tự luận';
    case 'GRADED':
      return 'Đã chấm';
    case 'MANUALLY_GRADED':
      return 'Đã chấm tay';
    case 'UNGRADED':
      return 'Chưa chấm';
    case 'COMPLETED':
      return 'Hoàn thành';
    case 'NOT_STARTED':
      return 'Chưa bắt đầu';
    case 'CANCELLED':
      return 'Đã hủy';
    default:
      return status ?? '—';
  }
}

export function formatVisibilityLabel(visibility?: ContentVisibility | string | null): string {
  switch (visibility) {
    case 'PUBLIC':
      return 'Công khai';
    case 'PRIVATE':
      return 'Riêng tư';
    default:
      return visibility ?? '—';
  }
}

export function formatQuestionType(type?: QuestionType | null): string {
  switch (type) {
    case 'SINGLE_CHOICE':
      return 'Một đáp án';
    case 'MULTIPLE_CHOICE':
      return 'Nhiều đáp án';
    case 'SHORT_ANSWER':
      return 'Trả lời ngắn';
    case 'ESSAY':
      return 'Tự luận';
    case 'TRUE_FALSE':
      return 'Đúng / Sai';
    case 'TRUE_FALSE_MULTI':
      return 'Đúng / Sai nhiều ý';
    case 'DRAG_AND_DROP':
      return 'Kéo thả';
    default:
      return '—';
  }
}

export function formatDifficultyLabel(
  difficulty?: QuestionDifficulty | null,
  level?: number | null,
): string {
  const effectiveLevel =
    level ??
    (difficulty === 'RECOGNITION'
      ? 1
      : difficulty === 'COMPREHENSION'
        ? 2
        : difficulty === 'APPLICATION'
          ? 3
          : difficulty === 'HIGH_APPLICATION'
            ? 4
            : null);

  switch (effectiveLevel) {
    case 1:
      return 'Mức 1 · Nhận biết';
    case 2:
      return 'Mức 2 · Thông hiểu';
    case 3:
      return 'Mức 3 · Vận dụng';
    case 4:
      return 'Mức 4 · Vận dụng cao';
    default:
      return '—';
  }
}

export function formatEducationLevel(level?: EducationLevel | null): string {
  switch (level) {
    case 'TIEU_HOC':
      return 'Tiểu học';
    case 'THCS':
      return 'THCS';
    case 'THPT':
      return 'THPT';
    case 'DAI_HOC':
      return 'Đại học';
    case 'CHUNG_CHI':
      return 'Chứng chỉ';
    case 'OTHER':
      return 'Khác';
    default:
      return '—';
  }
}

export function formatFileCategory(category?: string | null): string {
  switch (category) {
    case 'EXAM_DOCUMENT':
      return 'PDF Đề thi';
    case 'OCR_IMAGE':
      return 'Ảnh trích xuất đề';
    case 'MEDIA_IMAGE':
      return 'Ảnh nội dung';
    case 'MEDIA_AUDIO':
      return 'Âm thanh';
    case 'MEDIA_VIDEO':
      return 'Video';
    case 'USER_AVATAR':
      return 'Ảnh đại diện';
    case 'COMMENT_ATTACHMENT':
      return 'Ảnh bình luận';
    case 'ATTACHMENT':
      return 'Tài liệu';
    case 'EXPORT_FILE':
      return 'Tệp xuất';
    case 'LESSON_MATERIAL':
      return 'Tài liệu bài học';
    case 'SUBMISSION_ATTACHMENT':
      return 'Tệp bài làm';
    default:
      return category ?? '—';
  }
}

export function formatOutboxEventType(type?: OutboxEventType | string | null): string {
  switch (type) {
    case 'OCR_JOB_DISPATCH':
      return 'Gửi tác vụ OCR';
    case 'STORAGE_DELETE_OBJECT':
      return 'Xóa tệp Object Store';
    default:
      return type ?? '—';
  }
}

export function outboxStatusTone(status: OutboxEventStatus): 'warning' | 'blue' | 'success' | 'danger' {
  switch (status) {
    case 'PENDING':
      return 'warning';
    case 'PROCESSING':
      return 'blue';
    case 'PROCESSED':
      return 'success';
    case 'DEAD':
      return 'danger';
  }
}

export function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDurationMs(ms?: number | null): string {
  if (ms === undefined || ms === null) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function formatInitials(fullName?: string | null): string {
  if (!fullName) return 'U';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}
