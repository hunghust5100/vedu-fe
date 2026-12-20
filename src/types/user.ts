import type { UserRole, UserStatus } from './auth';

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
  dateOfBirth?: string;
  role?: UserRole;
}

export interface UpdateUserRequest {
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
  dateOfBirth?: string;
  role?: UserRole;
}

export interface UpdateUserStatusRequest {
  status: UserStatus;
}

export interface AdminResetPasswordRequest {
  newPassword: string;
}
