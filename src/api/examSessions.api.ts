import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type {
  AssignExamSessionUsersRequest,
  CreateExamSessionRequest,
  ExamSessionAssigneeResponse,
  ExamSessionEligibilityResponse,
  ExamSessionResponse,
  ExamSessionScopeType,
  ExamSessionStatus,
  UpdateExamSessionRequest,
} from '@/types/examSession';

export interface ExamSessionSearchParams {
  keyword?: string;
  scopeType?: ExamSessionScopeType | '';
  classroomId?: string;
  courseId?: string;
  lessonId?: string;
  examId?: string;
  status?: ExamSessionStatus | '';
  ownerId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const examSessionsApi = {
  async createSession(
    payload: CreateExamSessionRequest,
  ): Promise<ExamSessionResponse> {
    const res = await http.post<ApiResponse<ExamSessionResponse>>(
      '/exam-sessions',
      payload,
    );
    return res.data.data;
  },

  async searchSessions(
    params: ExamSessionSearchParams = {},
  ): Promise<PageResponse<ExamSessionResponse>> {
    const res = await http.get<ApiResponse<PageResponse<ExamSessionResponse>>>(
      '/exam-sessions',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async getSession(id: string): Promise<ExamSessionResponse> {
    const res = await http.get<ApiResponse<ExamSessionResponse>>(
      `/exam-sessions/${id}`,
    );
    return res.data.data;
  },

  async getSessionByNumber(numericId: number): Promise<ExamSessionResponse> {
    const res = await http.get<ApiResponse<ExamSessionResponse>>(
      `/exam-sessions/by-number/${numericId}`,
    );
    return res.data.data;
  },

  async updateSession(
    id: string,
    payload: UpdateExamSessionRequest,
  ): Promise<ExamSessionResponse> {
    const res = await http.put<ApiResponse<ExamSessionResponse>>(
      `/exam-sessions/${id}`,
      payload,
    );
    return res.data.data;
  },

  async updateSessionStatus(
    id: string,
    status: ExamSessionStatus,
  ): Promise<ExamSessionResponse> {
    const res = await http.patch<ApiResponse<ExamSessionResponse>>(
      `/exam-sessions/${id}/status`,
      { status },
    );
    return res.data.data;
  },

  async deleteSession(id: string): Promise<void> {
    await http.delete(`/exam-sessions/${id}`);
  },

  async assignUsers(
    id: string,
    payload: AssignExamSessionUsersRequest,
  ): Promise<ExamSessionAssigneeResponse[]> {
    const res = await http.post<ApiResponse<ExamSessionAssigneeResponse[]>>(
      `/exam-sessions/${id}/assignees`,
      payload,
    );
    return res.data.data;
  },

  async unassignUser(id: string, userId: string): Promise<void> {
    await http.delete(`/exam-sessions/${id}/assignees/${userId}`);
  },

  async checkEligibility(id: string): Promise<ExamSessionEligibilityResponse> {
    const res = await http.get<ApiResponse<ExamSessionEligibilityResponse>>(
      `/exam-sessions/${id}/eligibility`,
    );
    return res.data.data;
  },
};
