import type { ContentBlock, ContentVisibility, SourceReference } from './content';
import type { CreateQuestionRequest, QuestionResponse } from './question';
import type {
  CreateQuestionGroupRequest,
  QuestionGroupResponse,
} from './questionGroup';

export type ExamStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type ExamSectionItemType = 'QUESTION' | 'QUESTION_GROUP';
export type ExamItemSourceMode =
  | 'EXISTING_QUESTION'
  | 'NEW_QUESTION'
  | 'EXISTING_QUESTION_GROUP'
  | 'NEW_QUESTION_GROUP';

export interface ExamSummaryResponse {
  id: string;
  numericId: number;
  title: string;
  subject: string | null;
  grade: string | null;
  examType: string | null;
  examCode: string | null;
  schoolYear: string | null;
  organization: string | null;
  language: string | null;
  durationMinutes: number | null;
  totalPoints: number | null;
  totalQuestions: number;
  sectionCount: number;
  hasAnswers: boolean;
  hasSolutions: boolean;
  status: ExamStatus;
  visibility: ContentVisibility;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExamSectionSummaryResponse {
  id: string;
  orderIndex: number;
  label: string | null;
  title: string | null;
  introduction: ContentBlock[] | null;
  points: number | null;
  itemCount: number;
  sourceMeta: SourceReference | null;
}

export interface ExamDetailResponse {
  id: string;
  numericId: number;
  title: string;
  subject: string | null;
  grade: string | null;
  examType: string | null;
  examCode: string | null;
  schoolYear: string | null;
  organization: string | null;
  language: string | null;
  durationMinutes: number | null;
  totalPoints: number | null;
  totalQuestions: number;
  instructions: ContentBlock[] | null;
  closing: ContentBlock[] | null;
  sourceFileId: string | null;
  sourcePages: number | null;
  sourceMatrixId: string | null;
  hasAnswers: boolean;
  hasSolutions: boolean;
  status: ExamStatus;
  visibility: ContentVisibility;
  ownerId: string;
  version: number;
  sections: ExamSectionSummaryResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface ExamSectionItemDetailResponse {
  id: string;
  orderIndex: number;
  itemType: ExamSectionItemType;
  displayNumber: string | null;
  displayLabel: string | null;
  pointsOverride: number | null;
  question?: QuestionResponse;
  questionGroup?: QuestionGroupResponse;
}

export interface ExamSectionDetailResponse {
  id: string;
  orderIndex: number;
  label: string | null;
  title: string | null;
  introduction: ContentBlock[] | null;
  points: number | null;
  sourceMeta: SourceReference | null;
  items: ExamSectionItemDetailResponse[];
}

export interface ExamFullResponse {
  id: string;
  numericId: number;
  title: string;
  subject: string | null;
  grade: string | null;
  examType: string | null;
  examCode: string | null;
  schoolYear: string | null;
  organization: string | null;
  language: string | null;
  durationMinutes: number | null;
  totalPoints: number | null;
  totalQuestions: number;
  instructions: ContentBlock[] | null;
  closing: ContentBlock[] | null;
  sourceFileId: string | null;
  sourcePages: number | null;
  sourceMatrixId: string | null;
  hasAnswers: boolean;
  hasSolutions: boolean;
  status: ExamStatus;
  visibility: ContentVisibility;
  ownerId: string;
  version: number;
  sections: ExamSectionDetailResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface ExamSectionItemInput {
  mode: ExamItemSourceMode;
  questionId?: string;
  newQuestion?: CreateQuestionRequest;
  questionGroupId?: string;
  newQuestionGroup?: CreateQuestionGroupRequest;
  displayNumber?: string | null;
  displayLabel?: string | null;
  pointsOverride?: number | null;
}

export interface CreateExamSectionRequest {
  label?: string | null;
  title?: string | null;
  introduction?: ContentBlock[] | null;
  points?: number | null;
  sourceMeta?: SourceReference | null;
  items?: ExamSectionItemInput[];
}

export interface UpdateExamSectionRequest {
  label?: string | null;
  title?: string | null;
  introduction?: ContentBlock[] | null;
  points?: number | null;
  sourceMeta?: SourceReference | null;
}

export interface CreateExamRequest {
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
  sourceFileId?: string | null;
  sourcePages?: number | null;
  visibility?: ContentVisibility;
  sections?: CreateExamSectionRequest[];
}

export type UpdateExamRequest = Omit<CreateExamRequest, 'sections'>;

export interface ReorderExamSectionItemsRequest {
  items: Array<{
    itemId: string;
    displayNumber?: string | null;
    displayLabel?: string | null;
    pointsOverride?: number | null;
  }>;
}
