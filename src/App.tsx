
import React, { lazy, Suspense } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import MeetingReminderPopup from './components/MeetingReminderPopup';
import AppointmentNotification from './components/AppointmentNotification';

// WhatsApp Support - NEW
import WhatsAppSupport from './components/WhatsAppSupport';

// Pages
import LoginPage from './pages/LoginPage';

// Admin
import AdminLayout from './layouts/AdminLayout';
// Super Admin
import SuperAdminLayout from './layouts/SuperAdminLayout';
import ClassFeedbackPopup from './components/ClassFeedbackPopup';

const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const AILearningAssistant = lazy(() => import('./pages/student/AILearningAssistant'));
const Notifications = lazy(() => import('./components/operations/Notifications'));
const AdminAILearningCentre = lazy(() => import('./pages/superadmin/AdminAILearningCentre'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminCourses = lazy(() => import('./pages/admin/AdminCourses'));
const AdminLiveClasses = lazy(() => import('./pages/admin/AdminLiveClasses'));
const AdminRecorded = lazy(() => import('./pages/admin/AdminRecorded'));
const AdminFoundation = lazy(() => import('./pages/admin/AdminFoundation'));
const AdminStudyMaterials = lazy(() => import('./pages/admin/AdminStudyMaterials'));
const AdminProjects = lazy(() => import('./pages/admin/AdminProjects'));
const AdminAssignments = lazy(() => import('./pages/admin/AdminAssignments'));
const AdminBatches = lazy(() => import('./pages/admin/AdminBatches'));
const AdminAppointments = lazy(() => import('./pages/admin/AdminAppointments'));
const AdminCurriculum = lazy(() => import('./pages/admin/AdminCurriculum'));
const AttendanceReconciliation = lazy(() => import('./pages/superadmin/AttendanceReconciliation'));
const AdminActivity = lazy(() => import('./pages/admin/AdminActivity'));
const AdminPlacementDrive = lazy(() => import('./pages/admin/AdminPlacementDrive'));
const AdminStudentSuccess = lazy(() => import('./pages/superadmin/AdminStudentSuccess'));
const SuperAdminTeachers = lazy(() => import('./pages/superadmin/SuperAdminTeachers'));
const LearnerManagement = lazy(() => import('./pages/superadmin/LearnerManagement'));
const InactiveLearners = lazy(() => import('./pages/superadmin/InactiveLearners'));
const AdminClassFeedback = lazy(() => import('./pages/admin/AdminClassFeedback'));

// Route Guard
function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: string[];
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        className="loading-center"
        style={{ minHeight: '100vh' }}
      >
        <div className="spinner" />
        <span style={{ color: 'var(--text-muted)' }}>
          Loading...
        </span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <Navigate
        to={
          user.role === 'superadmin'
            ? '/superadmin'
            : user.role === 'student'
            ? '/dashboard'
            : '/admin'
        }
        replace
      />
    );
  }

  return <>{children}</>;
}

// Dashboard Redirect
function DashboardRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        className="loading-center"
        style={{ minHeight: '100vh' }}
      >
        <div className="spinner" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <Navigate
      to={
        user.role === 'superadmin'
          ? '/superadmin'
          : user.role === 'student'
          ? '/dashboard'
          : '/admin'
      }
      replace
    />
  );
}

// Admin Shell
function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminLayout>{children}</AdminLayout>;
}

// Student Shell - NEW
// WhatsApp support is only available to students
function StudentShell() {
  const { user } = useAuth();

  return (
    <>
      <StudentDashboard />
      <ClassFeedbackPopup />

      <WhatsAppSupport
        studentName={user?.name}
      />
    </>
  );
}

// Application Routes
function AppRoutes() {
  return (
    <Routes>
      <Route path="/superadmin/notifications" element={
        <ProtectedRoute roles={['superadmin']}><SuperAdminLayout><Notifications /></SuperAdminLayout></ProtectedRoute>
      } />
      <Route path="/admin/notifications" element={
        <ProtectedRoute roles={['admin', 'superadmin']}><AdminShell><Notifications /></AdminShell></ProtectedRoute>
      } />
      <Route path="/dashboard/ai-tutor" element={
        <ProtectedRoute roles={['student']}><AILearningAssistant /></ProtectedRoute>
      } />
      <Route path="/superadmin/ai" element={
        <ProtectedRoute roles={['superadmin']}><SuperAdminLayout><AdminAILearningCentre /></SuperAdminLayout></ProtectedRoute>
      } />

      {/* Login */}
      <Route
        path="/login"
        element={<LoginPage />}
      />

      <Route
        path="/"
        element={<DashboardRedirect />}
      />

      {/* Student Dashboard with WhatsApp Support */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute roles={['student']}>
            <StudentShell />
          </ProtectedRoute>
        }
      />

      {/* Admin Dashboard */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminDashboard />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Activity */}
      <Route
        path="/admin/activity"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminActivity />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Users */}
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminUsers />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Courses */}
      <Route
        path="/admin/courses"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminCourses />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Live Classes */}
      <Route
        path="/admin/live-classes"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminLiveClasses />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Recorded Lectures */}
      <Route
        path="/admin/recorded"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminRecorded />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Foundation */}
      <Route
        path="/admin/foundation"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminFoundation />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Study Materials */}
      <Route
        path="/admin/study-materials"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminStudyMaterials />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Projects */}
      <Route
        path="/admin/projects"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminProjects />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Placement Drive */}
      <Route
        path="/admin/placement-drive"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminPlacementDrive />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Assignments */}
      <Route
        path="/admin/assignments"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminAssignments />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Batches */}
      <Route
        path="/admin/batches"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminBatches />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Curriculum */}
      <Route
        path="/admin/curriculum"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminCurriculum />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Appointments */}
      <Route
        path="/admin/appointments"
        element={
          <ProtectedRoute
            roles={['admin', 'teacher', 'superadmin']}
          >
            <AdminShell>
              <AdminAppointments />
            </AdminShell>
          </ProtectedRoute>
        }
      />

      {/* Teacher Redirects */}
      <Route
        path="/teacher"
        element={<Navigate to="/admin" replace />}
      />

      <Route
        path="/teacher/activity"
        element={<Navigate to="/admin/activity" replace />}
      />

      <Route
        path="/teacher/users"
        element={<Navigate to="/admin/users" replace />}
      />

      <Route
        path="/teacher/courses"
        element={<Navigate to="/admin/courses" replace />}
      />

      <Route
        path="/teacher/live-classes"
        element={<Navigate to="/admin/live-classes" replace />}
      />

      <Route
        path="/teacher/recorded"
        element={<Navigate to="/admin/recorded" replace />}
      />

      <Route
        path="/teacher/foundation"
        element={<Navigate to="/admin/foundation" replace />}
      />

      <Route
        path="/teacher/study-materials"
        element={<Navigate to="/admin/study-materials" replace />}
      />

      <Route
        path="/teacher/projects"
        element={<Navigate to="/admin/projects" replace />}
      />

      <Route
        path="/teacher/placement-drive"
        element={<Navigate to="/admin/placement-drive" replace />}
      />

      <Route
        path="/teacher/assignments"
        element={<Navigate to="/admin/assignments" replace />}
      />

      <Route
        path="/teacher/batches"
        element={<Navigate to="/admin/batches" replace />}
      />

      <Route
        path="/teacher/curriculum"
        element={<Navigate to="/admin/curriculum" replace />}
      />

      <Route
        path="/teacher/appointments"
        element={<Navigate to="/admin/appointments" replace />}
      />

      {/* Super Admin */}
      <Route
        path="/superadmin"
        element={
          <ProtectedRoute roles={['superadmin']}>
            <SuperAdminLayout>
              <InactiveLearners dashboard />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />

      <Route path="/superadmin/attendance-reconciliation" element={
        <ProtectedRoute roles={['superadmin']}><SuperAdminLayout><AttendanceReconciliation /></SuperAdminLayout></ProtectedRoute>
      } />
      <Route path="/superadmin/learners" element={
        <ProtectedRoute roles={["superadmin"]}><SuperAdminLayout><LearnerManagement /></SuperAdminLayout></ProtectedRoute>
      } />
      <Route path="/superadmin/inactive-learners" element={
        <ProtectedRoute roles={['superadmin']}><SuperAdminLayout><InactiveLearners /></SuperAdminLayout></ProtectedRoute>
      } />
      <Route path="/superadmin/students" element={
        <ProtectedRoute roles={['superadmin']}><SuperAdminLayout><AdminUsers /></SuperAdminLayout></ProtectedRoute>
      } />

      <Route
        path="/superadmin/teachers"
        element={
          <ProtectedRoute roles={['superadmin']}>
            <SuperAdminLayout>
              <SuperAdminTeachers />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />

      {/* Class and Teacher Feedback — management only */}
      <Route
        path="/admin/class-feedback"
        element={
          <ProtectedRoute roles={['admin', 'superadmin']}>
            <AdminShell>
              <AdminClassFeedback />
            </AdminShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/class-feedback"
        element={
          <ProtectedRoute roles={['superadmin']}>
            <SuperAdminLayout>
              <AdminClassFeedback />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />


      <Route
        path="/superadmin/student-success"
        element={
          <ProtectedRoute roles={['superadmin']}>
            <SuperAdminLayout>
              <AdminStudentSuccess />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />

      {/* Fallback */}
      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>
  );
}

// Main App
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>

        <Suspense fallback={<div className="loading-center"><div className="spinner" /><span>Loading page…</span></div>}>
          <AppRoutes />
        </Suspense>

        <MeetingReminderPopup />

        <AppointmentNotification />

      </AuthProvider>
    </BrowserRouter>
  );

}
