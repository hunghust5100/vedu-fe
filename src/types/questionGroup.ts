import type { ContentBlock, ContentVisibility, SourceReference } from './content';
import type { CreateQuestionRequest, QuestionResponse } from './question';
import type { TopicBriefResponse } from './topic';

export type QuestionGroupStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export interface GroupQuestionInput {
  questionId?: string;
  newQuestion?: CreateQuestionRequest;
  pointsOverride?: number | null;
}

export interface QuestionGroupItemResponse {
  itemId: string;
  orderIndex: number;
  pointsOverride: number | null;
  question: QuestionResponse;
}

export interface QuestionGroupSummaryResponse {
  id: string;
  numericId: number;
  label: string | null;
  title: string | null;
  plainTextPreview: string;
  questionCount: number;
  defaultPoints: number | null;
  subject: string | null;
  grade: string | null;
  topic: TopicBriefResponse | null;
  tags: string[];
  status: QuestionGroupStatus;
  visibility: ContentVisibility;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionGroupResponse {
  id: string;
  numericId: number;
  label: string | null;
  title: string | null;
  introduction: ContentBlock[];
  defaultPoints: number | null;
  subject: string | null;
  grade: string | null;
  topic: TopicBriefResponse | null;
  tags: string[];
  status: QuestionGroupStatus;
  visibility: ContentVisibility;
  ownerId: string;
  sourceMeta: SourceReference | null;
  version: number;
  questions: QuestionGroupItemResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateQuestionGroupRequest {
  label?: string | null;
  title?: string | null;
  introduction: ContentBlock[];
  defaultPoints?: number | null;
  subject?: string | null;
  grade?: string | null;
  topicId?: string | null;
  tags?: string[];
  status?: QuestionGroupStatus;
  visibility?: ContentVisibility;
  sourceMeta?: SourceReference | null;
  questions?: GroupQuestionInput[];
}

export interface UpdateQuestionGroupRequest {
  label?: string | null;
  title?: string | null;
  introduction: ContentBlock[];
  defaultPoints?: number | null;
  subject?: string | null;
  grade?: string | null;
  topicId?: string | null;
  tags?: string[];
  status?: QuestionGroupStatus;
  visibility?: ContentVisibility;
  sourceMeta?: SourceReference | null;
}

export interface AddGroupQuestionsRequest {
  questions: GroupQuestionInput[];
}

export interface ReorderGroupQuestionsRequest {
  items: Array<{
    questionId: string;
    pointsOverride?: number | null;
  }>;
}
