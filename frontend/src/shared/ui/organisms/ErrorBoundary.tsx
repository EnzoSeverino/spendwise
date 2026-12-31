import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled render error:', error, info)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-4">
          <div className="w-full max-w-md rounded-2xl border border-[#C7C4D7]/40 bg-white p-8 text-center shadow-sm">
            <h1 className="font-display text-2xl font-semibold text-[#171B26]">
              Ocurrió un error inesperado
            </h1>
            <p className="mt-2 text-sm text-[#464554]">
              Algo falló al renderizar esta vista. Podés recargar la página para continuar.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-[#4648D4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6063EE]"
            >
              Recargar página
            </button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
