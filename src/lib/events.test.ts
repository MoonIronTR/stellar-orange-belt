import { describe, expect, it } from 'vitest'
import { mergeLedgerEvents } from './events'
import type { LedgerEvent } from './stellar'

function event(id: string, ledger: number, value = 1): LedgerEvent {
  return {
    id,
    kind: 'funded',
    actor: 'GASWDOPDKETRNVPMYIL2JQAGMUA3LDX4ILKJDAKVIDPMVINBU2HL5ANF',
    amount: BigInt(value),
    ledger,
    closedAt: '2026-08-27T12:50:10Z',
    txHash: id.padEnd(64, '0'),
  }
}

describe('mergeLedgerEvents', () => {
  it('deduplicates cursor overlap and keeps the newest event value', () => {
    const merged = mergeLedgerEvents([event('same', 10, 1)], [event('same', 11, 2)])
    expect(merged).toHaveLength(1)
    expect(merged[0]).toMatchObject({ id: 'same', ledger: 11, amount: 2n })
  })

  it('orders events by newest ledger first', () => {
    const merged = mergeLedgerEvents([event('old', 8)], [event('new', 12), event('middle', 10)])
    expect(merged.map(({ id }) => id)).toEqual(['new', 'middle', 'old'])
  })

  it('caps retained activity to the requested limit', () => {
    const merged = mergeLedgerEvents([], [event('one', 1), event('two', 2), event('three', 3)], 2)
    expect(merged.map(({ id }) => id)).toEqual(['three', 'two'])
  })
})
