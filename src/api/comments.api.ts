import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type {
  CommentInboxItemResponse,
  CreateQuestionCommentRequest,
  QuestionCommentResponse,
  UpdateQuestionCommentRequest,
} from '@/types/comment';

export const commentsApi = {
  async listQuestionComments(
    questionId: string,
    params?: {
      resolved?: boolean;
      onlyOfficial?: boolean;
      previewReplyLimit?: number;
      page?: number;
      size?: number;
      sortDir?: 'ASC' | 'DESC';
    },
  ): Promise<PageResponse<QuestionCommentResponse>> {
    const res = await http.get<ApiResponse<PageResponse<QuestionCommentResponse>>>(
      `/questions/${questionId}/comments`,
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async listReplies(
    questionId: string,
    commentId: string,
    page = 0,
    size = 50,
  ): Promise<PageResponse<QuestionCommentResponse>> {
    const res = await http.get<ApiResponse<PageResponse<QuestionCommentResponse>>>(
      `/questions/${questionId}/comments/${commentId}/replies`,
      { params: { page, size } },
    );
    return res.data.data;
  },

  async createComment(
    questionId: string,
    payload: CreateQuestionCommentRequest,
  ): Promise<QuestionCommentResponse> {
    const res = await http.post<ApiResponse<QuestionCommentResponse>>(
      `/questions/${questionId}/comments`,
      payload,
    );
    return res.data.data;
  },

  async updateComment(
    questionId: string,
    commentId: string,
    payload: UpdateQuestionCommentRequest,
  ): Promise<QuestionCommentResponse> {
    const res = await http.put<ApiResponse<QuestionCommentResponse>>(
      `/questions/${questionId}/comments/${commentId}`,
      payload,
    );
    return res.data.data;
  },

  async deleteComment(questionId: string, commentId: string): Promise<void> {
    await http.delete(`/questions/${questionId}/comments/${commentId}`);
  },

  async togglePin(
    questionId: string,
    commentId: string,
    value: boolean,
  ): Promise<QuestionCommentResponse> {
    const res = await http.patch<ApiResponse<QuestionCommentResponse>>(
      `/questions/${questionId}/comments/${commentId}/pin`,
      { value },
    );
    return res.data.data;
  },

  async toggleResolve(
    questionId: string,
    commentId: string,
    value: boolean,
  ): Promise<QuestionCommentResponse> {
    const res = await http.patch<ApiResponse<QuestionCommentResponse>>(
      `/questions/${questionId}/comments/${commentId}/resolve`,
      { value },
    );
    return res.data.data;
  },

  async toggleOfficial(
    questionId: string,
    commentId: string,
    value: boolean,
  ): Promise<QuestionCommentResponse> {
    const res = await http.patch<ApiResponse<QuestionCommentResponse>>(
      `/questions/${questionId}/comments/${commentId}/official`,
      { value },
    );
    return res.data.data;
  },

  async listInbox(params?: {
    resolved?: boolean;
    questionId?: string;
    ownerId?: string;
    page?: number;
    size?: number;
    sortDir?: 'ASC' | 'DESC';
  }): Promise<PageResponse<CommentInboxItemResponse>> {
    const res = await http.get<ApiResponse<PageResponse<CommentInboxItemResponse>>>(
      '/comments/inbox',
      { params: compactParams(params) },
    );
    return res.data.data;
  },
};
