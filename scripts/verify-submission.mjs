const HORIZON = 'https://horizon-testnet.stellar.org'
const LIVE_DEMO = 'https://moonirontr.github.io/stellar-orange-belt/'
const DEMO_VIDEO = 'https://github.com/MoonIronTR/stellar-orange-belt/releases/download/v1.0.0-orange-belt/proofline-demo.webm'

const transactions = [
  ['fund', 'cfa49c853a5fcc4b440d9d22b3c214e3723bdfe14c0b81a83fea82b7341af5a7'],
  ['approval', 'b48c9cc9f32b05710f6cff9370095ba3ea1e6dea44669a860df6b1f7fbc9b55f'],
  ['release and inter-contract call', '48179a5ad11d74173f4565cedaa1fe13971e0943b040d182da467808047ae525'],
]

async function requireOk(url, label) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${label} returned HTTP ${response.status}`)
  console.log(`[PASS] ${label}`)
  return response
}

await requireOk(LIVE_DEMO, 'live demo')
const video = await requireOk(DEMO_VIDEO, 'demo video')
const videoSize = Number(video.headers.get('content-length') ?? 0)
if (videoSize && videoSize < 100_000) throw new Error('demo video is unexpectedly small')

for (const [label, hash] of transactions) {
  const response = await requireOk(`${HORIZON}/transactions/${hash}`, `${label} transaction`)
  const transaction = await response.json()
  if (!transaction.successful) throw new Error(`${label} transaction is not successful`)
  console.log(`       ledger ${transaction.ledger} · ${hash}`)
}

console.log('[PASS] Orange Belt submission evidence is publicly verifiable')
