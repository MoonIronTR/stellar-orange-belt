export const toStroops = (xlm: number) => BigInt(Math.round(xlm * 10_000_000))
export const fromStroops = (stroops: bigint) => Number(stroops) / 10_000_000
