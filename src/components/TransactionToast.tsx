import { Check, CircleAlert, LoaderCircle, X } from 'lucide-react'
import { EXPLORER_BASE } from '../lib/config'
import type { AppError } from '../lib/errors'
import type { TransactionState } from '../hooks/useProofline'

interface Props {
  error?: AppError
  transaction: TransactionState
  onClose: () => void
}

const labels = {
  preparing: 'Preparing contract call',
  awaiting_signature: 'Confirm in your wallet',
  pending: 'Transaction pending',
  success: 'Transaction confirmed',
  failed: 'Transaction failed',
}

export function TransactionToast({ error, transaction, onClose }: Props) {
  if (!error && transaction.phase === 'idle') return null
  const failed = Boolean(error) || transaction.phase === 'failed'
  const success = transaction.phase === 'success'
  const pending = !failed && !success

  return (
    <aside className={`transaction-toast ${failed ? 'is-error' : success ? 'is-success' : ''}`} aria-live="polite">
      {pending ? <LoaderCircle className="spin" size={18} /> : success ? <Check size={18} /> : <CircleAlert size={18} />}
      <div>
        <strong>{error ? 'Action required' : labels[transaction.phase as keyof typeof labels]}</strong>
        <span>{error?.message ?? (pending ? 'Keep this tab open while Stellar finalizes.' : 'The ledger state is up to date.')}</span>
        {transaction.hash && (
          <a href={`${EXPLORER_BASE}/tx/${transaction.hash}`} rel="noreferrer" target="_blank">View transaction</a>
        )}
      </div>
      <button className="icon-button" onClick={onClose} title="Dismiss" type="button"><X size={16} /></button>
    </aside>
  )
}
