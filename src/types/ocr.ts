import type { ContentVisibility } from './content';

export type OcrJobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';

export interface AiCatalogOptionResponse {
  code: string;
  name: string;
  description: string | null;
  tier: string | null;
  is_default: boolean | null;
  display_order: number | null;
}

export interface AiCatalogServiceResponse {
  service_code: string;
  name: string;
  description: string | null;
  supports_sync: boolean | null;
  supports_async: boolean | null;
  input_modes: string[] | null;
  default_option_code: string | null;
  options: AiCatalogOptionResponse[];
}

export interface AiServiceJobLogResponse {
  id: number;
  job_id: string;
  step: string;
  status: string;
  attempt: number | null;
  duration_ms: number | null;
  tokens_in: number | null;
  tokens_out: number | null;
  credits: number | null;
  cost_usd: number | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}

export interface OcrJobSummaryResponse {
  id: string;
  aiJobId: string | null;
  sourceFileId: string;
  sourceFilename: string;
  configCode: string | null;
  pipelineType: string | null;
  model: string | null;
  status: OcrJobStatus;
  autoImport: boolean;
  schemaErrorCount: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
  durationMs: number | null;
  errorMessage: string | null;
  importedExamId: string | null;
  importedAt: string | null;
  ownerId: string;
  createdAt: string;
  completedAt: string | null;
}

export interface OcrJobResponse {
  id: string;
  aiJobId: string | null;
  sourceFileId: string;
  sourceFilename: string;
  serviceCode: string | null;
  configCode: string | null;
  pipelineType: string | null;
  model: string | null;
  status: OcrJobStatus;
  autoImport: boolean;
  rawOutput: Record<string, unknown> | null;
  schemaErrors: string[] | null;
  usageMeta: Record<string, unknown> | null;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  credits: number | null;
  costUsd: number | null;
  durationMs: number | null;
  errorMessage: string | null;
  importedExamId: string | null;
  importedAt: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface CreateOcrJobRequest {
  sourceFileId: string;
  configCode?: string | null;
  sync?: boolean;
  autoImport?: boolean;
}

export interface ImportOcrExamRequest {
  titleOverride?: string | null;
  subjectOverride?: string | null;
  gradeOverride?: string | null;
  visibility?: ContentVisibility | null;
  examOverride?: Record<string, unknown> | null;
}
