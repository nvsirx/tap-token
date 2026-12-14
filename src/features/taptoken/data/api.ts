import type { TokenData } from '../lib/types'

/**
 * All CoinGecko calls go through the proxy in proxy/. The app never holds
 * a CoinGecko API key. EXPO_PUBLIC_PROXY_URL points at the deployed proxy.
 */
export function getProxyUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_PROXY_URL?.trim()
  return url ? url.replace(/\/+$/, '') : null
}

export class TokenFetchError extends Error {}

export async function fetchToken(address: string): Promise<TokenData> {
  const proxyUrl = getProxyUrl()
  if (!proxyUrl) {
    throw new TokenFetchError(
      'Data proxy not configured yet. Set EXPO_PUBLIC_PROXY_URL to the deployed TapToken proxy (see README) and rebuild.',
    )
  }
  let response: Response
  try {
    response = await fetch(`${proxyUrl}/api/token?address=${encodeURIComponent(address)}`, {
      headers: { Accept: 'application/json' },
    })
  } catch {
    throw new TokenFetchError('Could not reach the data proxy. Check your connection and try again.')
  }
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    body = null
  }
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Data proxy returned HTTP ${response.status}.`
    throw new TokenFetchError(message)
  }
  return body as TokenData
}
