import type {
  AnswerGradingStatus,
  AttemptGradingStatus,
  AttemptStatus,
  RubricScoreItem,
  StudentResponse,
} from './attempt';
import type { ContentBlock } from './content';
import type { ScoreAggregationPolicy } from './examSession';
import type { QuestionAnswer, QuestionPayload, QuestionType } from './question';

export interface GradingQueueItemResponse {
  attemptId: string;
  numericId: number;
  examSessionId: string;
  sessionTitle: string;
  classroomId: string | null;
  studentId: string;
  studentUsername: string;
  studentFullName: string;
  attemptNumber: number;
  status: AttemptStatus;
  gradingStatus: AttemptGradingStatus;
  autoScore: number | null;
  manualScore: number | null;
  totalScore: number | null;
  maxScore: number;
  submittedAt: string | null;
}

export interface GradingAnswerItem {
  answerId: string;
  questionId: string;
  questionOrder: number;
  questionType: QuestionType;
  questionContent: ContentBlock[];
  questionPayload: QuestionPayload;
  answerKey: QuestionAnswer | null;
  solution: ContentBlock[] | null;
  studentResponse: StudentResponse | null;
  attachmentFileIds: string[] | null;
  maxPoints: number;
  autoScore: number | null;
  manualScore: number | null;
  finalScore: number | null;
  correct: boolean | null;
  gradingStatus: AnswerGradingStatus;
  teacherFeedback: ContentBlock[] | null;
  rubricScores: RubricScoreItem[] | null;
  gradedBy: string | null;
  gradedAt: string | null;
}

export interface GradingAttemptDetailResponse {
  attemptId: string;
  numericId: number;
  examSessionId: string | null;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  attemptNumber: number;
  status: AttemptStatus;
  gradingStatus: AttemptGradingStatus;
  autoScore: number | null;
  manualScore: number | null;
  totalScore: number | null;
  maxScore: number;
  submittedAt: string | null;
  answers: GradingAnswerItem[];
}

export interface QuestionGradingEntryResponse {
  attemptId: string;
  answerId: string;
  studentDisplayLabel: string;
  studentId: string | null;
  studentResponse: StudentResponse | null;
  attachmentFileIds: string[] | null;
  maxPoints: number;
  finalScore: number | null;
  gradingStatus: AnswerGradingStatus;
  teacherFeedback: ContentBlock[] | null;
  rubricScores: RubricScoreItem[] | null;
  submittedAt: string | null;
}

export interface GradeAnswerRequest {
  score: number;
  rubricScores?: RubricScoreItem[] | null;
  teacherFeedback?: ContentBlock[] | null;
  reason?: string | null;
}

export interface GradingAdjustmentResponse {
  id: string;
  attemptId: string;
  attemptAnswerId: string;
  previousScore: number | null;
  newScore: number;
  rubricScores: RubricScoreItem[] | null;
  reason: string | null;
  gradedBy: string;
  gradedByName: string;
  createdAt: string;
}

export interface ScoreboardRow {
  studentId: string;
  username: string;
  fullName: string;
  email: string;
  attemptCount: number;
  aggregatedScore: number | null;
  latestStatus: AttemptStatus;
  latestGradingStatus: AttemptGradingStatus;
  lastSubmittedAt: string | null;
}

export interface ScoreboardResponse {
  examSessionId: string;
  sessionTitle: string;
  scoreAggregation: ScoreAggregationPolicy;
  maxScore: number;
  totalParticipants: number;
  rows: ScoreboardRow[];
}

export interface TopicAccuracyItem {
  topicId: string | null;
  topicName: string;
  fullPath: string;
  totalQuestions: number;
  correctQuestions: number;
  accuracyPercent: number;
}

export interface DifficultyAccuracyItem {
  difficultyLevel: number;
  label: string;
  totalQuestions: number;
  correctQuestions: number;
  accuracyPercent: number;
}

export interface RecentAttemptPoint {
  attemptId: string;
  title: string;
  totalScore: number | null;
  maxScore: number;
  scorePercent: number;
  submittedAt: string | null;
}

export interface StudentAnalyticsSummaryResponse {
  studentId: string;
  totalCompletedAttempts: number;
  averageScorePercent: number;
  byTopic: TopicAccuracyItem[];
  byDifficulty: DifficultyAccuracyItem[];
  recentTrend: RecentAttemptPoint[];
}

export interface ScoreBucket {
  label: string;
  count: number;
}

export interface QuestionItemStat {
  questionId: string;
  questionOrder: number;
  questionType: QuestionType;
  topicId: string | null;
  difficultyLevel: number | null;
  maxPoints: number;
  attemptCount: number;
  correctCount: number;
  blankCount: number;
  correctRatePercent: number;
  blankRatePercent: number;
  averageScore: number;
}

export interface ExamSessionAnalyticsResponse {
  examSessionId: string;
  sessionTitle: string;
  totalAttempts: number;
  gradedAttempts: number;
  maxPossibleScore: number;
  minScore: number | null;
  maxScore: number | null;
  averageScore: number | null;
  medianScore: number | null;
  histogram: ScoreBucket[];
  itemAnalysis: QuestionItemStat[];
}

export interface GradebookSessionColumn {
  examSessionId: string;
  numericId: number;
  title: string;
  maxScore: number;
  scoreAggregation: ScoreAggregationPolicy;
}

export interface GradebookStudentRow {
  studentId: string;
  username: string;
  fullName: string;
  email: string;
  scoresBySessionId: Record<string, number>;
  averagePercent: number;
}

export interface ClassroomGradebookResponse {
  classroomId: string;
  sessions: GradebookSessionColumn[];
  students: GradebookStudentRow[];
}
