import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppError } from '../lib/errors'
import { classifyError } from '../lib/errors'
import {
  contractArgs,
  fundTestnetAccount,
  getApprovalTotal,
  getCampaign,
  getContribution,
  getEvents,
  getXlmBalance,
  invokeContract,
  type Campaign,
  type LedgerEvent,
  type TransactionPhase,
} from '../lib/stellar'
import {
  connectWallet,
  disconnectWallet,
  initializeWalletKit,
  walletAvailability,
  type WalletId,
} from '../lib/wallets'

export interface TransactionState {
  phase: 'idle' | TransactionPhase
  hash?: string
}

function mergeEvents(current: LedgerEvent[], incoming: LedgerEvent[]) {
  const events = new Map(current.map((event) => [event.id, event]))
  incoming.forEach((event) => events.set(event.id, event))
  return [...events.values()].sort((a, b) => b.ledger - a.ledger).slice(0, 20)
}

export function useProofline() {
  const [campaign, setCampaign] = useState<Campaign>()
  const [address, setAddress] = useState<string>()
  const [walletId, setWalletId] = useState<WalletId>()
  const [availability, setAvailability] = useState<Record<string, boolean>>({})
  const [balance, setBalance] = useState<number>()
  const [contribution, setContribution] = useState(0n)
  const [approvalTotal, setApprovalTotal] = useState(0n)
  const [events, setEvents] = useState<LedgerEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const [isFundingAccount, setIsFundingAccount] = useState(false)
  const [connecting, setConnecting] = useState<WalletId>()
  const [error, setError] = useState<AppError>()
  const [transaction, setTransaction] = useState<TransactionState>({ phase: 'idle' })
  const cursor = useRef<string | undefined>(undefined)

  const refresh = useCallback(async () => {
    try {
      const nextCampaign = await getCampaign()
      const [nextApproval, eventPage] = await Promise.all([
        getApprovalTotal(nextCampaign.currentMilestone),
        getEvents(cursor.current),
      ])
      setCampaign(nextCampaign)
      setApprovalTotal(nextApproval)
      setEvents((current) => mergeEvents(current, eventPage.events))
      cursor.current = eventPage.cursor || cursor.current
      setIsLive(true)
      setError(undefined)
    } catch (cause) {
      setIsLive(false)
      setError(classifyError(cause))
    }
  }, [])

  useEffect(() => {
    initializeWalletKit()
    void walletAvailability().then(setAvailability)
    // oxlint-disable-next-line react/set-state-in-effect
    void refresh().finally(() => setIsLoading(false))
    const interval = window.setInterval(() => void refresh(), 6_000)
    return () => window.clearInterval(interval)
  }, [refresh])

  const connect = useCallback(async (selected: WalletId) => {
    setConnecting(selected)
    setError(undefined)
    try {
      const nextAddress = await connectWallet(selected)
      const [nextBalance, nextContribution] = await Promise.all([
        getXlmBalance(nextAddress),
        getContribution(nextAddress),
      ])
      setAddress(nextAddress)
      setWalletId(selected)
      setBalance(nextBalance)
      setContribution(nextContribution)
    } catch (cause) {
      setError(classifyError(cause))
      throw cause
    } finally {
      setConnecting(undefined)
    }
  }, [])

  const disconnect = useCallback(async () => {
    try {
      await disconnectWallet()
    } finally {
      setAddress(undefined)
      setWalletId(undefined)
      setBalance(undefined)
      setContribution(0n)
      setTransaction({ phase: 'idle' })
    }
  }, [])

  const run = useCallback(async (method: 'fund' | 'approve' | 'release' | 'refund', amount?: number) => {
    if (!address || !campaign) return
    setError(undefined)
    setTransaction({ phase: 'preparing' })
    try {
      const args = method === 'fund'
        ? contractArgs.fund(address, amount ?? 0)
        : method === 'approve'
          ? contractArgs.approve(address, campaign.currentMilestone)
          : method === 'refund'
            ? contractArgs.refund(address)
            : contractArgs.release()
      await invokeContract(address, method, args, (phase, hash) => {
        setTransaction((current) => ({ phase, hash: hash ?? current.hash }))
      })
      const [nextBalance, nextContribution] = await Promise.all([
        getXlmBalance(address),
        getContribution(address),
      ])
      setBalance(nextBalance)
      setContribution(nextContribution)
      await refresh()
    } catch (cause) {
      setError(classifyError(cause))
    }
  }, [address, campaign, refresh])

  const requestFunds = useCallback(async () => {
    if (!address) return
    setIsFundingAccount(true)
    try {
      setBalance(await fundTestnetAccount(address))
    } catch (cause) {
      setError(classifyError(cause))
    } finally {
      setIsFundingAccount(false)
    }
  }, [address])

  return {
    campaign, address, walletId, availability, balance, contribution,
    approvalTotal, events, isLoading, isLive, isFundingAccount,
    connecting, error, transaction, connect, disconnect, run, requestFunds,
    clearError: () => setError(undefined),
  }
}
