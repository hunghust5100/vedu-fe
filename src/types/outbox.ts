export type OutboxEventStatus = 'PENDING' | 'PROCESSING' | 'PROCESSED' | 'DEAD';
export type OutboxEventType = 'OCR_JOB_DISPATCH' | 'STORAGE_DELETE_OBJECT';

export interface OutboxEventResponse {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: OutboxEventType;
  payload: Record<string, unknown>;
  status: OutboxEventStatus;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: string | null;
  lockedAt: string | null;
  processedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OutboxStatsResponse {
  pending: number;
  processing: number;
  processed: number;
  dead: number;
}
