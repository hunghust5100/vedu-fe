import type { ContentVisibility } from './content';

export type OcrJobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';

export interface AiServiceConfigResponse {
  id: string;
  service_code: string;
  code: string;
  name: string;
  pipeline_type: string;
  model: string | null;
  default_thinking: string | null;
  is_default: boolean | null;
  is_active: boolean | null;
  config: Record<string, unknown> | null;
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
  model?: string | null;
  thinking?: string | null;
  extraConfig?: Record<string, unknown> | null;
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
