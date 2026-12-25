import {
  Activity,
  BarChart3,
  BookOpen,
  CheckSquare,
  ClipboardCheck,
  FileText,
  FolderOpen,
  GraduationCap,
  Grid3x3,
  HelpCircle,
  History,
  LayoutDashboard,
  Layers,
  MessageSquare,
  ScanText,
  Tags,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '@/types/auth';

export interface NavItem {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  roles: UserRole[];
  badge?: 'inbox' | 'grading';
}

export interface NavSection {
  id: string;
  title?: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'workspace',
    items: [
      {
        id: 'dashboard',
        label: 'Tổng quan',
        to: '/dashboard',
        icon: LayoutDashboard,
        roles: ['ADMIN', 'TEACHER', 'STUDENT'],
      },
      {
        id: 'classrooms',
        label: 'Lớp học',
        to: '/classrooms',
        icon: GraduationCap,
        roles: ['ADMIN', 'TEACHER', 'STUDENT'],
      },
      {
        id: 'exam-sessions',
        label: 'Kỳ thi',
        to: '/exam-sessions',
        icon: ClipboardCheck,
        roles: ['ADMIN', 'TEACHER', 'STUDENT'],
      },
      {
        id: 'exams',
        label: 'Đề thi',
        to: '/exams',
        icon: FileText,
        roles: ['ADMIN', 'TEACHER', 'STUDENT'],
      },
      {
        id: 'my-attempts',
        label: 'Lịch sử làm bài',
        to: '/my-attempts',
        icon: History,
        roles: ['ADMIN', 'TEACHER', 'STUDENT'],
      },
      {
        id: 'my-analytics',
        label: 'Thống kê của tôi',
        to: '/analytics/me',
        icon: BarChart3,
        roles: ['ADMIN', 'TEACHER', 'STUDENT'],
      },
    ],
  },
  {
    id: 'authoring',
    title: 'Biên soạn',
    items: [
      {
        id: 'questions',
        label: 'Câu hỏi',
        to: '/questions',
        icon: HelpCircle,
        roles: ['ADMIN', 'TEACHER'],
      },
      {
        id: 'question-groups',
        label: 'Nhóm câu hỏi',
        to: '/question-groups',
        icon: Layers,
        roles: ['ADMIN', 'TEACHER'],
      },
      {
        id: 'exam-matrices',
        label: 'Ma trận đề',
        to: '/exam-matrices',
        icon: Grid3x3,
        roles: ['ADMIN', 'TEACHER'],
      },
      {
        id: 'ocr',
        label: 'Nhập đề từ PDF',
        to: '/ocr',
        icon: ScanText,
        roles: ['ADMIN', 'TEACHER'],
      },
      {
        id: 'grading',
        label: 'Chấm bài',
        to: '/grading',
        icon: CheckSquare,
        roles: ['ADMIN', 'TEACHER'],
        badge: 'grading',
      },
      {
        id: 'inbox',
        label: 'Hộp thư',
        to: '/inbox',
        icon: MessageSquare,
        roles: ['ADMIN', 'TEACHER'],
        badge: 'inbox',
      },
      {
        id: 'files',
        label: 'Tệp tin',
        to: '/files',
        icon: FolderOpen,
        roles: ['ADMIN', 'TEACHER'],
      },
    ],
  },
  {
    id: 'admin',
    title: 'Quản trị',
    items: [
      {
        id: 'topics',
        label: 'Chuyên đề',
        to: '/admin/topics',
        icon: Tags,
        roles: ['ADMIN'],
      },
      {
        id: 'users',
        label: 'Người dùng',
        to: '/admin/users',
        icon: Users,
        roles: ['ADMIN'],
      },
      {
        id: 'outbox',
        label: 'Outbox sự kiện',
        to: '/admin/outbox',
        icon: Activity,
        roles: ['ADMIN'],
      },
    ],
  },
];

export const ROLE_HOME_ICON: Record<UserRole, LucideIcon> = {
  ADMIN: LayoutDashboard,
  TEACHER: BookOpen,
  STUDENT: FileText,
};
