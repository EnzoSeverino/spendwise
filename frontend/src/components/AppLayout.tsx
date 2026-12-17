import {
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  ReceiptText,
  Repeat,
  Tags,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/store'
import { usePrivacy } from '../lib/privacy'
import { BrandLogo } from './BrandLogo'
import { PrivacyProvider } from './PrivacyProvider'

const NAV_ITEMS: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transacciones', icon: ReceiptText },
  { to: '/accounts', label: 'Cuentas', icon: Wallet },
  { to: '/budgets', label: 'Presupuestos', icon: PieChart },
  { to: '/goals', label: 'Metas', icon: Target },
  { to: '/recurring', label: 'Recurrentes', icon: Repeat },
  { to: '/categories', label: 'Categorías', icon: Tags },
]

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-lg px-3.5 py-3 text-sm transition-colors md:py-2.5 ${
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

function AppShell() {
  const { user, endSession } = useAuth()
  const { hidden, toggle: togglePrivacy } = usePrivacy()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    if (!drawerOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [drawerOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key.toLowerCase() !== 'n') return
      const target = event.target as HTMLElement | null
      if (target !== null) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return
        }
      }
      if (document.querySelector('[role="dialog"]') !== null) return
      event.preventDefault()
      navigate('/transactions?new=1')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])

  const handleLogout = () => {
    endSession()
    navigate('/login', { replace: true })
  }

  const PrivacyIcon = hidden ? EyeOff : Eye
  const privacyLabel = hidden ? 'Mostrar montos' : 'Ocultar montos'

  const sidebar = (
    <div className="flex h-full w-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-20 items-center px-6">
          <BrandLogo theme="light" />
        </div>
        <nav aria-label="Navegación principal" className="mt-2 space-y-1 px-3">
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
        <button
          type="button"
          onClick={togglePrivacy}
          aria-pressed={hidden}
          className="mb-2 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#464554] transition-colors hover:bg-[#F2F3FF] hover:text-[#171B26]"
        >
          <PrivacyIcon size={16} aria-hidden="true" />
          <span>{privacyLabel}</span>
        </button>

        <div className="flex items-center gap-1.5 rounded-xl p-1">
          <Link
            to="/profile"
            onClick={() => setDrawerOpen(false)}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-[#F2F3FF]"
            title="Mi perfil"
          >
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt=""
                className="h-9 w-9 shrink-0 rounded-full border border-[#C7C4D7]/50 object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E1E0FF] text-sm font-semibold text-[#4648D4]">
                {user ? initials(user.full_name) : ''}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#171B26]">{user?.full_name}</p>
              <p className="truncate text-[13px] text-[#464554]">{user?.email}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut size={18} aria-hidden="true" />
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
          className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#F2F3FF]"
          aria-label="Abrir menú"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <BrandLogo size="sm" theme="light" />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePrivacy}
            aria-pressed={hidden}
            aria-label={privacyLabel}
            title={privacyLabel}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-[#464554] hover:bg-[#F2F3FF]"
          >
            <PrivacyIcon size={18} aria-hidden="true" />
          </button>
          <Link
            to="/profile"
            aria-label="Mi perfil"
            title="Mi perfil"
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#E1E0FF] text-sm font-semibold text-[#4648D4]"
          >
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
            ) : user ? (
              initials(user.full_name)
            ) : (
              ''
            )}
          </Link>
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
            className="sw-backdrop-in absolute inset-0 cursor-default bg-[#171B26]/40"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación"
            className="sw-drawer-in absolute inset-y-0 left-0 w-60 border-r border-[#C7C4D7]/40 shadow-lg"
          >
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

export default function AppLayout() {
  return (
    <PrivacyProvider>
      <AppShell />
    </PrivacyProvider>
  )
}
