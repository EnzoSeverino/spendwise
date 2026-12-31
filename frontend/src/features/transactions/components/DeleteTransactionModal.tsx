import { formatTransactionDate } from '@/shared/lib/format'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import { transactionLabel } from '../domain/transaction.helpers'
import type { Transaction } from '../domain/transaction.types'

interface DeleteTransactionModalProps {
  transaction: Transaction
  isDemo: boolean
  isPending: boolean
  error: string | null
  onConfirm: (scope: 'single' | 'group') => void
  onClose: () => void
}

export function DeleteTransactionModal({
  transaction,
  isDemo,
  isPending,
  error,
  onConfirm,
  onClose,
}: DeleteTransactionModalProps) {
  return (
    <Modal title="Eliminar movimiento" onClose={onClose}>
      <p className="text-sm text-[#464554]">
        ¿Eliminar el movimiento <strong>{transactionLabel(transaction)}</strong> del{' '}
        {formatTransactionDate(transaction.transaction_date)}? Esta acción no se puede deshacer.
      </p>
      <div className="mt-3">
        <DemoNotice isDemo={isDemo} />
      </div>
      {error !== null && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 px-4 py-3 md:py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
        {transaction.installment_group_id !== null && (
          <button
            type="button"
            onClick={() => onConfirm('group')}
            disabled={isPending || isDemo}
            className="rounded-lg border border-[#BA1A1A] bg-white px-4 py-3 md:py-2 text-sm font-semibold text-[#BA1A1A] hover:bg-[#FFDAD6]/40 disabled:opacity-60"
          >
            Eliminar las {transaction.installment_total} cuotas
          </button>
        )}
        <button
          type="button"
          onClick={() => onConfirm('single')}
          disabled={isPending || isDemo}
          className="rounded-lg bg-[#BA1A1A] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:opacity-60"
        >
          {isPending
            ? 'Eliminando…'
            : transaction.installment_group_id !== null
              ? 'Solo esta cuota'
              : 'Eliminar'}
        </button>
      </div>
    </Modal>
  )
}
