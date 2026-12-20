import { http } from '@/lib/http';
import type { ApiResponse } from '@/types/api';
import type {
  LessonDetailResponse,
  LessonItemResponse,
  LessonProgressResponse,
  LessonStatus,
  LessonSummaryInTreeResponse,
  SaveLessonItemRequest,
  SaveLessonRequest,
} from '@/types/course';

export const lessonsApi = {
  async createLesson(
    courseId: string,
    chapterId: string,
    payload: SaveLessonRequest,
  ): Promise<LessonDetailResponse> {
    const res = await http.post<ApiResponse<LessonDetailResponse>>(
      `/courses/${courseId}/chapters/${chapterId}/lessons`,
      payload,
    );
    return res.data.data;
  },

  async reorderLessons(
    courseId: string,
    chapterId: string,
    orderedIds: string[],
  ): Promise<LessonSummaryInTreeResponse[]> {
    const res = await http.put<ApiResponse<LessonSummaryInTreeResponse[]>>(
      `/courses/${courseId}/chapters/${chapterId}/lessons/reorder`,
      { orderedIds },
    );
    return res.data.data;
  },

  async getLesson(lessonId: string): Promise<LessonDetailResponse> {
    const res = await http.get<ApiResponse<LessonDetailResponse>>(
      `/lessons/${lessonId}`,
    );
    return res.data.data;
  },

  async updateLesson(
    lessonId: string,
    payload: SaveLessonRequest,
  ): Promise<LessonDetailResponse> {
    const res = await http.put<ApiResponse<LessonDetailResponse>>(
      `/lessons/${lessonId}`,
      payload,
    );
    return res.data.data;
  },

  async updateLessonStatus(
    lessonId: string,
    status: LessonStatus,
  ): Promise<LessonDetailResponse> {
    const res = await http.patch<ApiResponse<LessonDetailResponse>>(
      `/lessons/${lessonId}/status`,
      { status },
    );
    return res.data.data;
  },

  async deleteLesson(lessonId: string): Promise<void> {
    await http.delete(`/lessons/${lessonId}`);
  },

  async addLessonItem(
    lessonId: string,
    payload: SaveLessonItemRequest,
  ): Promise<LessonItemResponse> {
    const res = await http.post<ApiResponse<LessonItemResponse>>(
      `/lessons/${lessonId}/items`,
      payload,
    );
    return res.data.data;
  },

  async updateLessonItem(
    lessonId: string,
    itemId: string,
    payload: SaveLessonItemRequest,
  ): Promise<LessonItemResponse> {
    const res = await http.put<ApiResponse<LessonItemResponse>>(
      `/lessons/${lessonId}/items/${itemId}`,
      payload,
    );
    return res.data.data;
  },

  async reorderLessonItems(
    lessonId: string,
    orderedIds: string[],
  ): Promise<LessonItemResponse[]> {
    const res = await http.put<ApiResponse<LessonItemResponse[]>>(
      `/lessons/${lessonId}/items/reorder`,
      { orderedIds },
    );
    return res.data.data;
  },

  async deleteLessonItem(lessonId: string, itemId: string): Promise<void> {
    await http.delete(`/lessons/${lessonId}/items/${itemId}`);
  },

  async completeLessonItem(
    lessonId: string,
    itemId: string,
  ): Promise<LessonProgressResponse> {
    const res = await http.post<ApiResponse<LessonProgressResponse>>(
      `/lessons/${lessonId}/items/${itemId}/complete`,
    );
    return res.data.data;
  },

  async uncompleteLessonItem(
    lessonId: string,
    itemId: string,
  ): Promise<LessonProgressResponse> {
    const res = await http.delete<ApiResponse<LessonProgressResponse>>(
      `/lessons/${lessonId}/items/${itemId}/complete`,
    );
    return res.data.data;
  },
};
