export type EducationLevel =
  | 'TIEU_HOC'
  | 'THCS'
  | 'THPT'
  | 'DAI_HOC'
  | 'CHUNG_CHI'
  | 'OTHER';

export type TopicStatus = 'ACTIVE' | 'ARCHIVED';

export interface TopicBriefResponse {
  id: string;
  code: string;
  educationLevel: EducationLevel;
  educationLevelLabel: string;
  subject: string;
  name: string;
  fullPath: string;
}

export interface TopicResponse {
  id: string;
  code: string;
  educationLevel: EducationLevel;
  educationLevelLabel: string;
  subject: string;
  name: string;
  parentId: string | null;
  depth: number;
  fullPath: string;
  description: string | null;
  sortOrder: number;
  status: TopicStatus;
  questionCount: number;
  ownerId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TopicTreeNodeResponse {
  id: string;
  code: string;
  educationLevel: EducationLevel;
  educationLevelLabel: string;
  subject: string;
  name: string;
  parentId: string | null;
  depth: number;
  fullPath: string;
  sortOrder: number;
  status: TopicStatus;
  questionCount: number;
  children: TopicTreeNodeResponse[];
}

export interface CreateTopicRequest {
  code?: string;
  educationLevel: EducationLevel;
  subject: string;
  name: string;
  parentId?: string | null;
  description?: string;
  sortOrder?: number;
  status?: TopicStatus;
}

export type UpdateTopicRequest = CreateTopicRequest;
