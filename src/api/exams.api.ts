import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type { ContentVisibility } from '@/types/content';
import type {
  CreateExamRequest,
  CreateExamSectionRequest,
  ExamDetailResponse,
  ExamFullResponse,
  ExamSectionDetailResponse,
  ExamSectionItemInput,
  ExamStatus,
  ExamSummaryResponse,
  ReorderExamSectionItemsRequest,
  UpdateExamRequest,
  UpdateExamSectionRequest,
} from '@/types/exam';

export interface ExamSearchParams {
  keyword?: string;
  numericId?: number;
  subject?: string;
  grade?: string;
  examType?: string;
  examCode?: string;
  schoolYear?: string;
  status?: ExamStatus | '';
  visibility?: ContentVisibility | '';
  ownerId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const examsApi = {
  async searchExams(params: ExamSearchParams = {}): Promise<PageResponse<ExamSummaryResponse>> {
    const res = await http.get<ApiResponse<PageResponse<ExamSummaryResponse>>>('/exams', {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async getExam(id: string, resolveMediaUrls = true): Promise<ExamDetailResponse> {
    const res = await http.get<ApiResponse<ExamDetailResponse>>(`/exams/${id}`, {
      params: { resolveMediaUrls },
    });
    return res.data.data;
  },

  async getExamByNumber(numericId: number, resolveMediaUrls = true): Promise<ExamDetailResponse> {
    const res = await http.get<ApiResponse<ExamDetailResponse>>(`/exams/by-number/${numericId}`, {
      params: { resolveMediaUrls },
    });
    return res.data.data;
  },

  async getExamFull(id: string, resolveMediaUrls = true): Promise<ExamFullResponse> {
    const res = await http.get<ApiResponse<ExamFullResponse>>(`/exams/${id}/full`, {
      params: { resolveMediaUrls },
    });
    return res.data.data;
  },

  async createExam(payload: CreateExamRequest): Promise<ExamFullResponse> {
    const res = await http.post<ApiResponse<ExamFullResponse>>('/exams', payload);
    return res.data.data;
  },

  async updateExam(id: string, payload: UpdateExamRequest): Promise<ExamDetailResponse> {
    const res = await http.put<ApiResponse<ExamDetailResponse>>(`/exams/${id}`, payload);
    return res.data.data;
  },

  async updateStatus(id: string, status: ExamStatus): Promise<ExamDetailResponse> {
    const res = await http.patch<ApiResponse<ExamDetailResponse>>(`/exams/${id}/status`, {
      status,
    });
    return res.data.data;
  },

  async cloneExam(id: string): Promise<ExamFullResponse> {
    const res = await http.post<ApiResponse<ExamFullResponse>>(`/exams/${id}/clone`);
    return res.data.data;
  },

  async deleteExam(id: string): Promise<void> {
    await http.delete(`/exams/${id}`);
  },

  async addSection(
    examId: string,
    payload: CreateExamSectionRequest,
  ): Promise<ExamSectionDetailResponse> {
    const res = await http.post<ApiResponse<ExamSectionDetailResponse>>(
      `/exams/${examId}/sections`,
      payload,
    );
    return res.data.data;
  },

  async updateSection(
    examId: string,
    sectionId: string,
    payload: UpdateExamSectionRequest,
  ): Promise<ExamSectionDetailResponse> {
    const res = await http.put<ApiResponse<ExamSectionDetailResponse>>(
      `/exams/${examId}/sections/${sectionId}`,
      payload,
    );
    return res.data.data;
  },

  async reorderSections(examId: string, sectionIds: string[]): Promise<ExamDetailResponse> {
    const res = await http.put<ApiResponse<ExamDetailResponse>>(
      `/exams/${examId}/sections/reorder`,
      { sectionIds },
    );
    return res.data.data;
  },

  async deleteSection(examId: string, sectionId: string): Promise<void> {
    await http.delete(`/exams/${examId}/sections/${sectionId}`);
  },

  async addItem(
    examId: string,
    sectionId: string,
    payload: ExamSectionItemInput,
  ): Promise<ExamSectionDetailResponse> {
    const res = await http.post<ApiResponse<ExamSectionDetailResponse>>(
      `/exams/${examId}/sections/${sectionId}/items`,
      payload,
    );
    return res.data.data;
  },

  async addItemsBatch(
    examId: string,
    sectionId: string,
    items: ExamSectionItemInput[],
  ): Promise<ExamSectionDetailResponse> {
    const res = await http.post<ApiResponse<ExamSectionDetailResponse>>(
      `/exams/${examId}/sections/${sectionId}/items/batch`,
      { items },
    );
    return res.data.data;
  },

  async reorderItems(
    examId: string,
    sectionId: string,
    payload: ReorderExamSectionItemsRequest,
  ): Promise<ExamSectionDetailResponse> {
    const res = await http.put<ApiResponse<ExamSectionDetailResponse>>(
      `/exams/${examId}/sections/${sectionId}/items/reorder`,
      payload,
    );
    return res.data.data;
  },

  async removeItem(examId: string, sectionId: string, itemId: string): Promise<void> {
    await http.delete(`/exams/${examId}/sections/${sectionId}/items/${itemId}`);
  },
};
