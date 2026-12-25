import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  Copy,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { classroomsApi } from '@/api/classrooms.api';
import { coursesApi } from '@/api/courses.api';
import { lessonsApi } from '@/api/lessons.api';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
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
import { Textarea } from '@/components/ui/Textarea';
import { formatDateTime, formatStatusLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type {
  ChapterWithLessonsResponse,
  CourseStatus,
  LessonStatus,
  LessonSummaryInTreeResponse,
} from '@/types/course';

function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'PUBLISHED':
    case 'COMPLETED':
      return 'success';
    case 'DRAFT':
    case 'IN_PROGRESS':
      return 'blue';
    case 'ARCHIVED':
    case 'NOT_STARTED':
      return 'neutral';
    default:
      return 'neutral';
  }
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CourseDetailPage() {
  const { courseId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [tab, setTab] = useState<'curriculum' | 'progress'>('curriculum');

  // Edit course
  const [editCourseOpen, setEditCourseOpen] = useState(false);
  const [courseForm, setCourseForm] = useState({ title: '', description: '' });
  const [savingCourse, setSavingCourse] = useState(false);

  // Clone course
  const [cloneOpen, setCloneOpen] = useState(false);
  const [cloneTargetClassId, setCloneTargetClassId] = useState('');
  const [cloneTitle, setCloneTitle] = useState('');
  const [cloneCopyPublished, setCloneCopyPublished] = useState(false);
  const [cloningCourse, setCloningCourse] = useState(false);

  // Chapter modal
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] =
    useState<ChapterWithLessonsResponse | null>(null);
  const [chapterForm, setChapterForm] = useState({ title: '', description: '' });
  const [savingChapter, setSavingChapter] = useState(false);

  // Lesson modal
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [lessonChapterId, setLessonChapterId] = useState('');
  const [editingLesson, setEditingLesson] =
    useState<LessonSummaryInTreeResponse | null>(null);
  const [lessonForm, setLessonForm] = useState({
    title: '',
    summary: '',
    estimatedMinutes: '',
    previousLessonId: '',
    openAt: '',
  });
  const [savingLesson, setSavingLesson] = useState(false);

  // Deletes
  const [deleteCourseOpen, setDeleteCourseOpen] = useState(false);
  const [deletingChapter, setDeletingChapter] =
    useState<ChapterWithLessonsResponse | null>(null);
  const [deletingLesson, setDeletingLesson] =
    useState<LessonSummaryInTreeResponse | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [reorderingChapter, setReorderingChapter] = useState(false);
  const [reorderingLesson, setReorderingLesson] = useState(false);

  const courseQuery = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => coursesApi.getCourse(courseId),
    enabled: Boolean(courseId),
  });

  const course = courseQuery.data;

  const classroomQuery = useQuery({
    queryKey: ['classroom', course?.classroomId],
    queryFn: () => classroomsApi.getClassroom(course!.classroomId),
    enabled: Boolean(course?.classroomId),
  });

  const canManage = Boolean(
    user?.role === 'ADMIN' ||
      classroomQuery.data?.myRole === 'OWNER' ||
      classroomQuery.data?.myRole === 'CO_TEACHER',
  );

  useEffect(() => {
    if (course && !classroomQuery.isLoading && !canManage && tab === 'progress') {
      setTab('curriculum');
    }
  }, [course, classroomQuery.isLoading, canManage, tab]);

  const progressQuery = useQuery({
    queryKey: ['course', courseId, 'progress'],
    queryFn: () => coursesApi.getCourseProgress(courseId),
    enabled: Boolean(courseId && canManage && tab === 'progress'),
  });

  const targetClassesQuery = useQuery({
    queryKey: ['classrooms', 'clone-targets'],
    queryFn: () => classroomsApi.searchClassrooms({ page: 0, size: 50 }),
    enabled: cloneOpen,
  });

  const allLessonsFlat = useMemo(() => {
    const list: Array<{ id: string; label: string }> = [];
    for (const ch of course?.chapters ?? []) {
      for (const l of ch.lessons) {
        list.push({ id: l.id, label: `${ch.title} › ${l.title}` });
      }
    }
    return list;
  }, [course]);

  const refreshCourse = async () => {
    await queryClient.invalidateQueries({ queryKey: ['course', courseId] });
    if (course?.classroomId) {
      await queryClient.invalidateQueries({
        queryKey: ['classroom', course.classroomId, 'courses'],
      });
    }
  };

  const openEditCourse = () => {
    if (!course) return;
    setCourseForm({
      title: course.title,
      description: course.description || '',
    });
    setEditCourseOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title.trim()) return;
    setSavingCourse(true);
    try {
      await coursesApi.updateCourse(courseId, {
        title: courseForm.title.trim(),
        description: courseForm.description.trim() || null,
      });
      setEditCourseOpen(false);
      toast.success('Đã cập nhật khóa học');
      await refreshCourse();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleCourseStatus = async (status: CourseStatus) => {
    try {
      await coursesApi.updateCourseStatus(courseId, status);
      toast.success('Đã cập nhật trạng thái khóa học');
      await refreshCourse();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleCloneCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneTargetClassId) return;
    setCloningCourse(true);
    try {
      const cloned = await coursesApi.cloneCourse(courseId, {
        targetClassroomId: cloneTargetClassId,
        newTitle: cloneTitle.trim() || null,
        copyPublishedStatus: cloneCopyPublished,
      });
      setCloneOpen(false);
      toast.success(`Đã nhân bản thành khóa học ID ${cloned.numericId}`);
      navigate(`/courses/${cloned.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCloningCourse(false);
    }
  };

  const handleSaveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterForm.title.trim()) return;
    setSavingChapter(true);
    try {
      if (editingChapter) {
        await coursesApi.updateChapter(courseId, editingChapter.id, {
          title: chapterForm.title.trim(),
          description: chapterForm.description.trim() || null,
        });
        toast.success('Đã cập nhật chương');
      } else {
        await coursesApi.addChapter(courseId, {
          title: chapterForm.title.trim(),
          description: chapterForm.description.trim() || null,
        });
        toast.success('Đã thêm chương mới');
      }
      setChapterModalOpen(false);
      await refreshCourse();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingChapter(false);
    }
  };

  useEffect(() => {
    setTab('curriculum');
    setEditCourseOpen(false);
    setCloneOpen(false);
    setChapterModalOpen(false);
    setEditingChapter(null);
    setLessonModalOpen(false);
    setEditingLesson(null);
    setDeleteCourseOpen(false);
    setDeletingChapter(null);
    setDeletingLesson(null);
  }, [courseId]);

  const handleReorderChapter = async (index: number, dir: -1 | 1) => {
    if (!course || reorderingChapter) return;
    const target = index + dir;
    if (target < 0 || target >= course.chapters.length) return;
    const orderedIds = course.chapters.map((c) => c.id);
    const [moved] = orderedIds.splice(index, 1);
    orderedIds.splice(target, 0, moved);
    setReorderingChapter(true);
    try {
      await coursesApi.reorderChapters(courseId, orderedIds);
      await refreshCourse();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setReorderingChapter(false);
    }
  };

  const openAddLesson = (chapterId: string) => {
    setEditingLesson(null);
    setLessonChapterId(chapterId);
    setLessonForm({
      title: '',
      summary: '',
      estimatedMinutes: '',
      previousLessonId: '',
      openAt: '',
    });
    setLessonModalOpen(true);
  };

  const openEditLesson = (lesson: LessonSummaryInTreeResponse) => {
    setEditingLesson(lesson);
    setLessonChapterId(lesson.chapterId);
    setLessonForm({
      title: lesson.title,
      summary: lesson.summary || '',
      estimatedMinutes: lesson.estimatedMinutes
        ? String(lesson.estimatedMinutes)
        : '',
      previousLessonId: lesson.unlockRule?.previousLessonId || '',
      openAt: toDatetimeLocal(lesson.unlockRule?.openAt),
    });
    setLessonModalOpen(true);
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonForm.title.trim()) return;
    setSavingLesson(true);
    try {
      const unlockRule =
        lessonForm.previousLessonId || lessonForm.openAt
          ? {
              previousLessonId: lessonForm.previousLessonId || null,
              openAt: lessonForm.openAt
                ? new Date(lessonForm.openAt).toISOString()
                : null,
            }
          : null;
      const payload = {
        title: lessonForm.title.trim(),
        summary: lessonForm.summary.trim() || null,
        estimatedMinutes: lessonForm.estimatedMinutes
          ? Number(lessonForm.estimatedMinutes)
          : null,
        unlockRule,
      };
      if (editingLesson) {
        await lessonsApi.updateLesson(editingLesson.id, payload);
        toast.success('Đã cập nhật bài học');
      } else {
        await lessonsApi.createLesson(courseId, lessonChapterId, payload);
        toast.success('Đã tạo bài học mới');
      }
      setLessonModalOpen(false);
      await refreshCourse();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingLesson(false);
    }
  };

  const handleLessonStatus = async (lessonId: string, status: LessonStatus) => {
    try {
      await lessonsApi.updateLessonStatus(lessonId, status);
      toast.success('Đã đổi trạng thái bài học');
      await refreshCourse();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleReorderLesson = async (
    chapter: ChapterWithLessonsResponse,
    index: number,
    dir: -1 | 1,
  ) => {
    if (reorderingLesson) return;
    const target = index + dir;
    if (target < 0 || target >= chapter.lessons.length) return;
    const orderedIds = chapter.lessons.map((l) => l.id);
    const [moved] = orderedIds.splice(index, 1);
    orderedIds.splice(target, 0, moved);
    setReorderingLesson(true);
    try {
      await lessonsApi.reorderLessons(courseId, chapter.id, orderedIds);
      await refreshCourse();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setReorderingLesson(false);
    }
  };

  const handleConfirmDelete = async () => {
    setBusyDelete(true);
    try {
      if (deleteCourseOpen && course) {
        await coursesApi.deleteCourse(courseId);
        toast.success('Đã xóa khóa học');
        navigate(`/classrooms/${course.classroomId}`, { replace: true });
        return;
      }
      if (deletingChapter) {
        await coursesApi.deleteChapter(courseId, deletingChapter.id);
        setDeletingChapter(null);
        toast.success('Đã xóa chương');
        await refreshCourse();
      } else if (deletingLesson) {
        await lessonsApi.deleteLesson(deletingLesson.id);
        setDeletingLesson(null);
        toast.success('Đã xóa bài học');
        await refreshCourse();
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusyDelete(false);
    }
  };

  if (courseQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (courseQuery.isError) {
    return (
      <QueryErrorState
        error={courseQuery.error}
        onRetry={() => void courseQuery.refetch()}
      />
    );
  }

  if (!course) {
    return <EmptyState title="Không tìm thấy khóa học" />;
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
              onClick={() => navigate(`/classrooms/${course.classroomId}`)}
            >
              {classroomQuery.data?.name || 'Lớp học'}
            </Button>
            <Badge tone="neutral" className="font-mono">
              ID {course.numericId}
            </Badge>
            <Badge tone={statusTone(course.status)}>
              {formatStatusLabel(course.status)}
            </Badge>
          </div>
          <h1 className="text-[22px] font-semibold text-[#202124]">
            {course.title}
          </h1>
          {course.description && (
            <p className="text-[13px] text-[#5F6368] max-w-[780px]">
              {course.description}
            </p>
          )}
          <div className="flex items-center gap-3 pt-1 max-w-[380px]">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EAED]">
              <div
                className="h-full bg-[#1A73E8] transition-all"
                style={{ width: `${course.progressPercent}%` }}
              />
            </div>
            <span className="text-[12px] font-medium tabular-nums text-[#202124]">
              {course.completedLessons}/{course.totalLessons} bài (
              {course.progressPercent}%)
            </span>
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              containerClassName="w-36"
              value={course.status}
              onChange={(e) =>
                handleCourseStatus(e.target.value as CourseStatus)
              }
              className="h-9 text-[13px]"
            >
              <option value="DRAFT">Bản nháp</option>
              <option value="PUBLISHED">Đã xuất bản</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </Select>
            <Button
              variant="secondary"
              icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />}
              onClick={openEditCourse}
            >
              Sửa
            </Button>
            <Button
              variant="secondary"
              icon={<Copy className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => {
                setCloneTargetClassId(course.classroomId);
                setCloneTitle(`${course.title} (Bản sao)`);
                setCloneCopyPublished(false);
                setCloneOpen(true);
              }}
            >
              Nhân bản
            </Button>
            <Button
              variant="secondary"
              className="text-[#C5221F] hover:bg-[#FCE8E6]"
              icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => setDeleteCourseOpen(true)}
            >
              Xóa
            </Button>
          </div>
        )}
      </div>

      {/* Tabs */}
      {canManage && (
        <div className="flex items-center gap-1 border-b border-[#DADCE0]">
          <button
            type="button"
            onClick={() => setTab('curriculum')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
              tab === 'curriculum'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <BookOpen className="h-4 w-4" strokeWidth={1.75} />
            Chương trình học
          </button>
          <button
            type="button"
            onClick={() => setTab('progress')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-medium cursor-pointer ${
              tab === 'progress'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
            Tiến độ lớp học
          </button>
        </div>
      )}

      {/* Curriculum Tab */}
      {tab === 'curriculum' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <Button
                variant="primary"
                icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => {
                  setEditingChapter(null);
                  setChapterForm({ title: '', description: '' });
                  setChapterModalOpen(true);
                }}
              >
                Thêm chương
              </Button>
            </div>
          )}

          {course.chapters.length === 0 ? (
            <Card className="p-6">
              <EmptyState title="Khóa học chưa có chương nào" />
            </Card>
          ) : (
            course.chapters.map((chapter, chIdx) => (
              <Card key={chapter.id} className="overflow-hidden">
                <CardHeader
                  title={`Chương ${chIdx + 1}: ${chapter.title}`}
                  action={
                    canManage && (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          disabled={chIdx === 0 || reorderingChapter}
                          onClick={() => handleReorderChapter(chIdx, -1)}
                          icon={<ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          disabled={chIdx === course.chapters.length - 1 || reorderingChapter}
                          onClick={() => handleReorderChapter(chIdx, 1)}
                          icon={<ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          onClick={() => {
                            setEditingChapter(chapter);
                            setChapterForm({
                              title: chapter.title,
                              description: chapter.description || '',
                            });
                            setChapterModalOpen(true);
                          }}
                          icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                          onClick={() => setDeletingChapter(chapter)}
                          icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                        />
                        <Button
                          size="sm"
                          variant="soft"
                          icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          onClick={() => openAddLesson(chapter.id)}
                        >
                          Bài học
                        </Button>
                      </div>
                    )
                  }
                />
                {chapter.description && (
                  <p className="px-4 py-2 text-[12px] text-[#5F6368] bg-[#F8F9FA] border-b border-[#DADCE0]">
                    {chapter.description}
                  </p>
                )}

                {chapter.lessons.length === 0 ? (
                  <div className="p-4 text-[13px] text-[#5F6368]">
                    Chưa có bài học nào trong chương này.
                  </div>
                ) : (
                  <div className="divide-y divide-[#DADCE0]">
                    {chapter.lessons.map((lesson, lIdx) => (
                      <div
                        key={lesson.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[#F8F9FA]"
                      >
                        <div
                          className="min-w-0 flex-1 space-y-1 cursor-pointer"
                          onClick={() => {
                            if (lesson.locked && !canManage) {
                              toast.warning(
                                lesson.lockReason || 'Bài học đang bị khóa',
                              );
                              return;
                            }
                            navigate(`/lessons/${lesson.id}`);
                          }}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            {lesson.locked && (
                              <Lock
                                className="h-3.5 w-3.5 text-[#B06000]"
                                strokeWidth={2}
                              />
                            )}
                            <span className="font-medium text-[14px] text-[#202124]">
                              {lIdx + 1}. {lesson.title}
                            </span>
                            <Badge tone={statusTone(lesson.status)}>
                              {formatStatusLabel(lesson.status)}
                            </Badge>
                            {lesson.progressStatus !== 'NOT_STARTED' && (
                              <Badge tone={statusTone(lesson.progressStatus)}>
                                {formatStatusLabel(lesson.progressStatus)} ·{' '}
                                {lesson.completionPercent}%
                              </Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5F6368]">
                            <span>{lesson.itemCount} mục nội dung</span>
                            {(lesson.estimatedMinutes ?? 0) > 0 && (
                              <span>· ~{lesson.estimatedMinutes} phút</span>
                            )}
                            {lesson.locked && lesson.lockReason && (
                              <span className="text-[#B06000]">
                                · {lesson.lockReason}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          {canManage && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2"
                                disabled={lIdx === 0 || reorderingLesson}
                                onClick={() =>
                                  handleReorderLesson(chapter, lIdx, -1)
                                }
                                icon={<ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              />
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2"
                                disabled={lIdx === chapter.lessons.length - 1 || reorderingLesson}
                                onClick={() =>
                                  handleReorderLesson(chapter, lIdx, 1)
                                }
                                icon={<ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              />
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  handleLessonStatus(
                                    lesson.id,
                                    lesson.status === 'PUBLISHED'
                                      ? 'DRAFT'
                                      : 'PUBLISHED',
                                  )
                                }
                              >
                                {lesson.status === 'PUBLISHED'
                                  ? 'Ẩn về nháp'
                                  : 'Xuất bản'}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2"
                                onClick={() => openEditLesson(lesson)}
                                icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              />
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2 text-[#C5221F] hover:bg-[#FCE8E6]"
                                onClick={() => setDeletingLesson(lesson)}
                                icon={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                              />
                            </>
                          )}
                          <Button
                            size="sm"
                            variant="soft"
                            disabled={lesson.locked && !canManage}
                            onClick={() => navigate(`/lessons/${lesson.id}`)}
                          >
                            {canManage ? 'Mở' : 'Học bài'}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {/* Progress Overview Tab (Teachers/Admins) */}
      {tab === 'progress' && canManage && (
        <div className="space-y-4">
          {progressQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : progressQuery.isError ? (
            <Card className="p-4">
              <QueryErrorState
                error={progressQuery.error}
                onRetry={() => void progressQuery.refetch()}
              />
            </Card>
          ) : !progressQuery.data ? (
            <EmptyState title="Chưa có dữ liệu tiến độ" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Card className="p-4">
                  <div className="text-[12px] text-[#5F6368]">
                    Bài học đã xuất bản
                  </div>
                  <div className="mt-1 text-[22px] font-semibold tabular-nums">
                    {progressQuery.data.totalPublishedLessons}
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="text-[12px] text-[#5F6368]">
                    Học sinh đang học
                  </div>
                  <div className="mt-1 text-[22px] font-semibold tabular-nums">
                    {progressQuery.data.totalActiveStudents}
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="text-[12px] text-[#5F6368]">
                    Tiến độ trung bình
                  </div>
                  <div className="mt-1 text-[22px] font-semibold tabular-nums text-[#1A73E8]">
                    {Math.round(progressQuery.data.averageProgressPercent)}%
                  </div>
                </Card>
              </div>

              <Card className="overflow-hidden">
                {progressQuery.data.students.length === 0 ? (
                  <EmptyState title="Chưa có học sinh trong lớp" />
                ) : (
                  <TableContainer>
                    <TableHead>
                      <tr>
                        <TableHeaderCell>Học sinh</TableHeaderCell>
                        <TableHeaderCell>Email</TableHeaderCell>
                        <TableHeaderCell>Hoàn thành</TableHeaderCell>
                        <TableHeaderCell>Tiến độ</TableHeaderCell>
                        <TableHeaderCell>Truy cập gần nhất</TableHeaderCell>
                      </tr>
                    </TableHead>
                    <tbody>
                      {progressQuery.data.students.map((st) => (
                        <TableRow key={st.studentId}>
                          <TableCell>
                            <div className="font-medium text-[#202124]">
                              {st.fullName}
                            </div>
                            <div className="font-mono text-[11px] text-[#5F6368]">
                              @{st.username}
                            </div>
                          </TableCell>
                          <TableCell className="text-[#5F6368]">
                            {st.email}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {st.completedLessons} / {st.totalPublishedLessons} bài
                          </TableCell>
                          <TableCell className="min-w-[160px]">
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EAED]">
                                <div
                                  className="h-full bg-[#1A73E8]"
                                  style={{ width: `${st.averagePercent}%` }}
                                />
                              </div>
                              <span className="text-[12px] tabular-nums w-9 text-right">
                                {st.averagePercent}%
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-[12px] text-[#5F6368] whitespace-nowrap">
                            {formatDateTime(st.lastAccessedAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </tbody>
                  </TableContainer>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* Edit course modal */}
      <Modal
        open={editCourseOpen}
        onClose={() => setEditCourseOpen(false)}
        title="Cập nhật khóa học"
      >
        <form onSubmit={handleSaveCourse} className="space-y-3.5">
          <Input
            label="Tên khóa học"
            required
            value={courseForm.title}
            onChange={(e) =>
              setCourseForm({ ...courseForm, title: e.target.value })
            }
          />
          <Textarea
            label="Mô tả khóa học"
            rows={3}
            value={courseForm.description}
            onChange={(e) =>
              setCourseForm({ ...courseForm, description: e.target.value })
            }
          />
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setEditCourseOpen(false)}
              disabled={savingCourse}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingCourse}>
              Lưu
            </Button>
          </div>
        </form>
      </Modal>

      {/* Clone course modal */}
      <Modal
        open={cloneOpen}
        onClose={() => setCloneOpen(false)}
        title="Nhân bản khóa học sang lớp khác"
      >
        <form onSubmit={handleCloneCourse} className="space-y-3.5">
          <Select
            label="Lớp học đích"
            required
            value={cloneTargetClassId}
            onChange={(e) => setCloneTargetClassId(e.target.value)}
          >
            <option value="">Chọn lớp học đích</option>
            {(targetClassesQuery.data?.items ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                ID {c.numericId} · {c.name}
              </option>
            ))}
          </Select>
          <Input
            label="Tên khóa học mới"
            value={cloneTitle}
            onChange={(e) => setCloneTitle(e.target.value)}
          />
          <label className="inline-flex items-center gap-2 text-[13px] text-[#202124]">
            <input
              type="checkbox"
              checked={cloneCopyPublished}
              onChange={(e) => setCloneCopyPublished(e.target.checked)}
            />
            Giữ nguyên trạng thái đã xuất bản
          </label>
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setCloneOpen(false)}
              disabled={cloningCourse}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={cloningCourse}>
              Nhân bản
            </Button>
          </div>
        </form>
      </Modal>

      {/* Chapter modal */}
      <Modal
        open={chapterModalOpen}
        onClose={() => setChapterModalOpen(false)}
        title={editingChapter ? 'Cập nhật chương' : 'Thêm chương mới'}
      >
        <form onSubmit={handleSaveChapter} className="space-y-3.5">
          <Input
            label="Tên chương"
            required
            value={chapterForm.title}
            onChange={(e) =>
              setChapterForm({ ...chapterForm, title: e.target.value })
            }
          />
          <Textarea
            label="Mô tả ngắn"
            rows={2}
            value={chapterForm.description}
            onChange={(e) =>
              setChapterForm({ ...chapterForm, description: e.target.value })
            }
          />
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setChapterModalOpen(false)}
              disabled={savingChapter}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingChapter}>
              Lưu
            </Button>
          </div>
        </form>
      </Modal>

      {/* Lesson modal */}
      <Modal
        open={lessonModalOpen}
        onClose={() => setLessonModalOpen(false)}
        title={editingLesson ? 'Cập nhật bài học' : 'Thêm bài học mới'}
      >
        <form onSubmit={handleSaveLesson} className="space-y-3.5">
          <Input
            label="Tên bài học"
            required
            value={lessonForm.title}
            onChange={(e) =>
              setLessonForm({ ...lessonForm, title: e.target.value })
            }
          />
          <Textarea
            label="Tóm tắt bài học"
            rows={2}
            value={lessonForm.summary}
            onChange={(e) =>
              setLessonForm({ ...lessonForm, summary: e.target.value })
            }
          />
          <Input
            label="Thời lượng dự kiến (phút)"
            type="number"
            min="1"
            value={lessonForm.estimatedMinutes}
            onChange={(e) =>
              setLessonForm({ ...lessonForm, estimatedMinutes: e.target.value })
            }
          />
          <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-3">
            <p className="text-[12px] font-medium text-[#5F6368]">
              Quy tắc mở khóa (tùy chọn)
            </p>
            <Select
              label="Yêu cầu hoàn thành bài trước"
              value={lessonForm.previousLessonId}
              onChange={(e) =>
                setLessonForm({
                  ...lessonForm,
                  previousLessonId: e.target.value,
                })
              }
            >
              <option value="">Không yêu cầu</option>
              {allLessonsFlat
                .filter((l) => l.id !== editingLesson?.id)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
            </Select>
            <Input
              label="Thời điểm mở bài"
              type="datetime-local"
              value={lessonForm.openAt}
              onChange={(e) =>
                setLessonForm({ ...lessonForm, openAt: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
            <Button
              variant="secondary"
              onClick={() => setLessonModalOpen(false)}
              disabled={savingLesson}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingLesson}>
              Lưu
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={
          deleteCourseOpen || Boolean(deletingChapter) || Boolean(deletingLesson)
        }
        onClose={() => {
          setDeleteCourseOpen(false);
          setDeletingChapter(null);
          setDeletingLesson(null);
        }}
        onConfirm={handleConfirmDelete}
        title={
          deleteCourseOpen
            ? 'Xóa khóa học'
            : deletingChapter
              ? 'Xóa chương'
              : 'Xóa bài học'
        }
        message={
          deleteCourseOpen
            ? `Xóa khóa học "${course.title}"?`
            : deletingChapter
              ? `Xóa chương "${deletingChapter.title}" và các bài học bên trong?`
              : `Xóa bài học "${deletingLesson?.title}"?`
        }
        confirmLabel="Xóa"
        loading={busyDelete}
      />
    </div>
  );
}
