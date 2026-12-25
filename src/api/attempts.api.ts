import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type {
  AttemptMode,
  AttemptPaperResponse,
  AttemptResultResponse,
  AttemptStatus,
  AttemptSummaryResponse,
  CheckPracticeAnswerRequest,
  CheckPracticeAnswerResponse,
  LogAttemptEventRequest,
  SaveAttemptAnswersRequest,
  StartPracticeAttemptRequest,
  StartSessionAttemptRequest,
} from '@/types/attempt';

export interface MyAttemptsParams {
  mode?: AttemptMode | '';
  examId?: string;
  examSessionId?: string;
  status?: AttemptStatus | '';
  page?: number;
  size?: number;
}

export const attemptsApi = {
  async startSessionAttempt(
    sessionId: string,
    payload?: StartSessionAttemptRequest,
  ): Promise<AttemptPaperResponse> {
    const res = await http.post<ApiResponse<AttemptPaperResponse>>(
      `/exam-sessions/${sessionId}/attempts`,
      payload ?? {},
    );
    return res.data.data;
  },

  async startPracticeAttempt(
    examId: string,
    payload?: StartPracticeAttemptRequest,
  ): Promise<AttemptPaperResponse> {
    const res = await http.post<ApiResponse<AttemptPaperResponse>>(
      `/practice/exams/${examId}/attempts`,
      payload ?? {},
    );
    return res.data.data;
  },

  async listMyAttempts(
    params: MyAttemptsParams = {},
  ): Promise<PageResponse<AttemptSummaryResponse>> {
    const res = await http.get<ApiResponse<PageResponse<AttemptSummaryResponse>>>(
      '/attempts/my',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async getAttemptPaper(id: string): Promise<AttemptPaperResponse> {
    const res = await http.get<ApiResponse<AttemptPaperResponse>>(
      `/attempts/${id}`,
    );
    return res.data.data;
  },

  async getAttemptPaperWithMeta(
    id: string,
  ): Promise<{ paper: AttemptPaperResponse; serverTimeMs: number | null }> {
    const res = await http.get<ApiResponse<AttemptPaperResponse>>(
      `/attempts/${id}`,
    );
    const ts = res.data?.timestamp ? Date.parse(res.data.timestamp) : NaN;
    const headerDate = res.headers?.date ? Date.parse(String(res.headers.date)) : NaN;
    const serverTimeMs = Number.isFinite(ts)
      ? ts
      : Number.isFinite(headerDate)
        ? headerDate
        : null;
    return { paper: res.data.data, serverTimeMs };
  },

  async saveAnswers(
    id: string,
    payload: SaveAttemptAnswersRequest,
  ): Promise<AttemptPaperResponse> {
    const res = await http.put<ApiResponse<AttemptPaperResponse>>(
      `/attempts/${id}/answers`,
      payload,
    );
    return res.data.data;
  },

  async checkPracticeAnswer(
    id: string,
    questionId: string,
    payload?: CheckPracticeAnswerRequest,
  ): Promise<CheckPracticeAnswerResponse> {
    const res = await http.post<ApiResponse<CheckPracticeAnswerResponse>>(
      `/attempts/${id}/answers/${questionId}/check`,
      payload ?? {},
    );
    return res.data.data;
  },

  async logEvent(id: string, payload: LogAttemptEventRequest): Promise<void> {
    await http.post(`/attempts/${id}/events`, payload);
  },

  async submitAttempt(id: string): Promise<AttemptResultResponse> {
    const res = await http.post<ApiResponse<AttemptResultResponse>>(
      `/attempts/${id}/submit`,
    );
    return res.data.data;
  },

  async getAttemptResult(id: string): Promise<AttemptResultResponse> {
    const res = await http.get<ApiResponse<AttemptResultResponse>>(
      `/attempts/${id}/result`,
    );
    return res.data.data;
  },
};
