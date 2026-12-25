import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type { ContentVisibility } from '@/types/content';
import type {
  AddGroupQuestionsRequest,
  CreateQuestionGroupRequest,
  QuestionGroupResponse,
  QuestionGroupStatus,
  QuestionGroupSummaryResponse,
  ReorderGroupQuestionsRequest,
  UpdateQuestionGroupRequest,
} from '@/types/questionGroup';
import type { EducationLevel } from '@/types/topic';

export interface QuestionGroupSearchParams {
  keyword?: string;
  numericId?: number;
  subject?: string;
  grade?: string;
  topicId?: string;
  includeSubTopics?: boolean;
  educationLevel?: EducationLevel | '';
  status?: QuestionGroupStatus | '';
  visibility?: ContentVisibility | '';
  tag?: string;
  ownerId?: string;
  excludeIds?: string[];
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const questionGroupsApi = {
  async searchGroups(
    params: QuestionGroupSearchParams = {},
  ): Promise<PageResponse<QuestionGroupSummaryResponse>> {
    const res = await http.get<ApiResponse<PageResponse<QuestionGroupSummaryResponse>>>(
      '/question-groups',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async searchGroupsDetailed(
    params: QuestionGroupSearchParams & { resolveMediaUrls?: boolean } = {},
  ): Promise<PageResponse<QuestionGroupResponse>> {
    const res = await http.get<ApiResponse<PageResponse<QuestionGroupResponse>>>(
      '/question-groups/detailed',
      { params: compactParams({ resolveMediaUrls: true, ...params }) },
    );
    return res.data.data;
  },

  async getGroup(id: string, resolveMediaUrls = true): Promise<QuestionGroupResponse> {
    const res = await http.get<ApiResponse<QuestionGroupResponse>>(
      `/question-groups/${id}`,
      { params: { resolveMediaUrls } },
    );
    return res.data.data;
  },

  async getGroupByNumber(
    numericId: number,
    resolveMediaUrls = true,
  ): Promise<QuestionGroupResponse> {
    const res = await http.get<ApiResponse<QuestionGroupResponse>>(
      `/question-groups/by-number/${numericId}`,
      { params: { resolveMediaUrls } },
    );
    return res.data.data;
  },

  async createGroup(
    payload: CreateQuestionGroupRequest,
  ): Promise<QuestionGroupResponse> {
    const res = await http.post<ApiResponse<QuestionGroupResponse>>(
      '/question-groups',
      payload,
    );
    return res.data.data;
  },

  async updateGroup(
    id: string,
    payload: UpdateQuestionGroupRequest,
  ): Promise<QuestionGroupResponse> {
    const res = await http.put<ApiResponse<QuestionGroupResponse>>(
      `/question-groups/${id}`,
      payload,
    );
    return res.data.data;
  },

  async addQuestions(
    id: string,
    payload: AddGroupQuestionsRequest,
  ): Promise<QuestionGroupResponse> {
    const res = await http.post<ApiResponse<QuestionGroupResponse>>(
      `/question-groups/${id}/questions`,
      payload,
    );
    return res.data.data;
  },

  async reorderQuestions(
    id: string,
    payload: ReorderGroupQuestionsRequest,
  ): Promise<QuestionGroupResponse> {
    const res = await http.put<ApiResponse<QuestionGroupResponse>>(
      `/question-groups/${id}/questions/reorder`,
      payload,
    );
    return res.data.data;
  },

  async removeQuestion(id: string, questionId: string): Promise<QuestionGroupResponse> {
    const res = await http.delete<ApiResponse<QuestionGroupResponse>>(
      `/question-groups/${id}/questions/${questionId}`,
    );
    return res.data.data;
  },

  async deleteGroup(id: string): Promise<void> {
    await http.delete(`/question-groups/${id}`);
  },
};
