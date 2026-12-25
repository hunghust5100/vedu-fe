import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type { ExamFullResponse } from '@/types/exam';
import type {
  AiCatalogOptionResponse,
  AiCatalogServiceResponse,
  AiServiceJobLogResponse,
  CreateOcrJobRequest,
  ImportOcrExamRequest,
  OcrJobResponse,
  OcrJobStatus,
  OcrJobSummaryResponse,
} from '@/types/ocr';

export interface OcrJobSearchParams {
  keyword?: string;
  status?: OcrJobStatus | '';
  sourceFileId?: string;
  imported?: boolean;
  ownerId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const ocrApi = {
  async getCatalog(): Promise<AiCatalogServiceResponse> {
    const res = await http.get<ApiResponse<AiCatalogServiceResponse>>('/ocr/catalog');
    return res.data.data;
  },

  async listConfigs(): Promise<AiCatalogOptionResponse[]> {
    const res = await http.get<ApiResponse<AiCatalogOptionResponse[]>>('/ocr/configs');
    return res.data.data;
  },

  async submitJob(payload: CreateOcrJobRequest): Promise<OcrJobResponse> {
    const res = await http.post<ApiResponse<OcrJobResponse>>('/ocr/jobs', payload, {
      timeout: payload.sync ? 310_000 : undefined,
    });
    return res.data.data;
  },

  async uploadAndSubmitJob(
    file: File,
    params?: {
      configCode?: string;
      sync?: boolean;
      autoImport?: boolean;
    },
  ): Promise<OcrJobResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await http.post<ApiResponse<OcrJobResponse>>('/ocr/jobs/upload', formData, {
      params: compactParams(params),
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: params?.sync ? 310_000 : undefined,
    });
    return res.data.data;
  },

  async searchJobs(params: OcrJobSearchParams = {}): Promise<PageResponse<OcrJobSummaryResponse>> {
    const res = await http.get<ApiResponse<PageResponse<OcrJobSummaryResponse>>>('/ocr/jobs', {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async getJob(id: string): Promise<OcrJobResponse> {
    const res = await http.get<ApiResponse<OcrJobResponse>>(`/ocr/jobs/${id}`);
    return res.data.data;
  },

  async getJobLogs(id: string, limit?: number): Promise<AiServiceJobLogResponse[]> {
    const res = await http.get<ApiResponse<AiServiceJobLogResponse[]>>(`/ocr/jobs/${id}/logs`, {
      params: compactParams({ limit }),
    });
    return res.data.data;
  },

  async syncJob(id: string): Promise<OcrJobResponse> {
    const res = await http.post<ApiResponse<OcrJobResponse>>(`/ocr/jobs/${id}/sync`);
    return res.data.data;
  },

  async importExam(id: string, payload?: ImportOcrExamRequest): Promise<ExamFullResponse> {
    const res = await http.post<ApiResponse<ExamFullResponse>>(
      `/ocr/jobs/${id}/import-exam`,
      payload ?? {},
    );
    return res.data.data;
  },

  async deleteJob(id: string): Promise<void> {
    await http.delete(`/ocr/jobs/${id}`);
  },
};
