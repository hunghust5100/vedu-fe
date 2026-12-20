export function compactParams<T extends object>(params?: T): Record<string, unknown> {
  if (!params) return {};
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length > 0) {
        result[key] = value.join(',');
      }
      continue;
    }
    result[key] = value;
  }
  return result;
}
