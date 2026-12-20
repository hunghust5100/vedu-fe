import type {
  ContentBlock,
  ContentVisibility,
  OcrFlags,
  SourceReference,
} from './content';
import type { TopicBriefResponse } from './topic';

export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'SHORT_ANSWER'
  | 'ESSAY'
  | 'TRUE_FALSE'
  | 'TRUE_FALSE_MULTI'
  | 'DRAG_AND_DROP';

export type QuestionDifficulty =
  | 'RECOGNITION'
  | 'COMPREHENSION'
  | 'APPLICATION'
  | 'HIGH_APPLICATION';

export type QuestionStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export interface QuestionOption {
  key: string;
  content: ContentBlock[];
}

export interface DragDropBlank {
  key: string;
  label?: string | null;
  hint?: string | null;
}

export interface EssayPart {
  label: string;
  content: ContentBlock[];
  points?: number | null;
  answer?: ContentBlock[] | null;
  solution?: ContentBlock[] | null;
  source?: SourceReference | null;
}

export interface EssayRubricItem {
  criterion: ContentBlock[];
  points?: number | null;
}

export type QuestionPayload =
  | {
      type: 'SINGLE_CHOICE';
      options: QuestionOption[];
      shuffleOptions?: boolean | null;
    }
  | {
      type: 'MULTIPLE_CHOICE';
      options: QuestionOption[];
      shuffleOptions?: boolean | null;
      partialCredit?: boolean | null;
    }
  | {
      type: 'SHORT_ANSWER';
      caseSensitive?: boolean | null;
      trimWhitespace?: boolean | null;
      numericTolerance?: number | null;
      placeholder?: string | null;
    }
  | {
      type: 'ESSAY';
      parts?: EssayPart[] | null;
      rubric?: EssayRubricItem[] | null;
      maxWords?: number | null;
    }
  | {
      type: 'TRUE_FALSE';
      trueLabel?: string | null;
      falseLabel?: string | null;
    }
  | {
      type: 'TRUE_FALSE_MULTI';
      statements: QuestionOption[];
    }
  | {
      type: 'DRAG_AND_DROP';
      blanks: DragDropBlank[];
      choices: QuestionOption[];
      allowReuseChoice?: boolean | null;
    };

export type QuestionAnswer =
  | {
      type: 'SINGLE_CHOICE';
      key: string;
    }
  | {
      type: 'MULTIPLE_CHOICE';
      keys: string[];
    }
  | {
      type: 'SHORT_ANSWER';
      value: string;
      acceptable?: string[] | null;
      unit?: string | null;
    }
  | {
      type: 'ESSAY';
      content: ContentBlock[];
    }
  | {
      type: 'TRUE_FALSE';
      value: boolean;
    }
  | {
      type: 'TRUE_FALSE_MULTI';
      values: Record<string, boolean>;
    }
  | {
      type: 'DRAG_AND_DROP';
      mappings: Record<string, string>;
    };

export interface QuestionSummaryResponse {
  id: string;
  numericId: number;
  type: QuestionType;
  plainTextPreview: string;
  defaultPoints: number | null;
  subject: string | null;
  grade: string | null;
  difficulty: QuestionDifficulty | null;
  difficultyLevel: number | null;
  difficultyLabel: string | null;
  topic: TopicBriefResponse | null;
  tags: string[];
  hasAnswer: boolean;
  hasSolution: boolean;
  status: QuestionStatus;
  visibility: ContentVisibility;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionResponse {
  id: string;
  numericId: number;
  type: QuestionType;
  content: ContentBlock[];
  payload: QuestionPayload;
  answer: QuestionAnswer | null;
  solution: ContentBlock[] | null;
  defaultPoints: number | null;
  subject: string | null;
  grade: string | null;
  difficulty: QuestionDifficulty | null;
  difficultyLevel: number | null;
  difficultyLabel: string | null;
  topic: TopicBriefResponse | null;
  tags: string[];
  status: QuestionStatus;
  visibility: ContentVisibility;
  ownerId: string;
  sourceMeta: SourceReference | null;
  ocrFlags: OcrFlags | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateQuestionRequest {
  type: QuestionType;
  content: ContentBlock[];
  payload?: QuestionPayload | null;
  answer?: QuestionAnswer | null;
  solution?: ContentBlock[] | null;
  defaultPoints?: number | null;
  subject?: string | null;
  grade?: string | null;
  difficulty?: QuestionDifficulty | null;
  topicId?: string | null;
  tags?: string[] | null;
  status?: QuestionStatus;
  visibility?: ContentVisibility;
  sourceMeta?: SourceReference | null;
  ocrFlags?: OcrFlags | null;
}

export type UpdateQuestionRequest = CreateQuestionRequest;
