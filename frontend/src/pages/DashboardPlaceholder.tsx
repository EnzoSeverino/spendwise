import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/store'

export default function DashboardPlaceholder() {
  const { user, endSession } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const handleLogout = () => {
    endSession()
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  return (
    <main className="min-h-screen bg-slate-50">
      {user?.is_demo === true && (
        <div className="border-b border-[#E1E0FF] bg-[#E1E0FF] px-6 py-3 text-center text-sm text-[#2F2EBE]">
          Estás explorando SpendWise en modo demo: los datos son de solo lectura.{' '}
          <Link to="/register" className="font-semibold underline">
            Crear cuenta gratis
          </Link>
        </div>
      )}

      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <h1 className="text-xl font-bold text-slate-900">SpendWise</h1>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.full_name}</p>
            <p className="truncate text-xs text-slate-600">{user?.email}</p>
          </div>
          {user?.is_demo === true && (
            <span className="rounded-full bg-[#E1E0FF] px-2.5 py-0.5 text-xs font-semibold text-[#2F2EBE]">
              Modo Demo
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg p-1.5 text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
            title="Cerrar sesión"
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">Tu panel llega en un próximo cambio</h2>
          <p className="mt-2 text-slate-600">
            La sesión ya funciona: cuentas, categorías, transacciones y presupuestos se agregan en
            los cambios siguientes.
          </p>
        </div>
      </section>
    </main>
  )
}
