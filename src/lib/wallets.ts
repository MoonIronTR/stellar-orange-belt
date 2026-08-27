import { StellarWalletsKit } from '@creit-tech/stellar-wallets-kit/sdk'
import { AlbedoModule } from '@creit-tech/stellar-wallets-kit/modules/albedo'
import { FreighterModule } from '@creit-tech/stellar-wallets-kit/modules/freighter'
import { RabetModule } from '@creit-tech/stellar-wallets-kit/modules/rabet'
import { xBullModule } from '@creit-tech/stellar-wallets-kit/modules/xbull'
import type { ModuleInterface } from '@creit-tech/stellar-wallets-kit/types'
import { NETWORK } from './config'
import { AppError, classifyError } from './errors'

const modules: ModuleInterface[] = [
  new FreighterModule(),
  new xBullModule(),
  new AlbedoModule(),
  new RabetModule(),
]

export const walletOptions = modules.map((module) => ({
  id: module.productId,
  name: module.productName,
  icon: module.productIcon,
  installUrl: module.productUrl,
}))
export type WalletId = (typeof walletOptions)[number]['id']

let initialized = false

export function initializeWalletKit() {
  if (initialized) return
  StellarWalletsKit.init({
    network: NETWORK,
    modules,
    authModal: { showInstallLabel: true, hideUnsupportedWallets: false },
  })
  initialized = true
}

export async function walletAvailability(): Promise<Record<string, boolean>> {
  initializeWalletKit()
  const entries = await Promise.all(
    modules.map(async (module) => {
      try {
        return [module.productId, await module.isAvailable()] as const
      } catch {
        return [module.productId, false] as const
      }
    }),
  )
  return Object.fromEntries(entries)
}

export async function connectWallet(walletId: WalletId): Promise<string> {
  initializeWalletKit()
  const selected = modules.find((module) => module.productId === walletId)
  if (!selected) throw new AppError('wallet_not_found')
  try {
    StellarWalletsKit.setWallet(walletId)
    StellarWalletsKit.setNetwork(NETWORK)
    const { address } = await StellarWalletsKit.fetchAddress()
    if (!address) throw new AppError('wallet_not_found')
    return address
  } catch (error) {
    throw classifyError(error)
  }
}

export async function disconnectWallet() {
  initializeWalletKit()
  await StellarWalletsKit.disconnect()
}

export async function signTransaction(xdr: string, address: string) {
  initializeWalletKit()
  try {
    return await StellarWalletsKit.signTransaction(xdr, {
      address,
      networkPassphrase: NETWORK,
    })
  } catch (error) {
    throw classifyError(error)
  }
}
