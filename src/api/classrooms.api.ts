import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type {
  AddClassroomMemberRequest,
  ClassroomDetailResponse,
  ClassroomMemberResponse,
  ClassroomMemberRole,
  ClassroomMemberStatus,
  ClassroomStatus,
  ClassroomSummaryResponse,
  CreateClassroomRequest,
  JoinCodeResponse,
  UpdateClassroomMemberRequest,
  UpdateClassroomRequest,
} from '@/types/classroom';

export interface ClassroomSearchParams {
  keyword?: string;
  subject?: string;
  grade?: string;
  schoolYear?: string;
  status?: ClassroomStatus | '';
  ownerId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export interface ClassroomMemberSearchParams {
  keyword?: string;
  memberRole?: ClassroomMemberRole | '';
  status?: ClassroomMemberStatus | '';
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const classroomsApi = {
  async createClassroom(
    payload: CreateClassroomRequest,
  ): Promise<ClassroomDetailResponse> {
    const res = await http.post<ApiResponse<ClassroomDetailResponse>>(
      '/classrooms',
      payload,
    );
    return res.data.data;
  },

  async searchClassrooms(
    params: ClassroomSearchParams = {},
  ): Promise<PageResponse<ClassroomSummaryResponse>> {
    const res = await http.get<ApiResponse<PageResponse<ClassroomSummaryResponse>>>(
      '/classrooms',
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async getClassroom(id: string): Promise<ClassroomDetailResponse> {
    const res = await http.get<ApiResponse<ClassroomDetailResponse>>(
      `/classrooms/${id}`,
    );
    return res.data.data;
  },

  async getClassroomByNumber(numericId: number): Promise<ClassroomDetailResponse> {
    const res = await http.get<ApiResponse<ClassroomDetailResponse>>(
      `/classrooms/by-number/${numericId}`,
    );
    return res.data.data;
  },

  async updateClassroom(
    id: string,
    payload: UpdateClassroomRequest,
  ): Promise<ClassroomDetailResponse> {
    const res = await http.put<ApiResponse<ClassroomDetailResponse>>(
      `/classrooms/${id}`,
      payload,
    );
    return res.data.data;
  },

  async updateClassroomStatus(
    id: string,
    status: ClassroomStatus,
  ): Promise<ClassroomDetailResponse> {
    const res = await http.patch<ApiResponse<ClassroomDetailResponse>>(
      `/classrooms/${id}/status`,
      { status },
    );
    return res.data.data;
  },

  async rotateJoinCode(id: string): Promise<JoinCodeResponse> {
    const res = await http.post<ApiResponse<JoinCodeResponse>>(
      `/classrooms/${id}/join-code/rotate`,
    );
    return res.data.data;
  },

  async joinClassroom(joinCode: string): Promise<ClassroomMemberResponse> {
    const res = await http.post<ApiResponse<ClassroomMemberResponse>>(
      '/classrooms/join',
      { joinCode },
    );
    return res.data.data;
  },

  async listMembers(
    id: string,
    params: ClassroomMemberSearchParams = {},
  ): Promise<PageResponse<ClassroomMemberResponse>> {
    const res = await http.get<ApiResponse<PageResponse<ClassroomMemberResponse>>>(
      `/classrooms/${id}/members`,
      { params: compactParams(params) },
    );
    return res.data.data;
  },

  async addMember(
    id: string,
    payload: AddClassroomMemberRequest,
  ): Promise<ClassroomMemberResponse> {
    const res = await http.post<ApiResponse<ClassroomMemberResponse>>(
      `/classrooms/${id}/members`,
      payload,
    );
    return res.data.data;
  },

  async updateMember(
    id: string,
    memberId: string,
    payload: UpdateClassroomMemberRequest,
  ): Promise<ClassroomMemberResponse> {
    const res = await http.patch<ApiResponse<ClassroomMemberResponse>>(
      `/classrooms/${id}/members/${memberId}`,
      payload,
    );
    return res.data.data;
  },

  async removeMember(id: string, memberId: string): Promise<void> {
    await http.delete(`/classrooms/${id}/members/${memberId}`);
  },

  async leaveClassroom(id: string): Promise<void> {
    await http.post(`/classrooms/${id}/leave`);
  },

  async deleteClassroom(id: string): Promise<void> {
    await http.delete(`/classrooms/${id}`);
  },
};
