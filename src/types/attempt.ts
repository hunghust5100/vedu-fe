import type { ContentBlock } from './content';
import type { GradingPolicy } from './examSession';
import type { QuestionAnswer, QuestionPayload, QuestionType } from './question';

export type AttemptMode = 'EXAM_SESSION' | 'PRACTICE';
export type AttemptStatus =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'AUTO_GRADED'
  | 'PENDING_MANUAL_GRADING'
  | 'GRADED'
  | 'CANCELLED';
export type AttemptGradingStatus =
  | 'NOT_STARTED'
  | 'AUTO_GRADED'
  | 'PENDING_MANUAL'
  | 'COMPLETED'
  | 'PUBLISHED';
export type AnswerGradingStatus =
  | 'UNGRADED'
  | 'AUTO_GRADED'
  | 'PENDING_MANUAL'
  | 'MANUALLY_GRADED';
export type AttemptEventType =
  | 'STARTED'
  | 'TAB_SWITCH'
  | 'BLUR'
  | 'RECONNECT'
  | 'SUBMITTED'
  | 'AUTO_SUBMITTED';

export type StudentResponse =
  | { type: 'SINGLE_CHOICE'; key: string | null }
  | { type: 'MULTIPLE_CHOICE'; keys: string[] }
  | { type: 'TRUE_FALSE'; value: boolean | null }
  | { type: 'TRUE_FALSE_MULTI'; values: Record<string, boolean> }
  | { type: 'SHORT_ANSWER'; value: string | null }
  | { type: 'DRAG_AND_DROP'; mappings: Record<string, string> }
  | { type: 'ESSAY'; text: string | null; blocks?: ContentBlock[] | null };

export interface PracticeAttemptConfig {
  durationMinutes?: number | null;
  instantFeedback?: boolean | null;
  shuffleQuestions?: boolean | null;
  shuffleOptions?: boolean | null;
  sectionIds?: string[] | null;
  retryWrongFromAttemptId?: string | null;
  gradingPolicy?: GradingPolicy | null;
}

export interface RubricScoreItem {
  rubricIndex: number;
  awardedPoints: number;
  comment: string | null;
}

export interface AttemptPaperQuestion {
  questionId: string;
  numericId: number;
  questionOrder: number;
  type: QuestionType;
  content: ContentBlock[];
  payload: QuestionPayload;
  maxPoints: number;
}

export interface AttemptPaperQuestionGroup {
  groupId: string;
  numericId: number;
  label: string | null;
  title: string | null;
  introduction: ContentBlock[] | null;
  children: AttemptPaperQuestion[];
}

export interface AttemptPaperItem {
  itemId: string;
  orderIndex: number;
  itemType: string;
  displayNumber: string | null;
  displayLabel: string | null;
  question: AttemptPaperQuestion | null;
  questionGroup: AttemptPaperQuestionGroup | null;
}

export interface AttemptPaperSection {
  sectionId: string;
  orderIndex: number;
  label: string | null;
  title: string | null;
  introduction: ContentBlock[] | null;
  points: number | null;
  items: AttemptPaperItem[];
}

export interface SavedAnswerState {
  questionId: string;
  response: StudentResponse | null;
  attachmentFileIds: string[] | null;
  flagged: boolean;
  answeredAt: string | null;
}

export interface AttemptPaperResponse {
  id: string;
  numericId: number;
  mode: AttemptMode;
  examId: string;
  examSessionId: string | null;
  title: string;
  subject: string | null;
  grade: string | null;
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  maxScore: number;
  totalQuestions: number;
  instructions: ContentBlock[] | null;
  closing: ContentBlock[] | null;
  practiceConfig: PracticeAttemptConfig | null;
  sections: AttemptPaperSection[];
  savedAnswers: SavedAnswerState[];
}

export interface AttemptResultAnswerItem {
  answerId: string;
  questionId: string;
  questionOrder: number;
  questionType: QuestionType;
  studentResponse: StudentResponse | null;
  attachmentFileIds: string[] | null;
  maxPoints: number;
  earnedScore: number | null;
  correct: boolean | null;
  gradingStatus: AnswerGradingStatus;
  correctAnswer: QuestionAnswer | null;
  solution: ContentBlock[] | null;
  teacherFeedback: ContentBlock[] | null;
  rubricScores: RubricScoreItem[] | null;
}

export interface AttemptResultResponse {
  id: string;
  numericId: number;
  mode: AttemptMode;
  examId: string;
  examSessionId: string | null;
  title: string;
  attemptNumber: number;
  status: AttemptStatus;
  gradingStatus: AttemptGradingStatus;
  startedAt: string;
  submittedAt: string | null;
  durationSeconds: number | null;
  scoreVisible: boolean;
  autoScore: number | null;
  manualScore: number | null;
  totalScore: number | null;
  maxScore: number;
  answers: AttemptResultAnswerItem[];
}

export interface AttemptSummaryResponse {
  id: string;
  numericId: number;
  mode: AttemptMode;
  examId: string;
  examSessionId: string | null;
  examTitle: string;
  classroomId: string | null;
  courseId: string | null;
  lessonId: string | null;
  attemptNumber: number;
  status: AttemptStatus;
  gradingStatus: AttemptGradingStatus;
  totalScore: number | null;
  maxScore: number;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  durationSeconds: number | null;
}

export interface CheckPracticeAnswerRequest {
  response?: StudentResponse | null;
  attachmentFileIds?: string[] | null;
}

export interface CheckPracticeAnswerResponse {
  questionId: string;
  correct: boolean | null;
  earnedScore: number | null;
  maxPoints: number;
  gradingStatus: AnswerGradingStatus;
  correctAnswer: QuestionAnswer | null;
  solution: ContentBlock[] | null;
}

export interface SaveAttemptAnswersRequest {
  answers: Array<{
    questionId: string;
    response?: StudentResponse | null;
    attachmentFileIds?: string[] | null;
    flagged?: boolean | null;
  }>;
}

export interface StartSessionAttemptRequest {
  accessPassword?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
}

export interface StartPracticeAttemptRequest {
  classroomId?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  config?: PracticeAttemptConfig | null;
}

export interface LogAttemptEventRequest {
  eventType: AttemptEventType;
  metadata?: Record<string, unknown> | null;
}
