import { http } from '@/lib/http';
import type { ApiResponse } from '@/types/api';
import type {
  CloneCourseRequest,
  CourseChapterResponse,
  CourseDetailResponse,
  CourseProgressOverviewResponse,
  CourseStatus,
  CourseSummaryResponse,
  CreateCourseRequest,
  SaveChapterRequest,
  UpdateCourseRequest,
} from '@/types/course';

export const coursesApi = {
  async createCourse(
    classroomId: string,
    payload: CreateCourseRequest,
  ): Promise<CourseSummaryResponse> {
    const res = await http.post<ApiResponse<CourseSummaryResponse>>(
      `/classrooms/${classroomId}/courses`,
      payload,
    );
    return res.data.data;
  },

  async listCoursesByClassroom(
    classroomId: string,
  ): Promise<CourseSummaryResponse[]> {
    const res = await http.get<ApiResponse<CourseSummaryResponse[]>>(
      `/classrooms/${classroomId}/courses`,
    );
    return res.data.data;
  },

  async reorderCourses(
    classroomId: string,
    orderedIds: string[],
  ): Promise<CourseSummaryResponse[]> {
    const res = await http.put<ApiResponse<CourseSummaryResponse[]>>(
      `/classrooms/${classroomId}/courses/reorder`,
      { orderedIds },
    );
    return res.data.data;
  },

  async getCourse(courseId: string): Promise<CourseDetailResponse> {
    const res = await http.get<ApiResponse<CourseDetailResponse>>(
      `/courses/${courseId}`,
    );
    return res.data.data;
  },

  async getCourseByNumber(numericId: number): Promise<CourseDetailResponse> {
    const res = await http.get<ApiResponse<CourseDetailResponse>>(
      `/courses/by-number/${numericId}`,
    );
    return res.data.data;
  },

  async updateCourse(
    courseId: string,
    payload: UpdateCourseRequest,
  ): Promise<CourseDetailResponse> {
    const res = await http.put<ApiResponse<CourseDetailResponse>>(
      `/courses/${courseId}`,
      payload,
    );
    return res.data.data;
  },

  async updateCourseStatus(
    courseId: string,
    status: CourseStatus,
  ): Promise<CourseDetailResponse> {
    const res = await http.patch<ApiResponse<CourseDetailResponse>>(
      `/courses/${courseId}/status`,
      { status },
    );
    return res.data.data;
  },

  async cloneCourse(
    courseId: string,
    payload: CloneCourseRequest,
  ): Promise<CourseDetailResponse> {
    const res = await http.post<ApiResponse<CourseDetailResponse>>(
      `/courses/${courseId}/clone`,
      payload,
    );
    return res.data.data;
  },

  async deleteCourse(courseId: string): Promise<void> {
    await http.delete(`/courses/${courseId}`);
  },

  async addChapter(
    courseId: string,
    payload: SaveChapterRequest,
  ): Promise<CourseChapterResponse> {
    const res = await http.post<ApiResponse<CourseChapterResponse>>(
      `/courses/${courseId}/chapters`,
      payload,
    );
    return res.data.data;
  },

  async updateChapter(
    courseId: string,
    chapterId: string,
    payload: SaveChapterRequest,
  ): Promise<CourseChapterResponse> {
    const res = await http.put<ApiResponse<CourseChapterResponse>>(
      `/courses/${courseId}/chapters/${chapterId}`,
      payload,
    );
    return res.data.data;
  },

  async reorderChapters(
    courseId: string,
    orderedIds: string[],
  ): Promise<CourseChapterResponse[]> {
    const res = await http.put<ApiResponse<CourseChapterResponse[]>>(
      `/courses/${courseId}/chapters/reorder`,
      { orderedIds },
    );
    return res.data.data;
  },

  async deleteChapter(courseId: string, chapterId: string): Promise<void> {
    await http.delete(`/courses/${courseId}/chapters/${chapterId}`);
  },

  async getCourseProgress(
    courseId: string,
  ): Promise<CourseProgressOverviewResponse> {
    const res = await http.get<ApiResponse<CourseProgressOverviewResponse>>(
      `/courses/${courseId}/progress`,
    );
    return res.data.data;
  },
};
