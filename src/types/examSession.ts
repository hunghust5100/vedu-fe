export type ExamSessionScopeType =
  | 'PUBLIC'
  | 'CLASSROOM'
  | 'COURSE'
  | 'LESSON'
  | 'ASSIGNED_USERS';

export type ExamSessionStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'CLOSED'
  | 'ARCHIVED'
  | 'DELETED';

export type ScoreAggregationPolicy = 'HIGHEST' | 'LATEST' | 'FIRST' | 'AVERAGE';

export type ResultVisibilityWhen =
  | 'IMMEDIATELY'
  | 'AFTER_GRADED'
  | 'AFTER_SESSION_CLOSE'
  | 'MANUAL_PUBLISH'
  | 'NEVER';

export type MultipleChoiceGradingMode = 'EXACT_MATCH' | 'PARTIAL_PENALTY';
export type TrueFalseMultiGradingMode = 'MOET_2025' | 'EQUAL_SPLIT';
export type DragAndDropGradingMode = 'EXACT_MATCH' | 'PROPORTIONAL';

export interface GradingPolicy {
  multipleChoiceMode?: MultipleChoiceGradingMode | null;
  trueFalseMultiMode?: TrueFalseMultiGradingMode | null;
  dragAndDropMode?: DragAndDropGradingMode | null;
}

export interface ResultVisibilityPolicy {
  when?: ResultVisibilityWhen | null;
  showScore?: boolean | null;
  showCorrectness?: boolean | null;
  showCorrectAnswer?: boolean | null;
  showSolution?: boolean | null;
}

export interface ExamSessionResponse {
  id: string;
  numericId: number;
  examId: string;
  title: string;
  description: string | null;
  scopeType: ExamSessionScopeType;
  classroomId: string | null;
  courseId: string | null;
  lessonId: string | null;
  openAt: string | null;
  closeAt: string | null;
  durationMinutes: number;
  lateGraceSeconds: number;
  maxAttempts: number;
  scoreAggregation: ScoreAggregationPolicy;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  passwordRequired: boolean;
  resultVisibilityPolicy: ResultVisibilityPolicy | null;
  gradingPolicy: GradingPolicy | null;
  hasSnapshot: boolean;
  totalQuestions: number;
  totalPoints: number | null;
  status: ExamSessionStatus;
  ownerId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExamSessionAssigneeResponse {
  id: string;
  examSessionId: string;
  userId: string;
  username: string;
  fullName: string;
  email: string;
  extraTimeMinutes: number;
  extraAttempts: number;
  assignedAt: string;
}

export interface ExamSessionEligibilityResponse {
  examSessionId: string;
  eligible: boolean;
  reason: string | null;
  passwordRequired: boolean;
  usedAttempts: number;
  maxAllowedAttempts: number;
  remainingAttempts: number | null;
  effectiveDurationMinutes: number;
  openAt: string | null;
  closeAt: string | null;
  resumableAttemptId: string | null;
}

export interface CreateExamSessionRequest {
  examId: string;
  title: string;
  description?: string | null;
  scopeType: ExamSessionScopeType;
  classroomId?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  openAt?: string | null;
  closeAt?: string | null;
  durationMinutes: number;
  lateGraceSeconds?: number | null;
  maxAttempts?: number | null;
  scoreAggregation?: ScoreAggregationPolicy | null;
  shuffleQuestions?: boolean | null;
  shuffleOptions?: boolean | null;
  accessPassword?: string | null;
  resultVisibilityPolicy?: ResultVisibilityPolicy | null;
  gradingPolicy?: GradingPolicy | null;
}

export interface UpdateExamSessionRequest {
  title: string;
  description?: string | null;
  scopeType?: ExamSessionScopeType | null;
  classroomId?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  openAt?: string | null;
  closeAt?: string | null;
  durationMinutes?: number | null;
  lateGraceSeconds?: number | null;
  maxAttempts?: number | null;
  scoreAggregation?: ScoreAggregationPolicy | null;
  shuffleQuestions?: boolean | null;
  shuffleOptions?: boolean | null;
  accessPassword?: string | null;
  clearPassword?: boolean | null;
  resultVisibilityPolicy?: ResultVisibilityPolicy | null;
  gradingPolicy?: GradingPolicy | null;
}

export interface AssignExamSessionUsersRequest {
  assignees: Array<{
    userId: string;
    extraTimeMinutes?: number | null;
    extraAttempts?: number | null;
  }>;
}
