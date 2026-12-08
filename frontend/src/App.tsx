import { Route, Routes, useLocation } from 'react-router';
import { RequireAuth, RequireEnrolled, RequireRole, RequireStaff } from './auth/guards';
import { useAuth } from './auth/useAuth';
import { AccountPage } from './pages/AccountPage';
import { AppLayout } from './pages/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/MessagePages';
import { UsersPage } from './pages/UsersPage';
import { CyclesPage } from './pages/academic/CyclesPage';
import { FieldPage } from './pages/academic/FieldPage';
import { PlanPage } from './pages/academic/PlanPage';
import { DepartmentsPage, FacultiesPage, FieldsPage } from './pages/academic/catalogs';
import { CoursesPage } from './pages/campus/CoursesPage';
import { EnrollmentsPage } from './pages/campus/EnrollmentsPage';
import { NotificationsPage } from './pages/campus/NotificationsPage';
import { PaymentsPage } from './pages/campus/PaymentsPage';
import { RollCallPage } from './pages/campus/RollCallPage';
import { ReportsPage } from './pages/campus/ReportsPage';
import { ResultsPage } from './pages/campus/ResultsPage';
import { TeachingPage } from './pages/campus/TeachingPage';
import { TimetablePage } from './pages/campus/TimetablePage';
import { AuthLayout } from './pages/auth/AuthLayout';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/auth/PasswordPages';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';

/** À la racine, un visiteur découvre le produit ; un utilisateur connecté arrive chez lui. */
function Gate() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  return !user && pathname === '/' ? <LandingPage /> : <RequireAuth />;
}

export function App() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        {/* Ces deux chemins sont ceux des liens envoyés par email (auth-service, mailer.py). */}
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route element={<Gate />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/faculties" element={<FacultiesPage />} />
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/fields" element={<FieldsPage />} />
          <Route path="/fields/:id" element={<FieldPage />} />
          <Route path="/cycles" element={<CyclesPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route element={<RequireEnrolled />}>
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/timetable" element={<TimetablePage />} />
          </Route>
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route element={<RequireStaff />}>
            <Route path="/rollcall" element={<RollCallPage />} />
            <Route path="/teaching" element={<TeachingPage />} />
          </Route>
          <Route element={<RequireRole role="ADMIN" />}>
            <Route path="/users" element={<UsersPage />} />
            <Route path="/enrollments" element={<EnrollmentsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
