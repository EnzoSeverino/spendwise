import { paginationItems } from '../domain/transaction.helpers'

interface TransactionPaginationProps {
  page: number
  pageSize: number
  total: number
  totalPages: number
  onPageChange: (nextPage: number) => void
}

export function TransactionPagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
}: TransactionPaginationProps) {
  return (
    <div className="flex flex-col gap-3 border-t border-[#C7C4D7]/30 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-[#464554]">
        Mostrando {total === 0 ? 0 : (page - 1) * pageSize + 1}–
        {Math.min(page * pageSize, total)} de {total} movimientos
      </p>
      <nav aria-label="Paginación" className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="rounded-lg px-2.5 py-3 md:px-2 md:py-1.5 text-sm font-semibold text-[#464554] hover:text-[#4648D4] disabled:opacity-40 disabled:hover:text-[#464554]"
        >
          Anterior
        </button>
        {paginationItems(page, totalPages).map((item) =>
          typeof item === 'string' ? (
            <span key={item} aria-hidden="true" className="px-1.5 text-sm text-[#464554]">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-label={`Página ${item}`}
              aria-current={item === page ? 'page' : undefined}
              className={`flex h-11 w-11 items-center justify-center md:h-8 md:w-8 rounded-lg text-sm font-medium tabular-nums ${
                item === page
                  ? 'bg-[#4648D4] text-white'
                  : 'text-[#464554] hover:bg-[#F2F3FF]'
              }`}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="rounded-lg px-2.5 py-3 md:px-2 md:py-1.5 text-sm font-semibold text-[#464554] hover:text-[#4648D4] disabled:opacity-40 disabled:hover:text-[#464554]"
        >
          Siguiente
        </button>
      </nav>
    </div>
  )
}
