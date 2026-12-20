export type ClassroomStatus = 'ACTIVE' | 'ARCHIVED' | 'DELETED';
export type ClassroomMemberRole = 'OWNER' | 'CO_TEACHER' | 'STUDENT';
export type ClassroomMemberStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'REMOVED';

export interface ClassroomSummaryResponse {
  id: string;
  numericId: number;
  name: string;
  code: string | null;
  subject: string | null;
  grade: string | null;
  schoolYear: string | null;
  coverFileId: string | null;
  coverResolvedUrl: string | null;
  joinCodeEnabled: boolean;
  approvalRequired: boolean;
  maxStudents: number | null;
  status: ClassroomStatus;
  ownerId: string;
  myRole: ClassroomMemberRole | null;
  studentCount: number;
  teacherCount: number;
  pendingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClassroomDetailResponse extends ClassroomSummaryResponse {
  description: string | null;
  joinCode: string | null;
  version: number;
}

export interface ClassroomMemberResponse {
  id: string;
  classroomId: string;
  userId: string;
  username: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  memberRole: ClassroomMemberRole;
  status: ClassroomMemberStatus;
  joinedAt: string | null;
  approvedBy: string | null;
  removedAt: string | null;
  createdAt: string;
}

export interface JoinCodeResponse {
  classroomId: string;
  joinCode: string | null;
  joinCodeEnabled: boolean;
}

export interface CreateClassroomRequest {
  name: string;
  code?: string | null;
  subject?: string | null;
  grade?: string | null;
  schoolYear?: string | null;
  description?: string | null;
  coverFileId?: string | null;
  joinCodeEnabled?: boolean | null;
  approvalRequired?: boolean | null;
  maxStudents?: number | null;
}

export type UpdateClassroomRequest = CreateClassroomRequest;

export interface UpdateClassroomStatusRequest {
  status: ClassroomStatus;
}

export interface JoinClassroomRequest {
  joinCode: string;
}

export interface AddClassroomMemberRequest {
  userId?: string | null;
  identifier?: string | null;
  memberRole: ClassroomMemberRole;
}

export interface UpdateClassroomMemberRequest {
  status?: ClassroomMemberStatus | null;
  memberRole?: ClassroomMemberRole | null;
}
