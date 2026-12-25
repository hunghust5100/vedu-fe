import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type { ContentVisibility } from '@/types/content';
import type {
  CreateExamMatrixRequest,
  ExamMatrixResponse,
  ExamMatrixStatus,
  ExamMatrixSummaryResponse,
  GeneratedExamFromMatrixResponse,
  GenerateFromInlineMatrixRequest,
  GenerateFromSavedMatrixRequest,
  MatrixAvailabilityRequest,
  MatrixAvailabilityResponse,
  MatrixBankSummaryResponse,
  MatrixPreviewResponse,
  MatrixVisibilityScope,
  UpdateExamMatrixRequest,
} from '@/types/examMatrix';

export interface ExamMatrixSearchParams {
  keyword?: string;
  numericId?: number;
  subject?: string;
  grade?: string;
  examType?: string;
  status?: ExamMatrixStatus | '';
  visibility?: ContentVisibility | '';
  ownerId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export interface MatrixBankSummaryParams {
  subject?: string;
  grade?: string;
  topicId?: string;
  includeSubTopics?: boolean;
  visibilityScope?: MatrixVisibilityScope;
}

function parseSeedSafeResponse(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const safe = raw.replace(/"seed"\s*:\s*(-?\d+)/g, '"seed":"$1"');
  try {
    return JSON.parse(safe);
  } catch {
    return raw;
  }
}

function serializeSeedSafeRequest(data: unknown): unknown {
  if (data === undefined || data === null) return data;
  if (typeof data === 'string') return data;
  const json = JSON.stringify(data);
  return json.replace(/"seed"\s*:\s*"(-?\d+)"/g, '"seed":$1');
}

export const examMatricesApi = {
  async searchMatrices(
    params: ExamMatrixSearchParams = {},
  ): Promise<PageResponse<ExamMatrixSummaryResponse>> {
    const res = await http.get<ApiResponse<PageResponse<ExamMatrixSummaryResponse>>>(
      '/exam-matrices',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async getBankSummary(
    params: MatrixBankSummaryParams = {},
  ): Promise<MatrixBankSummaryResponse> {
    const res = await http.get<ApiResponse<MatrixBankSummaryResponse>>(
      '/exam-matrices/bank-summary',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async getMatrix(id: string, resolveMediaUrls = true): Promise<ExamMatrixResponse> {
    const res = await http.get<ApiResponse<ExamMatrixResponse>>(
      `/exam-matrices/${id}`,
      { params: { resolveMediaUrls } },
    );
    return res.data.data;
  },

  async getMatrixByNumber(
    numericId: number,
    resolveMediaUrls = true,
  ): Promise<ExamMatrixResponse> {
    const res = await http.get<ApiResponse<ExamMatrixResponse>>(
      `/exam-matrices/by-number/${numericId}`,
      { params: { resolveMediaUrls } },
    );
    return res.data.data;
  },

  async createMatrix(payload: CreateExamMatrixRequest): Promise<ExamMatrixResponse> {
    const res = await http.post<ApiResponse<ExamMatrixResponse>>(
      '/exam-matrices',
      payload,
    );
    return res.data.data;
  },

  async updateMatrix(
    id: string,
    payload: UpdateExamMatrixRequest,
  ): Promise<ExamMatrixResponse> {
    const res = await http.put<ApiResponse<ExamMatrixResponse>>(
      `/exam-matrices/${id}`,
      payload,
    );
    return res.data.data;
  },

  async cloneMatrix(id: string): Promise<ExamMatrixResponse> {
    const res = await http.post<ApiResponse<ExamMatrixResponse>>(
      `/exam-matrices/${id}/clone`,
    );
    return res.data.data;
  },

  async deleteMatrix(id: string): Promise<void> {
    await http.delete(`/exam-matrices/${id}`);
  },

  async checkSavedAvailability(
    id: string,
    visibilityScope: MatrixVisibilityScope = 'ALL_ACCESSIBLE',
  ): Promise<MatrixAvailabilityResponse> {
    const res = await http.get<ApiResponse<MatrixAvailabilityResponse>>(
      `/exam-matrices/${id}/availability`,
      { params: { visibilityScope } },
    );
    return res.data.data;
  },

  async checkInlineAvailability(
    payload: MatrixAvailabilityRequest,
  ): Promise<MatrixAvailabilityResponse> {
    const res = await http.post<ApiResponse<MatrixAvailabilityResponse>>(
      '/exam-matrices/availability',
      payload,
      {
        transformRequest: [serializeSeedSafeRequest],
      },
    );
    return res.data.data;
  },

  async previewSavedMatrix(
    id: string,
    payload?: GenerateFromSavedMatrixRequest,
  ): Promise<MatrixPreviewResponse> {
    const res = await http.post<ApiResponse<MatrixPreviewResponse>>(
      `/exam-matrices/${id}/preview`,
      payload ?? {},
      {
        transformRequest: [serializeSeedSafeRequest],
        transformResponse: [parseSeedSafeResponse],
      },
    );
    return res.data.data;
  },

  async previewInlineMatrix(
    payload: MatrixAvailabilityRequest,
  ): Promise<MatrixPreviewResponse> {
    const res = await http.post<ApiResponse<MatrixPreviewResponse>>(
      '/exam-matrices/preview',
      payload,
      {
        transformRequest: [serializeSeedSafeRequest],
        transformResponse: [parseSeedSafeResponse],
      },
    );
    return res.data.data;
  },

  async generateFromSavedMatrix(
    id: string,
    payload?: GenerateFromSavedMatrixRequest,
  ): Promise<GeneratedExamFromMatrixResponse> {
    const res = await http.post<ApiResponse<GeneratedExamFromMatrixResponse>>(
      `/exam-matrices/${id}/generate`,
      payload ?? {},
      {
        transformRequest: [serializeSeedSafeRequest],
        transformResponse: [parseSeedSafeResponse],
      },
    );
    return res.data.data;
  },

  async generateFromInlineMatrix(
    payload: GenerateFromInlineMatrixRequest,
  ): Promise<GeneratedExamFromMatrixResponse> {
    const res = await http.post<ApiResponse<GeneratedExamFromMatrixResponse>>(
      '/exam-matrices/generate',
      payload,
      {
        transformRequest: [serializeSeedSafeRequest],
        transformResponse: [parseSeedSafeResponse],
      },
    );
    return res.data.data;
  },
};
