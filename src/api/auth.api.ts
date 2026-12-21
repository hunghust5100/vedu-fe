import { http } from '@/lib/http';
import type { ApiResponse } from '@/types/api';
import type {
  AuthResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserResponse,
} from '@/types/auth';

export const authApi = {
  async login(payload: LoginRequest): Promise<AuthResponse> {
    const res = await http.post<ApiResponse<AuthResponse>>('/auth/login', payload);
    return res.data.data;
  },

  async register(payload: RegisterRequest): Promise<AuthResponse> {
    const res = await http.post<ApiResponse<AuthResponse>>('/auth/register', payload);
    return res.data.data;
  },

  async logout(refreshToken: string | null): Promise<void> {
    await http.post('/auth/logout', refreshToken ? { refreshToken } : {});
  },

  async getMe(): Promise<UserResponse> {
    const res = await http.get<ApiResponse<UserResponse>>('/auth/me');
    return res.data.data;
  },

  async updateMe(payload: UpdateProfileRequest): Promise<UserResponse> {
    const res = await http.put<ApiResponse<UserResponse>>('/auth/me', payload);
    return res.data.data;
  },

  async uploadMyAvatar(file: File): Promise<UserResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await http.post<ApiResponse<UserResponse>>('/auth/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async deleteMyAvatar(): Promise<UserResponse> {
    const res = await http.delete<ApiResponse<UserResponse>>('/auth/me/avatar');
    return res.data.data;
  },

  async changePassword(payload: ChangePasswordRequest): Promise<void> {
    await http.patch('/auth/me/password', payload);
  },
};
