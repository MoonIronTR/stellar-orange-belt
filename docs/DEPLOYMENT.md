# Testnet Deployment Record

Deployment date: 2026-08-27  
Network: Stellar Testnet  
CLI: `stellar 28.0.0`

## Contracts

| Component | Contract ID | WASM SHA-256 |
| --- | --- | --- |
| Milestone escrow | `CCP6UNQ6GJLZ44SPTNYGT4KP7OBMPGK7CB2KZB77PO4ST2AYT4UWAFY6` | `40807cec478e7d8ce6d34ac26890fb08cc601ea045652d998cb67b19e3513307` |
| Builder reputation | `CAVKA5CYFUJIQPTG2PN6CWAB2UMUVUDP3RITHEPJFQQ2N2FO5EUGSNBF` | `c80e0edadccc9af2201950129993348ef9e159672b5603a67ae700ed01946f06` |

The escrow uses the native testnet XLM SAC at
`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`.

## Transactions

| Action | Transaction |
| --- | --- |
| Reputation deployment | [`1708ed60…67e0`](https://stellar.expert/explorer/testnet/tx/1708ed6054ca4fadf3a5e534687388d335f5d306e14f06989c7213470c4a67e0) |
| Escrow deployment | [`712e8af4…8155`](https://stellar.expert/explorer/testnet/tx/712e8af421075149b11d4b0919def8d5bc7941b7706f8439516f3f98bd858155) |
| Fund 75 XLM | [`cfa49c85…f5a7`](https://stellar.expert/explorer/testnet/tx/cfa49c853a5fcc4b440d9d22b3c214e3723bdfe14c0b81a83fea82b7341af5a7) |
| Approve milestone | [`b48c9cc9…b55f`](https://stellar.expert/explorer/testnet/tx/b48c9cc9f32b05710f6cff9370095ba3ea1e6dea44669a860df6b1f7fbc9b55f) |
| Release + reputation update | [`48179a5a…e525`](https://stellar.expert/explorer/testnet/tx/48179a5ad11d74173f4565cedaa1fe13971e0943b040d182da467808047ae525) |

The release transaction is the inter-contract proof. It atomically:

1. transfers 25 XLM from escrow to the builder;
2. invokes `reputation.record_success`;
3. emits `reputation_updated` and `released` contract events.

## Verified State

```json
{
  "funded": "750000000",
  "goal": "750000000",
  "released": "250000000",
  "current_milestone": 1
}
```
