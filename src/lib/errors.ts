export type AppErrorCode =
  | 'wallet_not_found'
  | 'user_rejected'
  | 'insufficient_balance'
  | 'campaign_closed'
  | 'duplicate_approval'
  | 'approval_pending'
  | 'wrong_network'
  | 'rpc_error'
  | 'unknown'

const messages: Record<AppErrorCode, string> = {
  wallet_not_found: 'That wallet is not installed or could not be reached.',
  user_rejected: 'The request was rejected in your wallet.',
  insufficient_balance: 'This account needs more testnet XLM for the amount and network fee.',
  campaign_closed: 'This funding window is already closed.',
  duplicate_approval: 'This address already approved the active milestone.',
  approval_pending: 'Backer approval has not reached the 60% release threshold.',
  wrong_network: 'Switch the wallet to Stellar Testnet and try again.',
  rpc_error: 'The Stellar RPC is temporarily unavailable. Data will retry automatically.',
  unknown: 'The transaction could not be completed.',
}

export class AppError extends Error {
  readonly code: AppErrorCode
  readonly cause?: unknown

  constructor(
    code: AppErrorCode,
    message = messages[code],
    cause?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.cause = cause
  }
}

export function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name} ${error.message}`
  if (typeof error === 'string') return error
  if (error && typeof error === 'object') {
    return Object.values(error as Record<string, unknown>).filter(Boolean).join(' ')
  }
  return String(error)
}

export function classifyError(error: unknown): AppError {
  if (error instanceof AppError) return error
  const text = errorText(error).toLowerCase()

  if (/reject|declin|denied|cancel|user closed/.test(text)) {
    return new AppError('user_rejected', undefined, error)
  }
  if (/insufficient|underfunded|account not found|resource missing/.test(text)) {
    return new AppError('insufficient_balance', undefined, error)
  }
  if (/not installed|not connected|wallet not found|extension not found/.test(text)) {
    return new AppError('wallet_not_found', undefined, error)
  }
  if (/alreadyapproved|already approved|contract, #6/.test(text)) {
    return new AppError('duplicate_approval', undefined, error)
  }
  if (/approvalpending|contract, #7/.test(text)) {
    return new AppError('approval_pending', undefined, error)
  }
  if (/campaignclosed|contract, #4/.test(text)) {
    return new AppError('campaign_closed', undefined, error)
  }
  if (text.includes('network') && /wrong|unsupported|passphrase/.test(text)) {
    return new AppError('wrong_network', undefined, error)
  }
  if (/fetch|rpc|timeout|networkerror|503|502/.test(text)) {
    return new AppError('rpc_error', undefined, error)
  }
  return new AppError('unknown', undefined, error)
}
