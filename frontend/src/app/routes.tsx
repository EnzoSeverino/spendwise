import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth/application/AuthContext'
import AppLayout from './layouts/AppLayout'

const AccountsPage = lazy(() => import('@/features/accounts/pages/AccountsPage'))
const BudgetsPage = lazy(() => import('@/features/budgets/pages/BudgetsPage'))
const CategoriesPage = lazy(() => import('@/features/categories/pages/CategoriesPage'))
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'))
const GoalsPage = lazy(() => import('@/features/goals/pages/GoalsPage'))
const LandingPage = lazy(() => import('@/features/landing/pages/LandingPage'))
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'))
const ProfilePage = lazy(() => import('@/features/auth/pages/ProfilePage'))
const RecurringPage = lazy(() => import('@/features/recurring/pages/RecurringPage'))
const RegisterPage = lazy(() => import('@/features/auth/pages/RegisterPage'))
const TransactionsPage = lazy(() => import('@/features/transactions/pages/TransactionsPage'))

function LoadingShell() {
  const { bootstrapError, retryBootstrap, endSession } = useAuth()

  if (bootstrapError !== null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 text-center shadow-sm">
          <p role="alert" className="text-sm text-[#BA1A1A]">
            {bootstrapError}
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={retryBootstrap}
              className="rounded-lg bg-[#4648D4] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6063EE]"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={endSession}
              className="rounded-lg border border-[#C7C4D7]/60 px-4 py-2 text-sm font-medium text-[#464554] hover:bg-[#F2F3FF]"
            >
              Ir al login
            </button>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <p className="text-slate-600">Cargando…</p>
    </main>
  )
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <LoadingShell />
  }

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return children
}

/** Session-aware public root (D1): landing for visitors, app for users. */
function PublicHome() {
  const { status } = useAuth()

  if (status === 'loading') {
    return <LoadingShell />
  }

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />
  }

  return <LandingPage />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <Routes>
        <Route path="/" element={<PublicHome />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/budgets" element={<BudgetsPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/recurring" element={<RecurringPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
