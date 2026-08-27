import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Code2,
  Landmark,
  LogOut,
  Radio,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import fieldwork from './assets/climate-fieldwork.jpg'
import { TransactionToast } from './components/TransactionToast'
import { WalletDialog } from './components/WalletDialog'
import { useProofline } from './hooks/useProofline'
import { ESCROW_CONTRACT_ID, EXPLORER_BASE, milestones } from './lib/config'
import { fromStroops } from './lib/stellar'
import './App.css'

const short = (value?: string) => value ? `${value.slice(0, 5)}…${value.slice(-5)}` : 'Not connected'
const amount = (value: bigint) => fromStroops(value).toLocaleString('en-US', { maximumFractionDigits: 2 })

function App() {
  const proofline = useProofline()
  const [renderedAt] = useState(() => Date.now())
  const [walletOpen, setWalletOpen] = useState(false)
  const [fundAmount, setFundAmount] = useState('5')
  const campaign = proofline.campaign
  const goal = campaign?.goal ?? 1n
  const funded = campaign?.funded ?? 0n
  const progress = Math.min(100, Math.round(Number(funded * 100n / goal)))
  const approval = campaign?.funded
    ? Math.min(100, Math.round(Number(proofline.approvalTotal * 100n / campaign.funded)))
    : 0
  const isBuilder = Boolean(proofline.address && proofline.address === campaign?.builder)
  const daysLeft = campaign ? Math.max(0, Math.ceil((campaign.deadline * 1000 - renderedAt) / 86_400_000)) : 0
  const activeBusy = ['preparing', 'awaiting_signature', 'pending'].includes(proofline.transaction.phase)
  const eventRows = useMemo(() => proofline.events.slice(0, 6), [proofline.events])

  const connect = async (id: Parameters<typeof proofline.connect>[0]) => {
    await proofline.connect(id)
    setWalletOpen(false)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="./" aria-label="Proofline home"><span className="brand-mark">P</span><span>PROOFLINE</span></a>
        <nav aria-label="Primary">
          <a className="active" href="#campaign">Campaign</a>
          <a href="#milestones">Milestones</a>
          <a href="#activity">Activity</a>
        </nav>
        <div className="topbar-actions">
          <span className="network-chip"><i /> TESTNET</span>
          {proofline.address ? (
            <div className="account-menu">
              <button className="account-button" type="button"><span>{short(proofline.address)}</span><ChevronDown size={14} /></button>
              <button className="icon-button disconnect-button" onClick={() => void proofline.disconnect()} title="Disconnect wallet" type="button"><LogOut size={17} /></button>
            </div>
          ) : (
            <button className="primary-button compact" onClick={() => setWalletOpen(true)} type="button"><Wallet size={16} /> Connect</button>
          )}
        </div>
      </header>

      <main>
        <section className="campaign-header" id="campaign">
          <div className="campaign-copy">
            <div className="eyebrow-row"><span className="eyebrow">PUBLIC GOODS / 03</span><span className="verified-label"><ShieldCheck size={14} /> Verified contract</span></div>
            <h1>{campaign?.title ?? 'Loading campaign ledger…'}</h1>
            <p>A milestone-gated funding round for a shared flood-risk dataset. Capital stays in the contract until backers approve delivered work.</p>
            <div className="builder-line"><span>BUILDER</span><strong>{short(campaign?.builder)}</strong><span className="reputation"><Check size={13} /> On-chain delivery record</span></div>
          </div>
          <figure className="project-image">
            <img alt="Field team installing an urban water monitoring sensor" src={fieldwork} />
            <figcaption>FIELD LOG 01 · SENSOR CALIBRATION</figcaption>
          </figure>
        </section>

        <section className="funding-band" aria-label="Funding progress">
          <div className="metric"><span>COMMITTED</span><strong>{amount(funded)} <small>XLM</small></strong></div>
          <div className="progress-block">
            <div className="progress-label"><span>{progress}% funded</span><span>Goal {amount(goal)} XLM</span></div>
            <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
          </div>
          <div className="metric align-right"><span>WINDOW</span><strong>{daysLeft} <small>DAYS</small></strong></div>
        </section>

        <div className="workspace-grid">
          <section className="panel milestones-panel" id="milestones">
            <header className="panel-header"><div><span className="eyebrow">RELEASE SCHEDULE</span><h2>Milestones</h2></div><span className="policy"><Landmark size={15} /> 60% weighted approval</span></header>
            <div className="milestone-list">
              {milestones.map((milestone, index) => {
                const state = index < (campaign?.currentMilestone ?? 0) ? 'complete' : index === (campaign?.currentMilestone ?? 0) ? 'active' : 'locked'
                return (
                  <article className={`milestone-row is-${state}`} key={milestone.label}>
                    <div className="milestone-index">{state === 'complete' ? <Check size={15} /> : String(index + 1).padStart(2, '0')}</div>
                    <div className="milestone-copy"><div><h3>{milestone.label}</h3><span className={`state-label ${state}`}>{state}</span></div><p>{milestone.detail}</p></div>
                    <strong>{index === 2 ? '33.34' : '33.33'}%</strong>
                  </article>
                )
              })}
            </div>
            <div className="approval-strip">
              <div><span>BACKER APPROVAL · M{(campaign?.currentMilestone ?? 0) + 1}</span><strong>{approval}%</strong></div>
              <div className="approval-track"><span style={{ width: `${approval}%` }} /><i style={{ left: '60%' }} /></div>
              <small>Release threshold at 60%</small>
            </div>
          </section>

          <aside className="panel action-panel" aria-label="Campaign actions">
            <header className="panel-header"><div><span className="eyebrow">YOUR POSITION</span><h2>Back this work</h2></div><CircleDollarSign size={22} /></header>
            {proofline.address ? (
              <>
                <dl className="wallet-stats"><div><dt>Wallet balance</dt><dd>{proofline.balance?.toFixed(2) ?? '—'} XLM</dd></div><div><dt>Committed here</dt><dd>{amount(proofline.contribution)} XLM</dd></div></dl>
                <label className="amount-field"><span>AMOUNT</span><div><input aria-label="Funding amount in XLM" inputMode="decimal" min="0.1" onChange={(event) => setFundAmount(event.target.value)} step="0.1" type="number" value={fundAmount} /><b>XLM</b></div></label>
                <button className="primary-button wide" disabled={activeBusy || Number(fundAmount) <= 0} onClick={() => void proofline.run('fund', Number(fundAmount))} type="button">Commit funds <ArrowUpRight size={17} /></button>
                <button className="secondary-button wide" disabled={activeBusy || proofline.contribution <= 0n} onClick={() => void proofline.run('approve')} type="button"><Check size={17} /> Approve milestone</button>
                {isBuilder && <button className="text-button" disabled={activeBusy} onClick={() => void proofline.run('release')} type="button">Release approved tranche</button>}
                <button className="text-button" disabled={proofline.isFundingAccount} onClick={() => void proofline.requestFunds()} type="button"><RefreshCw className={proofline.isFundingAccount ? 'spin' : ''} size={14} /> Request test XLM</button>
              </>
            ) : (
              <div className="connect-prompt"><Wallet size={26} /><h3>Connect to participate</h3><p>Choose a supported signer to commit XLM and vote on milestone releases.</p><button className="primary-button wide" onClick={() => setWalletOpen(true)} type="button">Connect wallet</button></div>
            )}
            <footer className="escrow-note"><ShieldCheck size={16} /><span><strong>Non-custodial escrow</strong>Funds move only through audited contract rules.</span></footer>
          </aside>

          <section className="panel activity-panel" id="activity">
            <header className="panel-header"><div><span className="eyebrow">CONTRACT EVENTS</span><h2>Ledger activity</h2></div><span className={`live-state ${proofline.isLive ? 'online' : ''}`}><Radio size={14} /> {proofline.isLive ? 'LIVE · 6S' : 'RECONNECTING'}</span></header>
            <div className="activity-table" role="table">
              <div className="activity-head" role="row"><span>Event</span><span>Address</span><span>Value</span><span>Ledger</span></div>
              {eventRows.length ? eventRows.map((event) => (
                <a className="activity-row" href={`${EXPLORER_BASE}/tx/${event.txHash}`} key={event.id} rel="noreferrer" role="row" target="_blank">
                  <span className={`event-kind ${event.kind}`}>{event.kind}</span><span>{short(event.actor)}</span><strong>{amount(event.amount)} XLM</strong><span>#{event.ledger} <ArrowUpRight size={13} /></span>
                </a>
              )) : <div className="empty-activity"><Clock3 size={18} /><span>Waiting for the next contract event</span></div>}
            </div>
          </section>

          <aside className="panel contract-panel">
            <span className="eyebrow">ON-CHAIN POLICY</span>
            <h2>Two contracts.<br />One accountable flow.</h2>
            <div className="contract-route"><div><span>01</span><strong>Escrow</strong><small>Funds + approvals</small></div><i /><div><span>02</span><strong>Reputation</strong><small>Delivery record</small></div></div>
            <a href={ESCROW_CONTRACT_ID ? `${EXPLORER_BASE}/contract/${ESCROW_CONTRACT_ID}` : 'https://stellar.expert/explorer/testnet'} rel="noreferrer" target="_blank">Inspect on Stellar Expert <ArrowUpRight size={14} /></a>
          </aside>
        </div>
      </main>

      <footer className="site-footer"><span>PROOFLINE · ORANGE BELT</span><span>Built on Stellar / Testnet</span><a href="https://github.com/MoonIronTR/stellar-orange-belt" rel="noreferrer" target="_blank"><Code2 size={15} /> Source</a></footer>
      {walletOpen && <WalletDialog availability={proofline.availability} connecting={proofline.connecting} onClose={() => setWalletOpen(false)} onConnect={connect} />}
      <TransactionToast error={proofline.error} transaction={proofline.transaction} onClose={proofline.clearError} />
    </div>
  )
}

export default App
