import React, { useMemo } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import JobsPage from './pages/JobsPage';
import JobFormPage from './pages/JobFormPage';
import JobDetailPage from './pages/JobDetailPage';
import DebtsPage from './pages/DebtsPage';
import ExpensesPage from './pages/ExpensesPage';
import ExpenseFormPage from './pages/ExpenseFormPage';
import ContactsPage from './pages/ContactsPage';
import ContactFormPage from './pages/ContactFormPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-600">
        加载中...
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}

function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();

  const navItems = useMemo(
    () => [
      { to: '/dashboard', label: '概览' },
      { to: '/jobs', label: '干活' },
      { to: '/debts', label: '欠账' },
      { to: '/expenses', label: '支出' },
      { to: '/contacts', label: '联系人' }
    ],
    []
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link to="/dashboard" className="font-semibold text-slate-900">
            记账系统
          </Link>
          <div className="flex items-center gap-3">
            <div className="text-sm text-slate-600">{user ? user.username : ''}</div>
            <button
              type="button"
              onClick={logout}
              className="text-sm px-3 py-1.5 rounded-md bg-slate-900 text-white"
            >
              退出
            </button>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-2 flex gap-2 overflow-x-auto">
          {navItems.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-md text-sm ${
                  isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              {it.label}
            </NavLink>
          ))}
        </div>
      </div>

      <main className="flex-1">
        <div className="max-w-5xl mx-auto px-4 py-4">{children}</div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-3 text-xs text-slate-500">
          同步方式：手机/电脑访问同一后端地址
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const { token } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<Navigate to={token ? '/dashboard' : '/login'} replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <AppLayout>
              <DashboardPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/jobs"
        element={
          <RequireAuth>
            <AppLayout>
              <JobsPage />
            </AppLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/jobs/new"
        element={
          <RequireAuth>
            <AppLayout>
              <JobFormPage />
            </AppLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/jobs/:id"
        element={
          <RequireAuth>
            <AppLayout>
              <JobDetailPage />
            </AppLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/jobs/:id/edit"
        element={
          <RequireAuth>
            <AppLayout>
              <JobFormPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/debts"
        element={
          <RequireAuth>
            <AppLayout>
              <DebtsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/expenses"
        element={
          <RequireAuth>
            <AppLayout>
              <ExpensesPage />
            </AppLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/expenses/new"
        element={
          <RequireAuth>
            <AppLayout>
              <ExpenseFormPage />
            </AppLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/expenses/:id/edit"
        element={
          <RequireAuth>
            <AppLayout>
              <ExpenseFormPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/contacts"
        element={
          <RequireAuth>
            <AppLayout>
              <ContactsPage />
            </AppLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/contacts/new"
        element={
          <RequireAuth>
            <AppLayout>
              <ContactFormPage />
            </AppLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/contacts/:id/edit"
        element={
          <RequireAuth>
            <AppLayout>
              <ContactFormPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
