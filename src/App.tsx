import { Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { AuthGuard } from '@/components/routing/AuthGuard';
import { RoleGuard } from '@/components/routing/RoleGuard';
import { OutboxPage } from '@/pages/admin/OutboxPage';
import { TopicsPage } from '@/pages/admin/TopicsPage';
import { UsersPage } from '@/pages/admin/UsersPage';
import { StudentAnalyticsPage } from '@/pages/analytics/StudentAnalyticsPage';
import { AttemptResultPage } from '@/pages/attempts/AttemptResultPage';
import { AttemptTakePage } from '@/pages/attempts/AttemptTakePage';
import { MyAttemptsPage } from '@/pages/attempts/MyAttemptsPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ClassroomDetailPage } from '@/pages/classrooms/ClassroomDetailPage';
import { ClassroomsPage } from '@/pages/classrooms/ClassroomsPage';
import { NotFoundPage } from '@/pages/common/NotFoundPage';
import { CourseDetailPage } from '@/pages/courses/CourseDetailPage';
import { LessonDetailPage } from '@/pages/courses/LessonDetailPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { ExamMatricesPage } from '@/pages/exam-matrices/ExamMatricesPage';
import { ExamMatrixBuilderPage } from '@/pages/exam-matrices/ExamMatrixBuilderPage';
import { ExamSessionDetailPage } from '@/pages/exam-sessions/ExamSessionDetailPage';
import { ExamSessionsPage } from '@/pages/exam-sessions/ExamSessionsPage';
import { ExamDetailPage } from '@/pages/exams/ExamDetailPage';
import { ExamsPage } from '@/pages/exams/ExamsPage';
import { FilesPage } from '@/pages/files/FilesPage';
import { LandingPage } from '@/pages/landing/LandingPage';
import { GradingAttemptPage } from '@/pages/grading/GradingAttemptPage';
import { GradingQueuePage } from '@/pages/grading/GradingQueuePage';
import { QuestionFirstGradingPage } from '@/pages/grading/QuestionFirstGradingPage';
import { InboxPage } from '@/pages/inbox/InboxPage';
import { OcrPage } from '@/pages/ocr/OcrPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { QuestionGroupDetailPage } from '@/pages/question-groups/QuestionGroupDetailPage';
import { QuestionGroupsPage } from '@/pages/question-groups/QuestionGroupsPage';
import { QuestionsPage } from '@/pages/questions/QuestionsPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<AuthGuard />}>
        <Route path="/attempts/:id/take" element={<AttemptTakePage />} />
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/classrooms" element={<ClassroomsPage />} />
          <Route path="/classrooms/:id" element={<ClassroomDetailPage />} />
          <Route path="/courses/:courseId" element={<CourseDetailPage />} />
          <Route path="/lessons/:lessonId" element={<LessonDetailPage />} />
          <Route path="/exam-sessions" element={<ExamSessionsPage />} />
          <Route path="/exam-sessions/:id" element={<ExamSessionDetailPage />} />
          <Route path="/attempts/:id/result" element={<AttemptResultPage />} />
          <Route path="/my-attempts" element={<MyAttemptsPage />} />
          <Route path="/analytics/me" element={<StudentAnalyticsPage />} />
          <Route
            path="/grading"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <GradingQueuePage />
              </RoleGuard>
            }
          />
          <Route
            path="/grading/attempts/:attemptId"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <GradingAttemptPage />
              </RoleGuard>
            }
          />
          <Route
            path="/grading/sessions/:sessionId/questions/:questionId"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <QuestionFirstGradingPage />
              </RoleGuard>
            }
          />
          <Route path="/exams" element={<ExamsPage />} />
          <Route path="/exams/:id" element={<ExamDetailPage />} />

          <Route
            path="/questions"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <QuestionsPage />
              </RoleGuard>
            }
          />
          <Route
            path="/question-groups"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <QuestionGroupsPage />
              </RoleGuard>
            }
          />
          <Route
            path="/question-groups/:id"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <QuestionGroupDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="/exam-matrices"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <ExamMatricesPage />
              </RoleGuard>
            }
          />
          <Route
            path="/exam-matrices/new"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <ExamMatrixBuilderPage />
              </RoleGuard>
            }
          />
          <Route
            path="/exam-matrices/:id"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <ExamMatrixBuilderPage />
              </RoleGuard>
            }
          />
          <Route
            path="/ocr"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <OcrPage />
              </RoleGuard>
            }
          />
          <Route
            path="/inbox"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <InboxPage />
              </RoleGuard>
            }
          />
          <Route
            path="/files"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'TEACHER']}>
                <FilesPage />
              </RoleGuard>
            }
          />

          <Route
            path="/admin/topics"
            element={
              <RoleGuard allowedRoles={['ADMIN']}>
                <TopicsPage />
              </RoleGuard>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RoleGuard allowedRoles={['ADMIN']}>
                <UsersPage />
              </RoleGuard>
            }
          />
          <Route
            path="/admin/outbox"
            element={
              <RoleGuard allowedRoles={['ADMIN']}>
                <OutboxPage />
              </RoleGuard>
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
