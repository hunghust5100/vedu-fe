import { http } from '@/lib/http';
import type { ApiResponse } from '@/types/api';
import type {
  ClassroomGradebookResponse,
  ExamSessionAnalyticsResponse,
  ScoreboardResponse,
  StudentAnalyticsSummaryResponse,
} from '@/types/grading';

export const analyticsApi = {
  async getScoreboard(sessionId: string): Promise<ScoreboardResponse> {
    const res = await http.get<ApiResponse<ScoreboardResponse>>(
      `/exam-sessions/${sessionId}/scoreboard`,
    );
    return res.data.data;
  },

  async getMySummary(): Promise<StudentAnalyticsSummaryResponse> {
    const res = await http.get<ApiResponse<StudentAnalyticsSummaryResponse>>(
      '/analytics/my/summary',
    );
    return res.data.data;
  },

  async getExamSessionAnalytics(
    sessionId: string,
  ): Promise<ExamSessionAnalyticsResponse> {
    const res = await http.get<ApiResponse<ExamSessionAnalyticsResponse>>(
      `/analytics/exam-sessions/${sessionId}`,
    );
    return res.data.data;
  },

  async getClassroomGradebook(
    classroomId: string,
  ): Promise<ClassroomGradebookResponse> {
    const res = await http.get<ApiResponse<ClassroomGradebookResponse>>(
      `/analytics/classrooms/${classroomId}/gradebook`,
    );
    return res.data.data;
  },
};
