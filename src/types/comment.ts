import type { UserRole } from './auth';
import type { ContentBlock } from './content';

export type CommentStatus = 'ACTIVE' | 'HIDDEN';

export interface CommentAuthorResponse {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
}

export interface QuestionCommentResponse {
  id: string;
  questionId: string;
  parentId: string | null;
  author: CommentAuthorResponse;
  content: string;
  attachments: ContentBlock[] | null;
  officialAnswer: boolean;
  resolved: boolean;
  pinned: boolean;
  replyCount: number;
  previewReplies: QuestionCommentResponse[];
  status: CommentStatus;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommentInboxItemResponse {
  id: string;
  questionId: string;
  questionNumericId: number | null;
  questionPreview: string;
  topicFullPath: string | null;
  author: CommentAuthorResponse;
  content: string;
  attachments: ContentBlock[] | null;
  resolved: boolean;
  pinned: boolean;
  replyCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateQuestionCommentRequest {
  parentId?: string | null;
  content: string;
  attachments?: ContentBlock[] | null;
  officialAnswer?: boolean | null;
  markResolved?: boolean | null;
}

export interface UpdateQuestionCommentRequest {
  content: string;
  attachments?: ContentBlock[] | null;
}
