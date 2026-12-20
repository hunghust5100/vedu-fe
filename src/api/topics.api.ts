import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type {
  CreateTopicRequest,
  EducationLevel,
  TopicResponse,
  TopicStatus,
  TopicTreeNodeResponse,
  UpdateTopicRequest,
} from '@/types/topic';

export interface TopicSearchParams {
  keyword?: string;
  educationLevel?: EducationLevel | '';
  subject?: string;
  parentId?: string;
  rootOnly?: boolean;
  status?: TopicStatus | '';
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const topicsApi = {
  async searchTopics(params: TopicSearchParams = {}): Promise<PageResponse<TopicResponse>> {
    const res = await http.get<ApiResponse<PageResponse<TopicResponse>>>('/topics', {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async getTopicTree(params?: {
    educationLevel?: EducationLevel | '';
    subject?: string;
    includeArchived?: boolean;
  }): Promise<TopicTreeNodeResponse[]> {
    const res = await http.get<ApiResponse<TopicTreeNodeResponse[]>>('/topics/tree', {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async listSubjects(educationLevel?: EducationLevel | ''): Promise<string[]> {
    const res = await http.get<ApiResponse<string[]>>('/topics/subjects', {
      params: compactParams({ educationLevel }),
    });
    return res.data.data;
  },

  async getTopic(id: string): Promise<TopicResponse> {
    const res = await http.get<ApiResponse<TopicResponse>>(`/topics/${id}`);
    return res.data.data;
  },

  async createTopic(payload: CreateTopicRequest): Promise<TopicResponse> {
    const res = await http.post<ApiResponse<TopicResponse>>('/topics', payload);
    return res.data.data;
  },

  async updateTopic(id: string, payload: UpdateTopicRequest): Promise<TopicResponse> {
    const res = await http.put<ApiResponse<TopicResponse>>(`/topics/${id}`, payload);
    return res.data.data;
  },

  async deleteTopic(id: string): Promise<void> {
    await http.delete(`/topics/${id}`);
  },
};
