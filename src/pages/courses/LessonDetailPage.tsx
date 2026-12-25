import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Film,
  Lock,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { classroomsApi } from '@/api/classrooms.api';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { examSessionsApi } from '@/api/examSessions.api';
import { filesApi } from '@/api/files.api';
import { lessonsApi } from '@/api/lessons.api';
import { StartPracticeModal } from '@/components/attempts/StartPracticeModal';
import {
  ContentBlocksEditor,
  sanitizeContentBlocks,
} from '@/components/content/ContentBlocksEditor';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateTime, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { AppApiError } from '@/types/api';
import type { ContentBlock } from '@/types/content';
import type {
  LessonItemResponse,
  LessonItemType,
  LessonStatus,
} from '@/types/course';

function itemTypeLabel(type: LessonItemType): string {
  switch (type) {
    case 'RICH_CONTENT':
      return 'Bài giảng';
    case 'VIDEO':
      return 'Video';
    case 'DOCUMENT':
      return 'Tài liệu';
    case 'PRACTICE_EXAM':
      return 'Đề luyện tập';
    case 'EXAM_SESSION':
      return 'Kỳ thi';
  }
}

export function LessonDetailPage() {
  const { lessonId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LessonItemResponse | null>(
    null,
  );
  const [itemType, setItemType] = useState<LessonItemType>('RICH_CONTENT');
  const [itemTitle, setItemTitle] = useState('');
  const [itemRequired, setItemRequired] = useState(true);
  const [itemBlocks, setItemBlocks] = useState<ContentBlock[]>([]);
  const [itemFileId, setItemFileId] = useState('');
  const [itemExamId, setItemExamId] = useState('');
  const [itemExamSessionId, setItemExamSessionId] = useState('');
  const [practiceDuration, setPracticeDuration] = useState('');
  const [practiceInstantFeedback, setPracticeInstantFeedback] = useState(true);
  const [practiceShuffleQ, setPracticeShuffleQ] = useState(false);
  const [practiceShuffleO, setPracticeShuffleO] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  const [deletingItem, setDeletingItem] = useState<LessonItemResponse | null>(
    null,
  );
  const [practiceItem, setPracticeItem] = useState<LessonItemResponse | null>(
    null,
  );
  const [busyDelete, setBusyDelete] = useState(false);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [reorderingItem, setReorderingItem] = useState(false);

  useEffect(() => {
    setItemModalOpen(false);
    setEditingItem(null);
    setDeletingItem(null);
    setPracticeItem(null);
    setItemFileId('');
  }, [lessonId]);

  const lessonQuery = useQuery({
    queryKey: ['lesson', lessonId],
    queryFn: () => lessonsApi.getLesson(lessonId),
    enabled: Boolean(lessonId),
    retry: (count, err) => {
      const apiErr = err as AppApiError;
      if (apiErr?.code === 'LESSON_LOCKED' || apiErr?.status === 403) {
        return false;
      }
      return count < 1;
    },
  });

  const lesson = lessonQuery.data;

  const courseQuery = useQuery({
    queryKey: ['course', lesson?.courseId],
    queryFn: () => coursesApi.getCourse(lesson!.courseId),
    enabled: Boolean(lesson?.courseId),
  });

  const classroomQuery = useQuery({
    queryKey: ['classroom', courseQuery.data?.classroomId],
    queryFn: () => classroomsApi.getClassroom(courseQuery.data!.classroomId),
    enabled: Boolean(courseQuery.data?.classroomId),
  });

  const canManage = Boolean(
    user?.role === 'ADMIN' ||
      classroomQuery.data?.myRole === 'OWNER' ||
      classroomQuery.data?.myRole === 'CO_TEACHER',
  );

  const publishedExamsQuery = useQuery({
    queryKey: ['exams', 'published-picker'],
    queryFn: () =>
      examsApi.searchExams({ status: 'PUBLISHED', page: 0, size: 50 }),
    enabled: itemModalOpen && itemType === 'PRACTICE_EXAM',
  });

  const mediaFilesQuery = useQuery({
    queryKey: ['files', 'lesson-picker', itemType],
    queryFn: () =>
      filesApi.searchFiles({
        category: itemType === 'VIDEO' ? 'MEDIA_VIDEO' : 'LESSON_MATERIAL',
        status: 'ACTIVE',
        page: 0,
        size: 50,
      }),
    enabled:
      itemModalOpen && (itemType === 'VIDEO' || itemType === 'DOCUMENT'),
  });

  const examSessionsPickerQuery = useQuery({
    queryKey: ['exam-sessions', 'lesson-picker', courseQuery.data?.classroomId],
    queryFn: () =>
      examSessionsApi.searchSessions({
        classroomId: courseQuery.data?.classroomId || undefined,
        page: 0,
        size: 50,
      }),
    enabled: itemModalOpen && itemType === 'EXAM_SESSION',
  });

  const refreshLesson = async () => {
    await queryClient.invalidateQueries({ queryKey: ['lesson', lessonId] });
    if (lesson?.courseId) {
      await queryClient.invalidateQueries({
        queryKey: ['course', lesson.courseId],
      });
    }
  };

  const openAddItem = () => {
    setEditingItem(null);
    setItemType('RICH_CONTENT');
    setItemTitle('');
    setItemRequired(true);
    setItemBlocks([]);
    setItemFileId('');
    setItemExamId('');
    setItemExamSessionId('');
    setPracticeDuration('');
    setPracticeInstantFeedback(true);
    setPracticeShuffleQ(false);
    setPracticeShuffleO(false);
    setItemModalOpen(true);
  };

  const openEditItem = (item: LessonItemResponse) => {
    setEditingItem(item);
    setItemType(item.itemType);
    setItemTitle(item.title);
    setItemRequired(item.required);
    setItemBlocks(item.contentBlocks || []);
    setItemFileId(item.fileId || '');
    setItemExamId(item.examId || '');
    setItemExamSessionId(item.examSessionId || '');
    setPracticeDuration(
      item.practiceConfig?.durationMinutes
        ? String(item.practiceConfig.durationMinutes)
        : '',
    );
    setPracticeInstantFeedback(
      item.practiceConfig?.instantFeedback ?? true,
    );
    setPracticeShuffleQ(item.practiceConfig?.shuffleQuestions ?? false);
    setPracticeShuffleO(item.practiceConfig?.shuffleOptions ?? false);
    setItemModalOpen(true);
  };

  const handleUploadFile = async (file: File) => {
    setUploadingMedia(true);
    try {
      const uploaded =
        itemType === 'VIDEO'
          ? await filesApi.uploadViaPresigned(file, 'MEDIA_VIDEO', 'PRIVATE')
          : await filesApi.uploadFile(file, 'LESSON_MATERIAL', 'PRIVATE');
      setItemFileId(uploaded.id);
      if (!itemTitle.trim()) {
        setItemTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      toast.success(`Đã tải tệp ${uploaded.originalFilename}`);
      await queryClient.invalidateQueries({
        queryKey: ['files', 'lesson-picker', itemType],
      });
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim()) {
      toast.warning('Vui lòng nhập tiêu đề mục nội dung');
      return;
    }
    setSavingItem(true);
    try {
      const cleanBlocks = sanitizeContentBlocks(itemBlocks);
      const payload = {
        itemType,
        title: itemTitle.trim(),
        contentBlocks: cleanBlocks.length > 0 ? cleanBlocks : null,
        fileId:
          itemType === 'VIDEO' || itemType === 'DOCUMENT'
            ? itemFileId || null
            : null,
        examId: itemType === 'PRACTICE_EXAM' ? itemExamId || null : null,
        examSessionId:
          itemType === 'EXAM_SESSION' ? itemExamSessionId.trim() || null : null,
        practiceConfig:
          itemType === 'PRACTICE_EXAM'
            ? {
                durationMinutes: practiceDuration
                  ? Number(practiceDuration)
                  : null,
                instantFeedback: practiceInstantFeedback,
                shuffleQuestions: practiceShuffleQ,
                shuffleOptions: practiceShuffleO,
              }
            : null,
        required: itemRequired,
      };
      if (editingItem) {
        await lessonsApi.updateLessonItem(lessonId, editingItem.id, payload);
        toast.success('Đã cập nhật mục nội dung');
      } else {
        await lessonsApi.addLessonItem(lessonId, payload);
        toast.success('Đã thêm mục nội dung');
      }
      setItemModalOpen(false);
      await refreshLesson();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingItem(false);
    }
  };

  const handleReorderItem = async (index: number, dir: -1 | 1) => {
    if (!lesson || reorderingItem) return;
    const target = index + dir;
    if (target < 0 || target >= lesson.items.length) return;
    const orderedIds = lesson.items.map((i) => i.id);
    const [moved] = orderedIds.splice(index, 1);
    orderedIds.splice(target, 0, moved);
    setReorderingItem(true);
    try {
      await lessonsApi.reorderLessonItems(lessonId, orderedIds);
      await refreshLesson();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setReorderingItem(false);
    }
  };

  const handleToggleComplete = async (item: LessonItemResponse) => {
    setTogglingItemId(item.id);
    try {
      if (item.completed) {
        await lessonsApi.uncompleteLessonItem(lessonId, item.id);
      } else {
        await lessonsApi.completeLessonItem(lessonId, item.id);
      }
      await refreshLesson();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setTogglingItemId(null);
    }
  };

  const handleStatusToggle = async (next: LessonStatus) => {
    try {
      await lessonsApi.updateLessonStatus(lessonId, next);
      toast.success('Đã cập nhật trạng thái bài học');
      await refreshLesson();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleDeleteItem = async () => {
    if (!deletingItem) return;
    setBusyDelete(true);
    try {
      await lessonsApi.deleteLessonItem(lessonId, deletingItem.id);
      setDeletingItem(null);
      toast.success('Đã xóa mục nội dung');
      await refreshLesson();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyDelete(false);
    }
  };

  if (lessonQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (lessonQuery.isError) {
    const apiErr = lessonQuery.error as AppApiError;
    const isLocked = apiErr?.code === 'LESSON_LOCKED';
    return (
      <Card className="p-8 text-center space-y-3">
        {isLocked && (
          <Lock
            className="mx-auto h-10 w-10 text-[#B06000]"
            strokeWidth={1.75}
          />
        )}
        <h2 className="text-[18px] font-semibold text-[#202124]">
          {isLocked ? 'Bài học chưa được mở khóa' : 'Không thể tải bài học'}
        </h2>
        <p className="text-[13px] text-[#5F6368]">{apiErr?.message}</p>
        <Button variant="secondary" onClick={() => navigate(-1)}>
          Quay lại
        </Button>
      </Card>
    );
  }

  if (!lesson) {
    return <EmptyState title="Không tìm thấy bài học" />;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => navigate(`/courses/${lesson.courseId}`)}
            >
              {courseQuery.data?.title || 'Khóa học'}
            </Button>
            <Badge tone={lesson.status === 'PUBLISHED' ? 'success' : 'blue'}>
              {formatStatusLabel(lesson.status)}
            </Badge>
            {(lesson.estimatedMinutes ?? 0) > 0 && (
              <Badge tone="neutral">~{lesson.estimatedMinutes} phút</Badge>
            )}
          </div>
          <h1 className="text-[22px] font-semibold text-[#202124]">
            {lesson.title}
          </h1>
          {lesson.summary && (
            <p className="text-[13px] text-[#5F6368] max-w-[780px]">
              {lesson.summary}
            </p>
          )}
          <div className="flex items-center gap-3 pt-1 max-w-[360px]">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EAED]">
              <div
                className="h-full bg-[#137333] transition-all"
                style={{ width: `${lesson.completionPercent}%` }}
              />
            </div>
            <span className="text-[12px] font-medium tabular-nums text-[#202124]">
              {lesson.completionPercent}% ·{' '}
              {formatStatusLabel(lesson.progressStatus)}
            </span>
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                handleStatusToggle(
                  lesson.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
                )
              }
            >
              {lesson.status === 'PUBLISHED' ? 'Ẩn về nháp' : 'Xuất bản bài học'}
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              onClick={openAddItem}
            >
              Thêm nội dung
            </Button>
          </div>
        )}
      </div>

      {/* Items */}
      {lesson.items.length === 0 ? (
        <Card className="p-6">
          <EmptyState title="Bài học chưa có nội dung nào" />
        </Card>
      ) : (
        <div className="space-y-4">
          {lesson.items.map((item, idx) => (
            <Card key={item.id} className="overflow-hidden">
              <CardHeader
                title={`${idx + 1}. ${item.title}`}
                action={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="blue">{itemTypeLabel(item.itemType)}</Badge>
                    {item.required && <Badge tone="neutral">Bắt buộc</Badge>}
                    <Button
                      size="sm"
                      variant={item.completed ? 'soft' : 'secondary'}
                      loading={togglingItemId === item.id}
                      icon={
                        item.completed ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-[#137333]"
                            strokeWidth={2}
                          />
                        ) : (
                          <Circle className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )
                      }
                      onClick={() => handleToggleComplete(item)}
                    >
                      {item.completed ? 'Đã hoàn thành' : 'Đánh dấu xong'}
                    </Button>
                    {canManage && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          disabled={idx === 0 || reorderingItem}
                          onClick={() => handleReorderItem(idx, -1)}
                          icon={<ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          disabled={idx === lesson.items.length - 1 || reorderingItem}
                          onClick={() => handleReorderItem(idx, 1)}
                          icon={<ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          onClick={() => openEditItem(item)}
                          icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                          onClick={() => setDeletingItem(item)}
                          icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                      </>
                    )}
                  </div>
                }
              />

              <div className="p-4 space-y-3">
                {item.itemType === 'VIDEO' && item.fileResolvedUrl && (
                  <video
                    controls
                    src={item.fileResolvedUrl}
                    className="w-full max-h-[480px] rounded-[6px] bg-black"
                  />
                )}

                {item.itemType === 'DOCUMENT' && item.fileResolvedUrl && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] px-3.5 py-2.5">
                      <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[#202124]">
                        <FileText className="h-4 w-4 text-[#1A73E8]" strokeWidth={1.75} />
                        Tài liệu đính kèm
                      </div>
                      <a
                        href={item.fileResolvedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1A73E8] hover:underline"
                      >
                        Mở / Tải xuống
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </a>
                    </div>
                  </div>
                )}

                {item.itemType === 'PRACTICE_EXAM' && item.examBrief && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#AECBFA] bg-[#E8F0FE]/40 p-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="neutral" className="font-mono">
                          ID {item.examBrief.numericId}
                        </Badge>
                        <span className="text-[14px] font-semibold text-[#202124]">
                          {item.examBrief.title}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#5F6368]">
                        {item.examBrief.totalQuestions} câu
                        {item.examBrief.durationMinutes
                          ? ` · ${item.examBrief.durationMinutes} phút`
                          : ''}
                        {item.examBrief.totalPoints !== null
                          ? ` · ${item.examBrief.totalPoints} điểm`
                          : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<Play className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        onClick={() => setPracticeItem(item)}
                      >
                        Luyện tập ngay
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        onClick={() => navigate(`/exams/${item.examId}`)}
                      >
                        Xem đề
                      </Button>
                    </div>
                  </div>
                )}

                {item.itemType === 'EXAM_SESSION' && item.examSessionBrief && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#CEEAD6] bg-[#E6F4EA]/50 p-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="neutral" className="font-mono">
                          ID {item.examSessionBrief.numericId}
                        </Badge>
                        <span className="text-[14px] font-semibold text-[#202124]">
                          {item.examSessionBrief.title}
                        </span>
                        <Badge tone="success">
                          {formatStatusLabel(item.examSessionBrief.status)}
                        </Badge>
                      </div>
                      <p className="text-[12px] text-[#5F6368]">
                        {item.examSessionBrief.durationMinutes} phút · Tối đa{' '}
                        {item.examSessionBrief.maxAttempts === 0
                          ? 'không giới hạn'
                          : item.examSessionBrief.maxAttempts}{' '}
                        lượt
                        {item.examSessionBrief.openAt
                          ? ` · Mở: ${formatDateTime(item.examSessionBrief.openAt)}`
                          : ''}
                        {item.examSessionBrief.closeAt
                          ? ` · Đóng: ${formatDateTime(item.examSessionBrief.closeAt)}`
                          : ''}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Play className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      onClick={() =>
                        navigate(`/exam-sessions/${item.examSessionId}`)
                      }
                    >
                      Vào kỳ thi
                    </Button>
                  </div>
                )}

                {item.contentBlocks && item.contentBlocks.length > 0 && (
                  <ContentBlocksRenderer blocks={item.contentBlocks} />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit item modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? 'Cập nhật mục nội dung' : 'Thêm mục nội dung'}
        className="max-w-[760px]"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Loại nội dung"
              value={itemType}
              onChange={(e) => {
                setItemType(e.target.value as LessonItemType);
                setItemFileId('');
              }}
            >
              <option value="RICH_CONTENT">Bài giảng (Rich Content)</option>
              <option value="VIDEO">Video bài giảng</option>
              <option value="DOCUMENT">Tài liệu (PDF/Office/Ảnh)</option>
              <option value="PRACTICE_EXAM">Đề luyện tập</option>
              <option value="EXAM_SESSION">Kỳ thi chính thức</option>
            </Select>
            <div className="sm:col-span-2">
              <Input
                label="Tiêu đề mục"
                required
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] text-[#202124]">
            <input
              type="checkbox"
              checked={itemRequired}
              onChange={(e) => setItemRequired(e.target.checked)}
            />
            Bắt buộc hoàn thành để tính tiến độ bài học
          </label>

          {(itemType === 'VIDEO' || itemType === 'DOCUMENT') && (
            <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[200px]">
                  <Select
                    label={
                      itemType === 'VIDEO'
                        ? 'Chọn video đã tải lên'
                        : 'Chọn tài liệu bài học'
                    }
                    value={itemFileId}
                    onChange={(e) => setItemFileId(e.target.value)}
                  >
                    <option value="">Chọn tệp...</option>
                    {(mediaFilesQuery.data?.items ?? []).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.originalFilename}
                      </option>
                    ))}
                  </Select>
                </div>
                <label className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#DADCE0] bg-white px-3 text-[13px] font-medium text-[#202124] hover:bg-[#F1F3F4] cursor-pointer">
                  {uploadingMedia ? (
                    'Đang tải...'
                  ) : itemType === 'VIDEO' ? (
                    <>
                      <Film className="h-4 w-4" strokeWidth={1.75} />
                      Tải video mới
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" strokeWidth={1.75} />
                      Tải tài liệu mới
                    </>
                  )}
                  <input
                    type="file"
                    className="hidden"
                    disabled={uploadingMedia}
                    accept={
                      itemType === 'VIDEO'
                        ? 'video/*'
                        : '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,image/*'
                    }
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadFile(file);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {itemType === 'PRACTICE_EXAM' && (
            <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-3">
              <Select
                label="Chọn đề thi đã xuất bản"
                required
                value={itemExamId}
                onChange={(e) => setItemExamId(e.target.value)}
              >
                <option value="">Chọn đề thi...</option>
                {(publishedExamsQuery.data?.items ?? []).map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    ID {ex.numericId} · {ex.title}
                  </option>
                ))}
              </Select>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Thời lượng luyện tập (phút)"
                  type="number"
                  min="1"
                  value={practiceDuration}
                  onChange={(e) => setPracticeDuration(e.target.value)}
                  placeholder="Không giới hạn"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#202124]">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={practiceInstantFeedback}
                    onChange={(e) =>
                      setPracticeInstantFeedback(e.target.checked)
                    }
                  />
                  Cho phép kiểm tra tức thì
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={practiceShuffleQ}
                    onChange={(e) => setPracticeShuffleQ(e.target.checked)}
                  />
                  Trộn câu hỏi
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={practiceShuffleO}
                    onChange={(e) => setPracticeShuffleO(e.target.checked)}
                  />
                  Trộn đáp án
                </label>
              </div>
            </div>
          )}

          {itemType === 'EXAM_SESSION' && (
            <Select
              label="Chọn kỳ thi của lớp"
              required
              value={itemExamSessionId}
              onChange={(e) => setItemExamSessionId(e.target.value)}
            >
              <option value="">Chọn kỳ thi...</option>
              {(examSessionsPickerQuery.data?.items ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  ID {s.numericId} · {s.title} ({formatStatusLabel(s.status)})
                </option>
              ))}
            </Select>
          )}

          <ContentBlocksEditor
            label={
              itemType === 'RICH_CONTENT'
                ? 'Nội dung bài giảng'
                : 'Ghi chú / mô tả kèm theo (tùy chọn)'
            }
            value={itemBlocks}
            onChange={setItemBlocks}
          />

          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setItemModalOpen(false)}
              disabled={savingItem}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingItem}>
              Lưu nội dung
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleDeleteItem}
        title="Xóa mục nội dung"
        message={`Xóa mục "${deletingItem?.title}" khỏi bài học?`}
        confirmLabel="Xóa"
        loading={busyDelete}
      />

      {practiceItem && practiceItem.examId && (
        <StartPracticeModal
          open={Boolean(practiceItem)}
          onClose={() => setPracticeItem(null)}
          examId={practiceItem.examId}
          examTitle={practiceItem.examBrief?.title || practiceItem.title}
          classroomId={courseQuery.data?.classroomId || null}
          courseId={lesson.courseId}
          lessonId={lesson.id}
          defaultConfig={practiceItem.practiceConfig}
        />
      )}
    </div>
  );
}
