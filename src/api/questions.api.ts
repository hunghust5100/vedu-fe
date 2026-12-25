import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type { ContentVisibility } from '@/types/content';
import type {
  CreateQuestionRequest,
  QuestionDifficulty,
  QuestionResponse,
  QuestionStatus,
  QuestionSummaryResponse,
  QuestionType,
  UpdateQuestionRequest,
} from '@/types/question';
import type { EducationLevel } from '@/types/topic';

export interface QuestionSearchParams {
  keyword?: string;
  numericId?: number;
  type?: QuestionType | '';
  subject?: string;
  grade?: string;
  difficulty?: QuestionDifficulty | '';
  difficultyLevel?: number;
  topicId?: string;
  includeSubTopics?: boolean;
  educationLevel?: EducationLevel | '';
  status?: QuestionStatus | '';
  visibility?: ContentVisibility | '';
  tag?: string;
  ownerId?: string;
  excludeIds?: string[];
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const questionsApi = {
  async searchQuestions(
    params: QuestionSearchParams = {},
  ): Promise<PageResponse<QuestionSummaryResponse>> {
    const res = await http.get<ApiResponse<PageResponse<QuestionSummaryResponse>>>(
      '/questions',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async searchQuestionsDetailed(
    params: QuestionSearchParams & { resolveMediaUrls?: boolean } = {},
  ): Promise<PageResponse<QuestionResponse>> {
    const res = await http.get<ApiResponse<PageResponse<QuestionResponse>>>(
      '/questions/detailed',
      { params: compactParams({ resolveMediaUrls: true, ...params }) },
    );
    return res.data.data;
  },

  async getQuestion(id: string, resolveMediaUrls = true): Promise<QuestionResponse> {
    const res = await http.get<ApiResponse<QuestionResponse>>(`/questions/${id}`, {
      params: { resolveMediaUrls },
    });
    return res.data.data;
  },

  async getQuestionByNumber(
    numericId: number,
    resolveMediaUrls = true,
  ): Promise<QuestionResponse> {
    const res = await http.get<ApiResponse<QuestionResponse>>(
      `/questions/by-number/${numericId}`,
      { params: { resolveMediaUrls } },
    );
    return res.data.data;
  },

  async createQuestion(payload: CreateQuestionRequest): Promise<QuestionResponse> {
    const res = await http.post<ApiResponse<QuestionResponse>>('/questions', payload);
    return res.data.data;
  },

  async updateQuestion(
    id: string,
    payload: UpdateQuestionRequest,
  ): Promise<QuestionResponse> {
    const res = await http.put<ApiResponse<QuestionResponse>>(`/questions/${id}`, payload);
    return res.data.data;
  },

  async cloneQuestion(id: string): Promise<QuestionResponse> {
    const res = await http.post<ApiResponse<QuestionResponse>>(`/questions/${id}/clone`);
    return res.data.data;
  },

  async deleteQuestion(id: string): Promise<void> {
    await http.delete(`/questions/${id}`);
  },
};
