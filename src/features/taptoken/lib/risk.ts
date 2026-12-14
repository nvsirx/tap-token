export type AuthorityStatus = 'yes' | 'no' | 'unknown'
export type RiskLevel = 'Low' | 'Medium' | 'High'

export interface RiskInputs {
  mintAuthority: AuthorityStatus
  freezeAuthority: AuthorityStatus
  /** Percentage of supply held by the top 10 wallets, 0-100, or null. */
  top10Pct: number | null
  /** Total reserve across pools in USD (CoinGecko total_reserve_in_usd), or null. */
  totalReserveUsd: number | null
  /** CoinGecko gt_score 0-100, or null. */
  gtScore: number | null
}

export interface RiskVerdict {
  level: RiskLevel
  score: number
  reasons: string[]
  sentence: string
}

/**
 * TapToken's own deterministic risk verdict — computed in the app from
 * CoinGecko data, NOT a CoinGecko field.
 *
 * Points: mint authority active +3 (unknown +1); freeze authority active +3
 * (unknown +1); top-10 holders >=80% +3, >=50% +2, >=30% +1 (unknown +1);
 * reserve <$1k +3, <$10k +2, <$100k +1 (unknown +1);
 * gt_score <30 +2, <60 +1 (unknown +0).
 * Level: score >=5 High, >=2 Medium, otherwise Low — except missing data
 * can never read as safe: any unknown core input floors the verdict at Medium.
 */
export function computeRisk(inputs: RiskInputs): RiskVerdict {
  let score = 0
  const reasons: string[] = []
  let hasUnknownCore = false

  if (inputs.mintAuthority === 'yes') {
    score += 3
    reasons.push('the mint authority is still active, so more tokens can be created')
  } else if (inputs.mintAuthority === 'unknown') {
    score += 1
    hasUnknownCore = true
    reasons.push('the mint authority status is unknown')
  }

  if (inputs.freezeAuthority === 'yes') {
    score += 3
    reasons.push('the freeze authority is still active, so wallets can be frozen')
  } else if (inputs.freezeAuthority === 'unknown') {
    score += 1
    hasUnknownCore = true
    reasons.push('the freeze authority status is unknown')
  }

  if (inputs.top10Pct === null) {
    score += 1
    hasUnknownCore = true
    reasons.push('holder concentration is unknown')
  } else if (inputs.top10Pct >= 80) {
    score += 3
    reasons.push(`the top 10 wallets hold ${inputs.top10Pct.toFixed(1)}% of supply`)
  } else if (inputs.top10Pct >= 50) {
    score += 2
    reasons.push(`the top 10 wallets hold ${inputs.top10Pct.toFixed(1)}% of supply`)
  } else if (inputs.top10Pct >= 30) {
    score += 1
    reasons.push(`the top 10 wallets hold ${inputs.top10Pct.toFixed(1)}% of supply`)
  }

  if (inputs.totalReserveUsd === null) {
    score += 1
    hasUnknownCore = true
    reasons.push('pool reserve (liquidity) is unknown')
  } else if (inputs.totalReserveUsd < 1_000) {
    score += 3
    reasons.push('pool reserve is under $1,000, so selling may be hard')
  } else if (inputs.totalReserveUsd < 10_000) {
    score += 2
    reasons.push('pool reserve is under $10,000, so prices can move sharply')
  } else if (inputs.totalReserveUsd < 100_000) {
    score += 1
    reasons.push('pool reserve is under $100,000')
  }

  if (inputs.gtScore !== null) {
    if (inputs.gtScore < 30) {
      score += 2
      reasons.push(`its CoinGecko gt_score is low (${Math.round(inputs.gtScore)}/100)`)
    } else if (inputs.gtScore < 60) {
      score += 1
      reasons.push(`its CoinGecko gt_score is middling (${Math.round(inputs.gtScore)}/100)`)
    }
  }

  let level: RiskLevel = score >= 5 ? 'High' : score >= 2 ? 'Medium' : 'Low'
  if (level === 'Low' && hasUnknownCore) level = 'Medium'

  const sentence =
    reasons.length === 0
      ? 'Mint and freeze authorities look revoked, holders are spread out, and pool reserve is healthy.'
      : `Watch out: ${reasons.join('; ')}.`

  return { level, score, reasons, sentence }
}
