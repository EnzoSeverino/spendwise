import { useQueryClient } from '@tanstack/react-query'
import {
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  ReceiptText,
  Tags,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/store'

const NAV_ITEMS: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transacciones', icon: ReceiptText },
  { to: '/accounts', label: 'Cuentas', icon: Wallet },
  { to: '/budgets', label: 'Presupuestos', icon: PieChart },
  { to: '/categories', label: 'Categorías', icon: Tags },
]

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm ${
    isActive
      ? 'bg-[#E1E0FF] font-semibold text-[#4648D4]'
      : 'font-medium text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]'
  }`

function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export default function AppLayout() {
  const { user, endSession } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const handleLogout = () => {
    endSession()
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  const sidebar = (
    <div className="flex h-full w-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-20 items-center gap-2.5 px-6">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4648D4] text-sm font-bold text-white shadow-sm">
            SW
          </span>
          <span className="text-lg font-bold tracking-tight text-[#171B26]">SpendWise</span>
        </div>
        <nav className="mt-2 space-y-1 px-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setDrawerOpen(false)}
              className={NAV_LINK_CLASS}
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#C7C4D7]/40 p-4">
        <div className="flex items-center gap-2.5 rounded-xl p-2 hover:bg-[#F2F3FF]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E1E0FF] text-sm font-semibold text-[#4648D4]">
            {user ? initials(user.full_name) : ''}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#171B26]">{user?.full_name}</p>
            <p className="truncate text-[13px] text-[#464554]">{user?.email}</p>
          </div>
          {user?.is_demo === true && (
            <span className="shrink-0 rounded-full bg-[#E1E0FF] px-2 py-0.5 text-xs font-semibold text-[#2F2EBE]">
              Modo Demo
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg p-1.5 text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#FAF8FF]">
      {/* Desktop sidebar (DESIGN.md §5.1). */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-[#C7C4D7]/40 lg:flex">
        {sidebar}
      </aside>

      {/* Small screens: top bar + overlay drawer (DESIGN.md §7.2). */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#C7C4D7]/40 bg-white px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF]"
          aria-label="Abrir menú"
        >
          <Menu size={22} />
        </button>
        <span className="text-lg font-bold tracking-tight text-[#171B26]">SpendWise</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E1E0FF] text-sm font-semibold text-[#4648D4]">
          {user ? initials(user.full_name) : ''}
        </span>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 cursor-default bg-[#171B26]/40"
          />
          <aside className="absolute inset-y-0 left-0 w-60 border-r border-[#C7C4D7]/40 shadow-lg">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        {user?.is_demo === true && (
          <div className="border-b border-[#E1E0FF] bg-[#E1E0FF] px-6 py-3 text-center text-sm text-[#2F2EBE]">
            Estás explorando SpendWise en modo demo: los datos son de solo lectura.{' '}
            <Link to="/register" className="font-semibold underline">
              Crear cuenta gratis
            </Link>
          </div>
        )}
        <main className="mx-auto max-w-[1280px] px-4 py-6 lg:px-8 lg:py-7">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
