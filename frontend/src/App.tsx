import { Route, Routes } from 'react-router';
import { RequireAuth, RequireRole } from './auth/guards';
import { AccountPage } from './pages/AccountPage';
import { AppLayout } from './pages/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { NotFoundPage } from './pages/MessagePages';
import { UsersPage } from './pages/UsersPage';
import { CyclesPage } from './pages/academic/CyclesPage';
import { FieldPage } from './pages/academic/FieldPage';
import { PlanPage } from './pages/academic/PlanPage';
import { DepartmentsPage, FacultiesPage, FieldsPage } from './pages/academic/catalogs';
import { AuthLayout } from './pages/auth/AuthLayout';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/auth/PasswordPages';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';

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

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/faculties" element={<FacultiesPage />} />
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/fields" element={<FieldsPage />} />
          <Route path="/fields/:id" element={<FieldPage />} />
          <Route path="/cycles" element={<CyclesPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route element={<RequireRole role="ADMIN" />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
