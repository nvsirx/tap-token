// TapToken CoinGecko proxy (Vercel serverless).
// The CoinGecko API key lives ONLY here, in the COINGECKO_API_KEY env var
// set in the host dashboard. It is never sent to the mobile app or the APK.
//
// GET /api/token?address=<solana mint>
// Returns a clean, normalized JSON summary built from CoinGecko Pro onchain:
//   /onchain/networks/solana/tokens/{address}?include=top_pools
//   /onchain/networks/solana/tokens/{address}/info
//   /onchain/networks/solana/tokens/{address}/top_holders (only as a fallback
//     when /info has no holder distribution; Analyst+ endpoint, Beta)

const BASE = 'https://pro-api.coingecko.com/api/v3'
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

// CoinGecko /info: mint_authority / freeze_authority are string|null.
// Documented example value is "no"; an address string means the authority
// is still active. null/missing means unknown — never report it as safe.
export function normalizeAuthority(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return { status: 'unknown', address: null }
  }
  const trimmed = value.trim()
  const lower = trimmed.toLowerCase()
  if (lower === 'no' || lower === 'none' || lower === 'revoked' || lower === 'false') {
    return { status: 'no', address: null }
  }
  if (lower === 'yes' || lower === 'true') {
    return { status: 'yes', address: null }
  }
  if (lower === 'unknown') {
    return { status: 'unknown', address: null }
  }
  if (BASE58.test(trimmed)) {
    return { status: 'yes', address: trimmed }
  }
  return { status: 'unknown', address: null }
}

async function fetchJson(path, apiKey, timeoutMs = 8000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${BASE}${path}`, {
      headers: { Accept: 'application/json', 'x-cg-pro-api-key': apiKey },
      signal: controller.signal,
      redirect: 'error',
    })
    let body = null
    try {
      body = await response.json()
    } catch {
      body = null
    }
    return { status: response.status, body }
  } finally {
    clearTimeout(timer)
  }
}

export function normalizeToken(address, tokenBody, infoBody, topHoldersBody, warnings) {
  const attrs = tokenBody?.data?.attributes ?? {}
  const info = infoBody?.data?.attributes ?? null
  const included = Array.isArray(tokenBody?.included) ? tokenBody.included : []
  const topPoolId = tokenBody?.data?.relationships?.top_pools?.data?.[0]?.id
  const pool = included.find((item) => item?.id === topPoolId) ?? included[0] ?? null
  const poolAttrs = pool?.attributes ?? null

  const mint = normalizeAuthority(info?.mint_authority)
  const freeze = normalizeAuthority(info?.freeze_authority)

  let top10Pct = toNumber(info?.holders?.distribution_percentage?.top_10)
  if (top10Pct === null && Array.isArray(topHoldersBody?.data?.attributes?.holders)) {
    const holders = topHoldersBody.data.attributes.holders.slice(0, 10)
    const sum = holders.reduce((total, holder) => total + (toNumber(holder.percentage) ?? 0), 0)
    if (holders.length > 0) top10Pct = sum
  }

  return {
    address,
    name: attrs.name ?? info?.name ?? null,
    symbol: attrs.symbol ?? info?.symbol ?? null,
    imageUrl: attrs.image_url ?? info?.image_url ?? null,
    priceUsd: toNumber(attrs.price_usd),
    priceChange24hPct: toNumber(poolAttrs?.price_change_percentage?.h24),
    volume24hUsd: toNumber(attrs.volume_usd?.h24),
    marketCapUsd: toNumber(attrs.market_cap_usd),
    fdvUsd: toNumber(attrs.fdv_usd),
    totalReserveUsd: toNumber(attrs.total_reserve_in_usd),
    topPool: poolAttrs
      ? {
          name: poolAttrs.name ?? null,
          address: poolAttrs.address ?? null,
          reserveUsd: toNumber(poolAttrs.reserve_in_usd),
        }
      : null,
    mintAuthority: mint.status,
    mintAuthorityAddress: mint.address,
    freezeAuthority: freeze.status,
    freezeAuthorityAddress: freeze.address,
    holdersCount: toNumber(info?.holders?.count),
    top10Pct,
    gtScore: toNumber(info?.gt_score),
    gtVerified: typeof info?.gt_verified === 'boolean' ? info.gt_verified : null,
    description: typeof info?.description === 'string' ? info.description : null,
    websites: Array.isArray(info?.websites) ? info.websites.filter((site) => typeof site === 'string') : [],
    source: 'CoinGecko',
    fetchedAt: new Date().toISOString(),
    warnings,
  }
}

function send(res, status, payload, cache = false) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Content-Type', 'application/json')
  if (cache) {
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60')
  } else {
    res.setHeader('Cache-Control', 'no-store')
  }
  res.status(status).json(payload)
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    send(res, 204, {})
    return
  }
  if (req.method !== 'GET') {
    send(res, 405, { error: 'Method not allowed. Use GET.' })
    return
  }

  const address = typeof req.query?.address === 'string' ? req.query.address.trim() : ''
  if (!BASE58.test(address)) {
    send(res, 400, { error: 'Invalid Solana token address. Expected a base58 mint address.' })
    return
  }

  const apiKey = process.env.COINGECKO_API_KEY
  if (!apiKey) {
    send(res, 500, {
      error: 'Proxy is not configured: COINGECKO_API_KEY is not set on the server.',
    })
    return
  }

  const warnings = []
  let tokenResult
  let infoResult
  try {
    ;[tokenResult, infoResult] = await Promise.all([
      fetchJson(`/onchain/networks/solana/tokens/${address}?include=top_pools`, apiKey),
      fetchJson(`/onchain/networks/solana/tokens/${address}/info`, apiKey).catch(() => null),
    ])
  } catch {
    send(res, 502, { error: 'Could not reach CoinGecko. Try again in a moment.' })
    return
  }

  if (tokenResult.status === 404) {
    send(res, 404, { error: 'Token not found on CoinGecko. Check the address and try again.' })
    return
  }
  if (tokenResult.status === 429) {
    send(res, 429, { error: 'CoinGecko rate limit reached. Wait a moment and try again.' })
    return
  }
  if (tokenResult.status !== 200 || !tokenResult.body?.data) {
    send(res, 502, { error: `CoinGecko returned HTTP ${tokenResult.status}. Try again later.` })
    return
  }

  let infoBody = null
  if (infoResult && infoResult.status === 200 && infoResult.body?.data) {
    infoBody = infoResult.body
  } else {
    warnings.push('Token info (authorities, holders, gt_score) unavailable from CoinGecko.')
  }

  // Fallback only: top_holders when /info gave no top-10 distribution.
  let topHoldersBody = null
  const distributionTop10 = infoBody?.data?.attributes?.holders?.distribution_percentage?.top_10
  if (distributionTop10 === undefined || distributionTop10 === null) {
    try {
      const holdersResult = await fetchJson(`/onchain/networks/solana/tokens/${address}/top_holders?holders=10`, apiKey)
      if (holdersResult.status === 200 && holdersResult.body?.data) {
        topHoldersBody = holdersResult.body
      }
    } catch {
      // Optional data; the response stays honest with nulls.
    }
  }

  send(res, 200, normalizeToken(address, tokenResult.body, infoBody, topHoldersBody, warnings), true)
}
