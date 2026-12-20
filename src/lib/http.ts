import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { AppApiError, type ApiErrorResponse, type ApiResponse } from '@/types/api';
import type { AuthResponse } from '@/types/auth';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise: Promise<string | null> | null = null;

async function performTokenRefresh(): Promise<string | null> {
  const { refreshToken, setSession, clearSession } = useAuthStore.getState();
  if (!refreshToken) {
    clearSession();
    return null;
  }

  try {
    const res = await axios.post<ApiResponse<AuthResponse>>(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json' }, timeout: 15000 },
    );
    const authData = res.data?.data;
    if (!authData?.accessToken) {
      clearSession();
      return null;
    }
    setSession(authData);
    return authData.accessToken;
  } catch {
    clearSession();
    return null;
  }
}

export function extractFieldErrors(
  errors?: ApiErrorResponse['errors'],
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!errors) return result;

  if (Array.isArray(errors)) {
    for (const item of errors) {
      if (item?.field && item?.message && !result[item.field]) {
        result[item.field] = item.message;
      }
    }
    return result;
  }

  if (typeof errors === 'object') {
    for (const [k, v] of Object.entries(errors)) {
      if (typeof v === 'string') {
        result[k] = v;
      }
    }
  }
  return result;
}

export function toAppApiError(error: unknown): AppApiError {
  if (error instanceof AppApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorResponse>;
    if (!axiosErr.response) {
      return new AppApiError(
        'Không thể kết nối đến máy chủ',
        0,
        'NETWORK_ERROR',
      );
    }

    const { status, data } = axiosErr.response;
    const code = data?.code || 'INTERNAL_ERROR';
    const fieldErrors = extractFieldErrors(data?.errors);
    let message = data?.message || 'Yêu cầu thất bại';

    if (code === 'AUTH_INVALID_CREDENTIALS') {
      message = 'Sai tài khoản hoặc mật khẩu';
    } else if (code === 'AUTH_ACCOUNT_TEMPORARILY_LOCKED') {
      message = 'Tài khoản bị khóa tạm 30 phút do nhập sai quá 5 lần';
    } else if (code === 'AUTH_ACCOUNT_LOCKED') {
      message = 'Tài khoản đã bị khóa';
    } else if (code === 'FORBIDDEN' || status === 403) {
      message = 'Không có quyền thực hiện thao tác';
    }

    return new AppApiError(message, status, code, fieldErrors);
  }

  if (error instanceof Error) {
    return new AppApiError(error.message, 500, 'UNKNOWN_ERROR');
  }
  return new AppApiError('Đã xảy ra lỗi không xác định', 500, 'UNKNOWN_ERROR');
}

http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url || '';

    const isAuthPublicEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthPublicEndpoint) {
      originalRequest._retry = true;

      if (!refreshPromise) {
        refreshPromise = performTokenRefresh().finally(() => {
          refreshPromise = null;
        });
      }

      const nextToken = await refreshPromise;
      if (nextToken) {
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return http(originalRequest);
      }

      toast.warning('Phiên đăng nhập đã hết hạn');
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
      return Promise.reject(toAppApiError(error));
    }

    return Promise.reject(toAppApiError(error));
  },
);
