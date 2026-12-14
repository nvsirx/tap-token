import type { AuthorityStatus } from './risk'

export interface TokenData {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  priceUsd: number | null
  priceChange24hPct: number | null
  volume24hUsd: number | null
  marketCapUsd: number | null
  fdvUsd: number | null
  /** CoinGecko total_reserve_in_usd: this token's reserve across its pools. */
  totalReserveUsd: number | null
  topPool: { name: string | null; address: string | null; reserveUsd: number | null } | null
  mintAuthority: AuthorityStatus
  mintAuthorityAddress: string | null
  freezeAuthority: AuthorityStatus
  freezeAuthorityAddress: string | null
  holdersCount: number | null
  top10Pct: number | null
  gtScore: number | null
  gtVerified: boolean | null
  description: string | null
  websites: string[]
  fetchedAt: string
  warnings: string[]
}

export interface SavedToken {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  savedAt: number
}

export const SAMPLE_TOKENS = [
  { label: 'BONK', address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'USDC', address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
] as const
