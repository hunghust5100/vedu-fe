import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { queryClient } from '@/lib/queryClient';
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
let handlingAuthFailure = false;

async function performTokenRefresh(): Promise<string | null> {
  const { refreshToken, setSession, clearSession } = useAuthStore.getState();
  if (!refreshToken) {
    clearSession();
    queryClient.clear();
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
      queryClient.clear();
      return null;
    }
    handlingAuthFailure = false;
    setSession(authData);
    return authData.accessToken;
  } catch {
    clearSession();
    queryClient.clear();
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

const ERROR_CODE_MESSAGES: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: 'Sai tài khoản hoặc mật khẩu',
  AUTH_ACCOUNT_TEMPORARILY_LOCKED:
    'Tài khoản bị khóa tạm 30 phút do nhập sai quá 5 lần',
  AUTH_ACCOUNT_LOCKED: 'Tài khoản đã bị khóa',
  AUTH_ACCOUNT_DISABLED: 'Tài khoản hiện không hoạt động',
  FORBIDDEN: 'Không có quyền thực hiện thao tác',
  CONFLICT: 'Dữ liệu đã thay đổi bởi thao tác khác, vui lòng tải lại',
  DATA_INTEGRITY_VIOLATION: 'Dữ liệu bị trùng hoặc vi phạm ràng buộc hệ thống',
  FILE_TOO_LARGE: 'Dung lượng tệp vượt quá giới hạn cho phép',
  FILE_UNSUPPORTED_TYPE: 'Định dạng tệp không được hỗ trợ',
  FILE_CATEGORY_NOT_ALLOWED: 'Bạn không có quyền tải tệp thuộc phân loại này',
  EXAM_IN_USE: 'Đề thi đang được sử dụng trong khóa học hoặc kỳ thi',
  EXAM_MATRIX_INSUFFICIENT_QUESTIONS:
    'Ngân hàng câu hỏi không đủ số lượng đáp ứng ma trận',
  CLASSROOM_JOIN_CODE_INVALID: 'Mã tham gia lớp không hợp lệ hoặc đã tắt',
  CLASSROOM_FULL: 'Lớp học đã đủ sĩ số tối đa',
  CLASSROOM_IN_USE: 'Không thể xóa lớp học khi vẫn còn khóa học bên trong',
  CLASSROOM_MEMBER_ALREADY_EXISTS:
    'Người dùng đã là thành viên hoặc đang chờ duyệt trong lớp',
  LESSON_LOCKED: 'Bài học chưa mở khóa, vui lòng hoàn thành điều kiện trước đó',
  EXAM_SESSION_NOT_OPEN: 'Kỳ thi chưa đến giờ mở đề',
  EXAM_SESSION_CLOSED: 'Kỳ thi đã kết thúc nhận bài',
  EXAM_SESSION_PASSWORD_INVALID: 'Mật khẩu phòng thi không chính xác',
  EXAM_SESSION_MAX_ATTEMPTS_REACHED: 'Bạn đã hết lượt làm bài cho kỳ thi này',
  EXAM_SESSION_IN_USE: 'Không thể xóa kỳ thi đang được gắn hoặc đã có bài làm',
  ATTEMPT_EXPIRED: 'Đã hết thời gian làm bài',
  ATTEMPT_CHECK_NOT_ALLOWED: 'Lượt làm này không cho phép kiểm tra tức thì',
  GRADING_RESULT_HIDDEN: 'Kết quả kỳ thi hiện chưa được công bố',
  GRADING_INVALID_SCORE: 'Điểm chấm nằm ngoài phạm vi hợp lệ hoặc lệch rubric',
};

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
    const mappedMessage = ERROR_CODE_MESSAGES[code];
    const message =
      mappedMessage ||
      (status === 403 ? ERROR_CODE_MESSAGES.FORBIDDEN : data?.message) ||
      'Yêu cầu thất bại';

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
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');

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

      if (!handlingAuthFailure) {
        handlingAuthFailure = true;
        toast.warning('Phiên đăng nhập đã hết hạn');
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.assign('/login');
        }
        window.setTimeout(() => {
          handlingAuthFailure = false;
        }, 2000);
      }
      return Promise.reject(toAppApiError(error));
    }

    return Promise.reject(toAppApiError(error));
  },
);
