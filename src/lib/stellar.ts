import {
  Address,
  Contract,
  Horizon,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from '@stellar/stellar-sdk'
import {
  ESCROW_CONTRACT_ID,
  HORIZON_URL,
  NETWORK,
  RPC_URL,
  VIEW_SOURCE,
} from './config'
import { AppError, classifyError } from './errors'
import { signTransaction } from './wallets'
import { toStroops } from './amounts'
export { fromStroops, toStroops } from './amounts'

export type TransactionPhase =
  | 'preparing'
  | 'awaiting_signature'
  | 'pending'
  | 'success'
  | 'failed'

export interface Campaign {
  builder: string
  token: string
  reputation: string
  title: string
  goal: bigint
  funded: bigint
  released: bigint
  deadline: number
  currentMilestone: number
}

export interface LedgerEvent {
  id: string
  kind: 'funded' | 'approved' | 'released' | 'refunded'
  actor: string
  amount: bigint
  milestone?: number
  ledger: number
  closedAt: string
  txHash: string
}

const rpcServer = new rpc.Server(RPC_URL)
const horizonServer = new Horizon.Server(HORIZON_URL)

const fallbackCampaign: Campaign = {
  builder: VIEW_SOURCE,
  token: '',
  reputation: '',
  title: 'Open climate data index',
  goal: 750_000_000n,
  funded: 485_000_000n,
  released: 0n,
  deadline: 1_799_964_000,
  currentMilestone: 0,
}

function normalizeCampaign(value: Record<string, unknown>): Campaign {
  return {
    builder: String(value.builder ?? ''),
    token: String(value.token ?? ''),
    reputation: String(value.reputation ?? ''),
    title: String(value.title ?? fallbackCampaign.title),
    goal: BigInt(value.goal as bigint | number | string),
    funded: BigInt(value.funded as bigint | number | string),
    released: BigInt(value.released as bigint | number | string),
    deadline: Number(value.deadline),
    currentMilestone: Number(value.current_milestone ?? value.currentMilestone),
  }
}

async function simulate(method: string, ...args: ReturnType<typeof nativeToScVal>[]) {
  if (!ESCROW_CONTRACT_ID || !VIEW_SOURCE) return undefined
  const source = await rpcServer.getAccount(VIEW_SOURCE)
  const transaction = new TransactionBuilder(source, {
    fee: '100',
    networkPassphrase: NETWORK,
  })
    .addOperation(new Contract(ESCROW_CONTRACT_ID).call(method, ...args))
    .setTimeout(30)
    .build()
  const response = await rpcServer.simulateTransaction(transaction)
  if (rpc.Api.isSimulationError(response)) throw new Error(response.error)
  if (!rpc.Api.isSimulationSuccess(response) || !response.result) return undefined
  return scValToNative(response.result.retval)
}

export async function getCampaign(): Promise<Campaign> {
  try {
    const value = await simulate('campaign')
    return value ? normalizeCampaign(value as Record<string, unknown>) : fallbackCampaign
  } catch (error) {
    throw classifyError(error)
  }
}

export async function getContribution(address: string): Promise<bigint> {
  const value = await simulate('contribution', new Address(address).toScVal())
  return BigInt((value as bigint | number | string | undefined) ?? 0)
}

export async function getApprovalTotal(milestone: number): Promise<bigint> {
  const value = await simulate(
    'approval_total',
    nativeToScVal(milestone, { type: 'u32' }),
  )
  return BigInt((value as bigint | number | string | undefined) ?? 0)
}

export async function getXlmBalance(address: string): Promise<number> {
  try {
    const account = await horizonServer.loadAccount(address)
    const balance = account.balances.find((item) => item.asset_type === 'native')
    return Number(balance?.balance ?? 0)
  } catch (error) {
    throw classifyError(error)
  }
}

export async function fundTestnetAccount(address: string): Promise<number> {
  const response = await fetch(
    `https://friendbot.stellar.org?addr=${encodeURIComponent(address)}`,
  )
  if (!response.ok) {
    const message = await response.text()
    if (!message.toLowerCase().includes('already funded')) throw new Error(message)
  }
  return getXlmBalance(address)
}

export async function invokeContract(
  address: string,
  method: 'fund' | 'approve' | 'release' | 'refund',
  args: ReturnType<typeof nativeToScVal>[],
  onPhase: (phase: TransactionPhase, hash?: string) => void,
) {
  if (!ESCROW_CONTRACT_ID) throw new AppError('rpc_error', 'Contract is not configured.')
  try {
    onPhase('preparing')
    const source = await rpcServer.getAccount(address)
    const transaction = new TransactionBuilder(source, {
      fee: '100',
      networkPassphrase: NETWORK,
    })
      .addOperation(new Contract(ESCROW_CONTRACT_ID).call(method, ...args))
      .setTimeout(300)
      .build()
    const prepared = await rpcServer.prepareTransaction(transaction)
    onPhase('awaiting_signature')
    const { signedTxXdr } = await signTransaction(prepared.toXDR(), address)
    const signed = TransactionBuilder.fromXDR(signedTxXdr, NETWORK)
    const sent = await rpcServer.sendTransaction(signed)
    if (sent.status === 'ERROR') throw new Error(sent.errorResult?.toXDR('base64'))
    onPhase('pending', sent.hash)

    for (let attempt = 0; attempt < 30; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 1_500))
      const result = await rpcServer.getTransaction(sent.hash)
      if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        onPhase('success', sent.hash)
        return sent.hash
      }
      if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
        throw new Error('Contract transaction failed')
      }
    }
    throw new Error('RPC timeout while waiting for finality')
  } catch (error) {
    onPhase('failed')
    throw classifyError(error)
  }
}

export const contractArgs = {
  fund: (address: string, xlm: number) => [
    new Address(address).toScVal(),
    nativeToScVal(toStroops(xlm), { type: 'i128' }),
  ],
  approve: (address: string, milestone: number) => [
    new Address(address).toScVal(),
    nativeToScVal(milestone, { type: 'u32' }),
  ],
  release: () => [],
  refund: (address: string) => [new Address(address).toScVal()],
}

export async function getEvents(cursor?: string) {
  if (!ESCROW_CONTRACT_ID) return { events: [] as LedgerEvent[], cursor: '' }
  const request = cursor
    ? { filters: [{ type: 'contract' as const, contractIds: [ESCROW_CONTRACT_ID] }], cursor, limit: 50 }
    : await initialEventRequest()
  const response = await rpcServer.getEvents(request)
  const events = response.events.flatMap((event): LedgerEvent[] => {
    const topics = event.topic.map((item) => String(scValToNative(item)).toLowerCase())
    const rawKind = topics.find((topic) => /funded|approved|released|refunded/.test(topic))
    if (!rawKind) return []
    const kind = rawKind.match(/funded|approved|released|refunded/)?.[0] as LedgerEvent['kind']
    const value = scValToNative(event.value) as Record<string, unknown>
    return [{
      id: event.id,
      kind,
      actor: String(value.backer ?? value.builder ?? topics[1] ?? ''),
      amount: BigInt((value.amount ?? value.weight ?? 0) as bigint | number | string),
      milestone: value.milestone === undefined ? undefined : Number(value.milestone),
      ledger: event.ledger,
      closedAt: event.ledgerClosedAt,
      txHash: event.txHash,
    }]
  })
  return { events, cursor: response.cursor }
}

async function initialEventRequest() {
  const health = await rpcServer.getHealth()
  return {
    filters: [{ type: 'contract' as const, contractIds: [ESCROW_CONTRACT_ID] }],
    startLedger: Math.max(health.oldestLedger, health.latestLedger - 8_000),
    limit: 50,
  }
}
