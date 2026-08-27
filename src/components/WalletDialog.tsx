import { ArrowUpRight, Check, LoaderCircle, X } from 'lucide-react'
import { walletOptions, type WalletId } from '../lib/wallets'

interface Props {
  availability: Record<string, boolean>
  connecting?: WalletId
  onClose: () => void
  onConnect: (id: WalletId) => Promise<void>
}

export function WalletDialog({ availability, connecting, onClose, onConnect }: Props) {
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        aria-labelledby="wallet-title"
        aria-modal="true"
        className="wallet-dialog"
        role="dialog"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="dialog-header">
          <div>
            <span className="eyebrow">SIGNER / TESTNET</span>
            <h2 id="wallet-title">Connect a wallet</h2>
          </div>
          <button className="icon-button" onClick={onClose} title="Close" type="button">
            <X aria-hidden="true" size={18} />
          </button>
        </header>
        <div className="wallet-list">
          {walletOptions.map((wallet) => {
            const available = availability[wallet.id] ?? false
            return (
              <div className="wallet-row" key={wallet.id}>
                <button
                  className="wallet-choice"
                  disabled={Boolean(connecting)}
                  onClick={() => void onConnect(wallet.id)}
                  type="button"
                >
                  <img alt="" height="32" src={wallet.icon} width="32" />
                  <span><strong>{wallet.name}</strong><small>{available ? 'Detected' : 'Connect or install'}</small></span>
                  {connecting === wallet.id ? <LoaderCircle className="spin" size={17} /> : available ? <Check size={17} /> : null}
                </button>
                {!available && (
                  <a className="wallet-install" href={wallet.installUrl} rel="noreferrer" target="_blank" title={`Open ${wallet.name}`}>
                    <ArrowUpRight size={16} />
                  </a>
                )}
              </div>
            )
          })}
        </div>
        <footer className="dialog-footer">4 wallet providers · Stellar Testnet</footer>
      </section>
    </div>
  )
}
