const RAW_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

function extractOrigin(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).origin;
    } catch {
      return '';
    }
  }
  return '';
}

export const API_ORIGIN = extractOrigin(RAW_API_BASE_URL);

/**
 * Chuẩn hóa URL ảnh/media:
 * - Giữ nguyên URL http(s) tuyệt đối.
 * - Với đường dẫn nội bộ `/api/v1/...`, tự ghép origin của backend (nếu `VITE_API_BASE_URL` có origin).
 * - Từ chối các scheme không an toàn (vd: `javascript:`, `data:`).
 */
export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/api/v1/')) {
    return API_ORIGIN ? `${API_ORIGIN}${trimmed}` : trimmed;
  }

  return null;
}
