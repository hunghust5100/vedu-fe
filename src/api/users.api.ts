import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type { UserResponse, UserRole, UserStatus } from '@/types/auth';
import type {
  AdminResetPasswordRequest,
  CreateUserRequest,
  UpdateUserRequest,
  UpdateUserStatusRequest,
} from '@/types/user';

export interface UserSearchParams {
  keyword?: string;
  role?: UserRole | '';
  status?: UserStatus | '';
  emailVerified?: boolean;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const usersApi = {
  async searchUsers(params: UserSearchParams = {}): Promise<PageResponse<UserResponse>> {
    const res = await http.get<ApiResponse<PageResponse<UserResponse>>>('/users', {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async getUser(id: string): Promise<UserResponse> {
    const res = await http.get<ApiResponse<UserResponse>>(`/users/${id}`);
    return res.data.data;
  },

  async createUser(payload: CreateUserRequest): Promise<UserResponse> {
    const res = await http.post<ApiResponse<UserResponse>>('/users', payload);
    return res.data.data;
  },

  async updateUser(id: string, payload: UpdateUserRequest): Promise<UserResponse> {
    const res = await http.put<ApiResponse<UserResponse>>(`/users/${id}`, payload);
    return res.data.data;
  },

  async updateStatus(id: string, payload: UpdateUserStatusRequest): Promise<UserResponse> {
    const res = await http.patch<ApiResponse<UserResponse>>(`/users/${id}/status`, payload);
    return res.data.data;
  },

  async resetPassword(id: string, payload: AdminResetPasswordRequest): Promise<void> {
    await http.patch(`/users/${id}/password`, payload);
  },

  async unlockUser(id: string): Promise<UserResponse> {
    const res = await http.post<ApiResponse<UserResponse>>(`/users/${id}/unlock`);
    return res.data.data;
  },

  async deleteUser(id: string): Promise<void> {
    await http.delete(`/users/${id}`);
  },
};
