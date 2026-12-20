import { http } from '@/lib/http';
import type { ApiResponse, PageResponse } from '@/types/api';

export interface ExamSummaryItem {
  id: string;
  numericId: number;
  title: string;
  subject: string | null;
  grade: string | null;
  totalQuestions: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  visibility: 'PRIVATE' | 'PUBLIC';
  updatedAt: string;
}

export interface CommentInboxSummaryItem {
  id: string;
  questionId: string;
  questionNumericId: number | null;
  questionPreview: string;
  topicFullPath: string | null;
  content: string;
  resolved: boolean;
  createdAt: string;
}

export interface OutboxStatsSummary {
  pending: number;
  processing: number;
  processed: number;
  dead: number;
}

export const overviewApi = {
  async getRecentExams(size = 8): Promise<PageResponse<ExamSummaryItem>> {
    const res = await http.get<ApiResponse<PageResponse<ExamSummaryItem>>>('/exams', {
      params: { page: 0, size, sortBy: 'updatedAt', sortDir: 'DESC' },
    });
    return res.data.data;
  },

  async getQuestionTotal(): Promise<number> {
    const res = await http.get<ApiResponse<PageResponse<unknown>>>('/questions', {
      params: { page: 0, size: 1 },
    });
    return res.data.data.totalElements;
  },

  async getTopicTotal(): Promise<number> {
    const res = await http.get<ApiResponse<PageResponse<unknown>>>('/topics', {
      params: { page: 0, size: 1 },
    });
    return res.data.data.totalElements;
  },

  async getInboxUnresolved(): Promise<PageResponse<CommentInboxSummaryItem>> {
    const res = await http.get<ApiResponse<PageResponse<CommentInboxSummaryItem>>>(
      '/comments/inbox',
      { params: { resolved: false, page: 0, size: 5 } },
    );
    return res.data.data;
  },

  async getOutboxStats(): Promise<OutboxStatsSummary> {
    const res = await http.get<ApiResponse<OutboxStatsSummary>>('/admin/outbox/stats');
    return res.data.data;
  },
};
