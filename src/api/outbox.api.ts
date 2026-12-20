import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';
import type {
  OutboxEventResponse,
  OutboxEventStatus,
  OutboxEventType,
  OutboxStatsResponse,
} from '@/types/outbox';

export interface OutboxSearchParams {
  status?: OutboxEventStatus | '';
  eventType?: OutboxEventType | '';
  aggregateType?: string;
  aggregateId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const outboxApi = {
  async searchEvents(params: OutboxSearchParams = {}): Promise<PageResponse<OutboxEventResponse>> {
    const res = await http.get<ApiResponse<PageResponse<OutboxEventResponse>>>('/admin/outbox', {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async getStats(): Promise<OutboxStatsResponse> {
    const res = await http.get<ApiResponse<OutboxStatsResponse>>('/admin/outbox/stats');
    return res.data.data;
  },

  async retryEvent(id: string): Promise<OutboxEventResponse> {
    const res = await http.post<ApiResponse<OutboxEventResponse>>(`/admin/outbox/${id}/retry`);
    return res.data.data;
  },

  async relayNow(): Promise<Record<string, number>> {
    const res = await http.post<ApiResponse<Record<string, number>>>('/admin/outbox/relay-now');
    return res.data.data;
  },
};
