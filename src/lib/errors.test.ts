import { describe, expect, it } from 'vitest'
import { AppError, classifyError, errorText } from './errors'

describe('classifyError', () => {
  it('preserves typed errors', () => {
    const error = new AppError('campaign_closed')
    expect(classifyError(error)).toBe(error)
  })

  it.each([
    ['User rejected request', 'user_rejected'],
    ['insufficient balance', 'insufficient_balance'],
    ['wallet not installed', 'wallet_not_found'],
    ['Error(Contract, #6)', 'duplicate_approval'],
    ['Error(Contract, #7)', 'approval_pending'],
    ['RPC timeout', 'rpc_error'],
  ] as const)('maps %s to %s', (message, code) => {
    expect(classifyError(new Error(message)).code).toBe(code)
  })
})

describe('errorText', () => {
  it('normalizes provider-shaped errors', () => {
    expect(errorText({ code: -1, message: 'denied' })).toContain('denied')
  })
})
