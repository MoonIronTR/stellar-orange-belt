import type { LedgerEvent } from './stellar'

export function mergeLedgerEvents(
  current: LedgerEvent[],
  incoming: LedgerEvent[],
  limit = 20,
) {
  const events = new Map(current.map((event) => [event.id, event]))
  incoming.forEach((event) => events.set(event.id, event))
  return [...events.values()]
    .sort((a, b) => b.ledger - a.ledger)
    .slice(0, limit)
}
