import { Networks } from '@creit-tech/stellar-wallets-kit/types'

export const NETWORK = Networks.TESTNET
export const RPC_URL =
  import.meta.env.VITE_STELLAR_RPC_URL ?? 'https://soroban-testnet.stellar.org'
export const HORIZON_URL = 'https://horizon-testnet.stellar.org'
export const ESCROW_CONTRACT_ID =
  import.meta.env.VITE_ESCROW_CONTRACT_ID ??
  'CCP6UNQ6GJLZ44SPTNYGT4KP7OBMPGK7CB2KZB77PO4ST2AYT4UWAFY6'
export const REPUTATION_CONTRACT_ID =
  import.meta.env.VITE_REPUTATION_CONTRACT_ID ??
  'CAVKA5CYFUJIQPTG2PN6CWAB2UMUVUDP3RITHEPJFQQ2N2FO5EUGSNBF'
export const VIEW_SOURCE =
  import.meta.env.VITE_VIEW_SOURCE ??
  'GASWDOPDKETRNVPMYIL2JQAGMUA3LDX4ILKJDAKVIDPMVINBU2HL5ANF'
export const EXPLORER_BASE = 'https://stellar.expert/explorer/testnet'

export const milestones = [
  { label: 'Discovery', detail: 'Field research and open data specification' },
  { label: 'Pilot', detail: 'Public testnet release with three data partners' },
  { label: 'Handoff', detail: 'Open-source toolkit and operator documentation' },
] as const
