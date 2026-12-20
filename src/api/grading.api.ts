import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type { AttemptStatus } from '@/types/attempt';
import type {
  GradeAnswerRequest,
  GradingAdjustmentResponse,
  GradingAttemptDetailResponse,
  GradingQueueItemResponse,
  QuestionGradingEntryResponse,
} from '@/types/grading';

export interface GradingQueueParams {
  examSessionId?: string;
  classroomId?: string;
  status?: AttemptStatus | '';
  page?: number;
  size?: number;
}

export const gradingApi = {
  async listGradingQueue(
    params: GradingQueueParams = {},
  ): Promise<PageResponse<GradingQueueItemResponse>> {
    const res = await http.get<ApiResponse<PageResponse<GradingQueueItemResponse>>>(
      '/grading/queue',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async getAttemptForGrading(
    attemptId: string,
  ): Promise<GradingAttemptDetailResponse> {
    const res = await http.get<ApiResponse<GradingAttemptDetailResponse>>(
      `/grading/attempts/${attemptId}`,
    );
    return res.data.data;
  },

  async listQuestionResponses(
    sessionId: string,
    questionId: string,
    anonymous = false,
  ): Promise<QuestionGradingEntryResponse[]> {
    const res = await http.get<ApiResponse<QuestionGradingEntryResponse[]>>(
      `/grading/sessions/${sessionId}/questions/${questionId}`,
      { params: { anonymous } },
    );
    return res.data.data;
  },

  async gradeAnswer(
    attemptId: string,
    answerId: string,
    payload: GradeAnswerRequest,
  ): Promise<GradingAttemptDetailResponse> {
    const res = await http.put<ApiResponse<GradingAttemptDetailResponse>>(
      `/grading/attempts/${attemptId}/answers/${answerId}`,
      payload,
    );
    return res.data.data;
  },

  async regradeAttempt(
    attemptId: string,
    overrideManual = false,
  ): Promise<GradingAttemptDetailResponse> {
    const res = await http.post<ApiResponse<GradingAttemptDetailResponse>>(
      `/grading/attempts/${attemptId}/regrade`,
      {},
      { params: { overrideManual } },
    );
    return res.data.data;
  },

  async publishSessionGrades(
    sessionId: string,
  ): Promise<Record<string, number>> {
    const res = await http.post<ApiResponse<Record<string, number>>>(
      `/grading/sessions/${sessionId}/publish`,
    );
    return res.data.data;
  },

  async listAdjustments(
    attemptId: string,
  ): Promise<GradingAdjustmentResponse[]> {
    const res = await http.get<ApiResponse<GradingAdjustmentResponse[]>>(
      `/grading/attempts/${attemptId}/adjustments`,
    );
    return res.data.data;
  },
};
