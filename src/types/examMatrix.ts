import type { ContentBlock, ContentVisibility } from './content';
import type { ExamFullResponse } from './exam';
import type {
  QuestionDifficulty,
  QuestionSummaryResponse,
  QuestionType,
} from './question';
import type { QuestionGroupStatus } from './questionGroup';
import type { TopicBriefResponse } from './topic';

export type ExamMatrixStatus = 'ACTIVE' | 'ARCHIVED' | 'DELETED';
export type MatrixItemKind = 'SINGLE_QUESTION' | 'QUESTION_GROUP';
export type MatrixGroupMatchMode = 'ALL_CHILDREN' | 'CONTAINS_ANY';
export type MatrixGroupDifficultyMode =
  | 'AVERAGE_ROUNDED'
  | 'MAJORITY_LEVEL'
  | 'MAX_LEVEL'
  | 'ALL_CHILDREN'
  | 'CONTAINS_ANY';
export type MatrixShortagePolicy = 'STRICT' | 'BEST_EFFORT';
export type MatrixVisibilityScope = 'ALL_ACCESSIBLE' | 'OWN_ONLY' | 'PUBLIC_ONLY';

export interface MatrixCellDefinition {
  itemKind: MatrixItemKind;
  count: number;
  topicId?: string | null;
  includeSubTopics?: boolean | null;
  inheritMatrixFilters?: boolean | null;
  difficulty?: QuestionDifficulty | null;
  questionTypes?: QuestionType[] | null;
  tags?: string[] | null;
  requireAnswer?: boolean | null;
  requireSolution?: boolean | null;
  minGroupSize?: number | null;
  maxGroupSize?: number | null;
  groupTypeMatchMode?: MatrixGroupMatchMode | null;
  groupDifficultyMatchMode?: MatrixGroupDifficultyMode | null;
  pointsPerItem?: number | null;
  label?: string | null;
}

export interface MatrixSectionDefinition {
  label?: string | null;
  title?: string | null;
  introduction?: ContentBlock[] | null;
  points?: number | null;
  shuffleItems?: boolean | null;
  sortByDifficulty?: boolean | null;
  resetDisplayNumber?: boolean | null;
  cells: MatrixCellDefinition[];
}

export interface CreateExamMatrixRequest {
  title: string;
  description?: string | null;
  subject?: string | null;
  grade?: string | null;
  examType?: string | null;
  schoolYear?: string | null;
  organization?: string | null;
  language?: string | null;
  durationMinutes?: number | null;
  totalPoints?: number | null;
  instructions?: ContentBlock[] | null;
  closing?: ContentBlock[] | null;
  sections: MatrixSectionDefinition[];
  visibility?: ContentVisibility | null;
}

export interface UpdateExamMatrixRequest extends CreateExamMatrixRequest {
  status?: ExamMatrixStatus | null;
}

export interface MatrixAvailabilityRequest {
  subject?: string | null;
  grade?: string | null;
  sections: MatrixSectionDefinition[];
  visibilityScope?: MatrixVisibilityScope | null;
  excludeQuestionIds?: string[] | null;
  excludeGroupIds?: string[] | null;
  seed?: string | number | null;
}

export interface GenerateFromSavedMatrixRequest {
  title?: string | null;
  examCode?: string | null;
  schoolYear?: string | null;
  durationMinutes?: number | null;
  totalPoints?: number | null;
  seed?: string | number | null;
  shortagePolicy?: MatrixShortagePolicy | null;
  visibilityScope?: MatrixVisibilityScope | null;
  excludeQuestionIds?: string[] | null;
  excludeGroupIds?: string[] | null;
  visibility?: ContentVisibility | null;
}

export interface GenerateFromInlineMatrixRequest {
  title: string;
  subject?: string | null;
  grade?: string | null;
  examType?: string | null;
  examCode?: string | null;
  schoolYear?: string | null;
  organization?: string | null;
  language?: string | null;
  durationMinutes?: number | null;
  totalPoints?: number | null;
  instructions?: ContentBlock[] | null;
  closing?: ContentBlock[] | null;
  sections: MatrixSectionDefinition[];
  seed?: string | number | null;
  shortagePolicy?: MatrixShortagePolicy | null;
  visibilityScope?: MatrixVisibilityScope | null;
  excludeQuestionIds?: string[] | null;
  excludeGroupIds?: string[] | null;
  visibility?: ContentVisibility | null;
}

export interface ExamMatrixCellResponse {
  itemKind: MatrixItemKind;
  count: number;
  topicId: string | null;
  topic: TopicBriefResponse | null;
  topicMissing: boolean;
  includeSubTopics: boolean;
  inheritMatrixFilters: boolean;
  difficulty: QuestionDifficulty | null;
  difficultyLevel: number | null;
  questionTypes: QuestionType[] | null;
  tags: string[] | null;
  requireAnswer: boolean;
  requireSolution: boolean;
  minGroupSize: number | null;
  maxGroupSize: number | null;
  groupTypeMatchMode: MatrixGroupMatchMode | null;
  groupDifficultyMatchMode: MatrixGroupDifficultyMode | null;
  pointsPerItem: number | null;
  label: string | null;
}

export interface ExamMatrixSectionResponse {
  label: string | null;
  title: string | null;
  introduction: ContentBlock[] | null;
  points: number | null;
  shuffleItems: boolean;
  sortByDifficulty: boolean;
  resetDisplayNumber: boolean;
  cells: ExamMatrixCellResponse[];
}

export interface ExamMatrixResponse {
  id: string;
  numericId: number;
  title: string;
  description: string | null;
  subject: string | null;
  grade: string | null;
  examType: string | null;
  schoolYear: string | null;
  organization: string | null;
  language: string | null;
  durationMinutes: number | null;
  totalPoints: number | null;
  instructions: ContentBlock[] | null;
  closing: ContentBlock[] | null;
  sections: ExamMatrixSectionResponse[];
  expectedSingleQuestions: number;
  expectedGroupCount: number;
  expectedTotalQuestionsMin: number;
  expectedTotalQuestionsMax: number | null;
  status: ExamMatrixStatus;
  visibility: ContentVisibility;
  ownerId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExamMatrixSummaryResponse {
  id: string;
  numericId: number;
  title: string;
  description: string | null;
  subject: string | null;
  grade: string | null;
  examType: string | null;
  schoolYear: string | null;
  durationMinutes: number | null;
  totalPoints: number | null;
  sectionCount: number;
  expectedSingleQuestions: number;
  expectedGroupCount: number;
  expectedTotalQuestionsMin: number;
  expectedTotalQuestionsMax: number | null;
  status: ExamMatrixStatus;
  visibility: ContentVisibility;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface MatrixBankSummaryResponse {
  totalSingleQuestions: number;
  singleByDifficulty: Record<string, number>;
  singleUnratedDifficulty: number;
  singleByType: Record<string, number>;
  totalQuestionGroups: number;
  groupsByComputedDifficulty: Record<string, number>;
  groupsUnratedDifficulty: number;
  groupsByChildCount: Record<string, number>;
  groupsByType: Record<string, number>;
}

export interface MatrixCellReportResponse {
  sectionIndex: number;
  cellIndex: number;
  label: string | null;
  itemKind: MatrixItemKind;
  topicId: string | null;
  topicFullPath: string | null;
  topicMissing: boolean;
  difficulty: QuestionDifficulty | null;
  difficultyLevel: number | null;
  requestedCount: number;
  availableCount: number;
  allocatedCount: number;
  shortageCount: number;
  actualQuestionCount: number;
}

export interface MatrixAvailabilityResponse {
  feasible: boolean;
  totalRequestedItems: number;
  totalAllocatedItems: number;
  totalShortageItems: number;
  estimatedTotalQuestions: number;
  warnings: string[];
  cellReports: MatrixCellReportResponse[];
}

export interface MatrixPreviewGroupResponse {
  id: string;
  numericId: number;
  label: string | null;
  title: string | null;
  plainTextPreview: string | null;
  defaultPoints: number | null;
  subject: string | null;
  grade: string | null;
  topic: TopicBriefResponse | null;
  tags: string[] | null;
  status: QuestionGroupStatus;
  visibility: ContentVisibility;
  ownerId: string;
  childCount: number;
  averageDifficultyLevel: number | null;
  computedDifficultyLevel: number | null;
  difficultyDistribution: Record<string, number>;
  questionTypes: QuestionType[];
}

export interface MatrixPreviewItemResponse {
  orderIndex: number;
  itemKind: MatrixItemKind;
  displayNumber: string | null;
  displayLabel: string | null;
  pointsOverride: number | null;
  question: QuestionSummaryResponse | null;
  questionGroup: MatrixPreviewGroupResponse | null;
}

export interface MatrixPreviewSectionResponse {
  orderIndex: number;
  label: string | null;
  title: string | null;
  points: number | null;
  items: MatrixPreviewItemResponse[];
}

export interface MatrixPreviewResponse {
  seed: string;
  feasible: boolean;
  totalQuestions: number;
  warnings: string[];
  cellReports: MatrixCellReportResponse[];
  sections: MatrixPreviewSectionResponse[];
}

export interface GeneratedExamFromMatrixResponse {
  seed: string;
  exam: ExamFullResponse;
  cellReports: MatrixCellReportResponse[];
  warnings: string[];
}
