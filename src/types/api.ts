export interface ApiResponse<T> {
  success: boolean;
  code: string;
  message: string;
  data: T;
  timestamp: string;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface ApiErrorResponse {
  success: boolean;
  code: string;
  message: string;
  errors?: Record<string, string> | Array<{ field?: string; message?: string }>;
  timestamp?: string;
}

export class AppApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors: Record<string, string>;

  constructor(
    message: string,
    status = 500,
    code = 'INTERNAL_ERROR',
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'AppApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}
