import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/store'
import AppLayout from './components/AppLayout'

const Accounts = lazy(() => import('./pages/Accounts'))
const Budgets = lazy(() => import('./pages/Budgets'))
const Categories = lazy(() => import('./pages/Categories'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Goals = lazy(() => import('./pages/Goals'))
const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))
const Profile = lazy(() => import('./pages/Profile'))
const Recurring = lazy(() => import('./pages/Recurring'))
const Register = lazy(() => import('./pages/Register'))
const Transactions = lazy(() => import('./pages/Transactions'))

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

  return <Landing />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <Routes>
        <Route path="/" element={<PublicHome />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/budgets" element={<Budgets />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/recurring" element={<Recurring />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
