import type { StudentResponse } from '@/types/attempt';
import type { QuestionAnswer } from '@/types/question';

export function formatStudentResponseText(resp?: StudentResponse | null): string {
  if (!resp) return 'Chưa trả lời';
  switch (resp.type) {
    case 'SINGLE_CHOICE':
      return resp.key ? `Chọn ${resp.key}` : 'Chưa chọn';
    case 'MULTIPLE_CHOICE':
      return resp.keys?.length ? `Chọn: ${resp.keys.join(', ')}` : 'Chưa chọn';
    case 'TRUE_FALSE':
      return resp.value === null || resp.value === undefined
        ? 'Chưa chọn'
        : resp.value
          ? 'Đúng'
          : 'Sai';
    case 'TRUE_FALSE_MULTI': {
      const entries = Object.entries(resp.values || {});
      if (!entries.length) return 'Chưa chọn';
      return entries
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}) ${v ? 'Đúng' : 'Sai'}`)
        .join(' · ');
    }
    case 'SHORT_ANSWER':
      return resp.value?.trim() ? resp.value : 'Bỏ trống';
    case 'DRAG_AND_DROP': {
      const entries = Object.entries(resp.mappings || {});
      if (!entries.length) return 'Chưa ghép';
      return entries
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([blank, choice]) => `Ô ${blank} → ${choice}`)
        .join(' · ');
    }
    case 'ESSAY':
      return resp.text?.trim() ? resp.text : '(Bài tự luận không có nội dung chữ)';
  }
}

export function formatCorrectAnswerText(answer?: QuestionAnswer | null): string {
  if (!answer) return '—';
  switch (answer.type) {
    case 'SINGLE_CHOICE':
      return answer.key;
    case 'MULTIPLE_CHOICE':
      return (answer.keys ?? []).join(', ');
    case 'TRUE_FALSE':
      return answer.value ? 'Đúng' : 'Sai';
    case 'TRUE_FALSE_MULTI':
      return Object.entries(answer.values || {})
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}) ${v ? 'Đúng' : 'Sai'}`)
        .join(' · ');
    case 'SHORT_ANSWER':
      return [
        answer.value,
        answer.unit ? ` ${answer.unit}` : '',
        answer.acceptable?.length
          ? ` (chấp nhận: ${answer.acceptable.join(', ')})`
          : '',
      ].join('');
    case 'DRAG_AND_DROP':
      return Object.entries(answer.mappings || {})
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([blank, choice]) => `Ô ${blank} → ${choice}`)
        .join(' · ');
    case 'ESSAY':
      return 'Xem đáp án mẫu / biểu điểm';
  }
}

export function isResponseAnswered(
  resp?: StudentResponse | null,
  attachmentFileIds?: string[] | null,
): boolean {
  if (attachmentFileIds && attachmentFileIds.length > 0) return true;
  if (!resp) return false;
  switch (resp.type) {
    case 'SINGLE_CHOICE':
      return Boolean(resp.key);
    case 'MULTIPLE_CHOICE':
      return (resp.keys?.length ?? 0) > 0;
    case 'TRUE_FALSE':
      return resp.value !== null && resp.value !== undefined;
    case 'TRUE_FALSE_MULTI':
      return Object.keys(resp.values || {}).length > 0;
    case 'SHORT_ANSWER':
      return Boolean(resp.value && resp.value.trim().length > 0);
    case 'DRAG_AND_DROP':
      return Object.keys(resp.mappings || {}).length > 0;
    case 'ESSAY':
      return Boolean(resp.text && resp.text.trim().length > 0);
  }
}
