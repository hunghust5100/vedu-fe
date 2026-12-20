import type { ContentBlock } from './content';
import type { ExamStatus } from './exam';

export type CourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'DELETED';
export type CourseChapterStatus = 'ACTIVE' | 'DELETED';
export type LessonStatus = 'DRAFT' | 'PUBLISHED' | 'DELETED';
export type LessonItemType =
  | 'RICH_CONTENT'
  | 'VIDEO'
  | 'DOCUMENT'
  | 'PRACTICE_EXAM'
  | 'EXAM_SESSION';
export type LessonProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface LessonUnlockRule {
  previousLessonId?: string | null;
  openAt?: string | null;
}

export interface PracticeItemConfig {
  durationMinutes?: number | null;
  instantFeedback?: boolean | null;
  shuffleQuestions?: boolean | null;
  shuffleOptions?: boolean | null;
}

export interface CourseSummaryResponse {
  id: string;
  numericId: number;
  classroomId: string;
  title: string;
  description: string | null;
  coverFileId: string | null;
  coverResolvedUrl: string | null;
  orderIndex: number;
  status: CourseStatus;
  ownerId: string;
  chapterCount: number;
  lessonCount: number;
  completedLessonCount: number;
  progressPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface LessonSummaryInTreeResponse {
  id: string;
  chapterId: string;
  title: string;
  summary: string | null;
  orderIndex: number;
  estimatedMinutes: number | null;
  status: LessonStatus;
  unlockRule: LessonUnlockRule | null;
  locked: boolean;
  lockReason: string | null;
  progressStatus: LessonProgressStatus;
  completionPercent: number;
  itemCount: number;
}

export interface ChapterWithLessonsResponse {
  id: string;
  title: string;
  description: string | null;
  orderIndex: number;
  status: CourseChapterStatus;
  lessons: LessonSummaryInTreeResponse[];
}

export interface CourseDetailResponse {
  id: string;
  numericId: number;
  classroomId: string;
  title: string;
  description: string | null;
  coverFileId: string | null;
  coverResolvedUrl: string | null;
  orderIndex: number;
  status: CourseStatus;
  ownerId: string;
  version: number;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  chapters: ChapterWithLessonsResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface CourseChapterResponse {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  orderIndex: number;
  status: CourseChapterStatus;
  createdAt: string;
  updatedAt: string;
}

export interface LessonExamBriefResponse {
  examId: string;
  numericId: number;
  title: string;
  subject: string | null;
  grade: string | null;
  durationMinutes: number | null;
  totalQuestions: number;
  totalPoints: number | null;
  status: ExamStatus;
}

export interface LessonExamSessionBriefResponse {
  examSessionId: string;
  numericId: number;
  examId: string;
  title: string;
  openAt: string | null;
  closeAt: string | null;
  durationMinutes: number;
  maxAttempts: number;
  status: string;
}

export interface LessonItemResponse {
  id: string;
  lessonId: string;
  itemType: LessonItemType;
  title: string;
  orderIndex: number;
  contentBlocks: ContentBlock[] | null;
  fileId: string | null;
  fileResolvedUrl: string | null;
  examId: string | null;
  examBrief: LessonExamBriefResponse | null;
  examSessionId: string | null;
  examSessionBrief: LessonExamSessionBriefResponse | null;
  practiceConfig: PracticeItemConfig | null;
  required: boolean;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LessonDetailResponse {
  id: string;
  courseId: string;
  chapterId: string;
  title: string;
  summary: string | null;
  orderIndex: number;
  estimatedMinutes: number | null;
  status: LessonStatus;
  unlockRule: LessonUnlockRule | null;
  progressStatus: LessonProgressStatus;
  completionPercent: number;
  completedItemIds: string[];
  items: LessonItemResponse[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface LessonProgressResponse {
  lessonId: string;
  courseId: string;
  studentId: string;
  status: LessonProgressStatus;
  completionPercent: number;
  completedItemIds: string[];
  lastAccessedAt: string | null;
  completedAt: string | null;
}

export interface StudentCourseProgressResponse {
  studentId: string;
  username: string;
  fullName: string;
  email: string;
  completedLessons: number;
  totalPublishedLessons: number;
  averagePercent: number;
  lastAccessedAt: string | null;
}

export interface CourseProgressOverviewResponse {
  courseId: string;
  totalPublishedLessons: number;
  totalActiveStudents: number;
  averageProgressPercent: number;
  students: StudentCourseProgressResponse[];
}

export interface CreateCourseRequest {
  title: string;
  description?: string | null;
  coverFileId?: string | null;
}

export type UpdateCourseRequest = CreateCourseRequest;

export interface UpdateCourseStatusRequest {
  status: CourseStatus;
}

export interface CloneCourseRequest {
  targetClassroomId: string;
  newTitle?: string | null;
  copyPublishedStatus?: boolean | null;
}

export interface SaveChapterRequest {
  title: string;
  description?: string | null;
}

export interface SaveLessonRequest {
  title: string;
  summary?: string | null;
  estimatedMinutes?: number | null;
  unlockRule?: LessonUnlockRule | null;
}

export interface UpdateLessonStatusRequest {
  status: LessonStatus;
}

export interface SaveLessonItemRequest {
  itemType: LessonItemType;
  title: string;
  contentBlocks?: ContentBlock[] | null;
  fileId?: string | null;
  examId?: string | null;
  examSessionId?: string | null;
  practiceConfig?: PracticeItemConfig | null;
  required?: boolean | null;
}

export interface ReorderIdsRequest {
  orderedIds: string[];
}
