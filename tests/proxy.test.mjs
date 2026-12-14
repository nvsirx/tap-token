import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import handler, { normalizeAuthority, normalizeToken } from '../proxy/api/token.js'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

function mockRes() {
  return {
    headers: {},
    statusCode: null,
    body: null,
    setHeader(name, value) {
      this.headers[name] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
}

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
  delete process.env.COINGECKO_API_KEY
})

test('normalizeAuthority handles "no", null, address, unknown', () => {
  assert.deepEqual(normalizeAuthority('no'), { status: 'no', address: null })
  assert.deepEqual(normalizeAuthority(null), { status: 'unknown', address: null })
  assert.deepEqual(normalizeAuthority(undefined), { status: 'unknown', address: null })
  assert.deepEqual(normalizeAuthority(BONK), { status: 'yes', address: BONK })
  assert.deepEqual(normalizeAuthority('unknown'), { status: 'unknown', address: null })
})

test('normalizeToken maps CoinGecko shapes', () => {
  const tokenBody = {
    data: {
      attributes: {
        name: 'Bonk',
        symbol: 'BONK',
        image_url: 'https://example.com/bonk.png',
        price_usd: '0.00001',
        market_cap_usd: '1000000',
        fdv_usd: '2000000',
        total_reserve_in_usd: '500000',
        volume_usd: { h24: '12345' },
      },
    },
    included: [
      {
        attributes: {
          name: 'BONK / SOL',
          address: 'pooladdress',
          reserve_in_usd: '400000',
          price_change_percentage: { h24: '3.5' },
        },
      },
    ],
  }
  const infoBody = {
    data: {
      attributes: {
        mint_authority: 'no',
        freeze_authority: 'no',
        gt_score: 88,
        gt_verified: true,
        holders: { count: 1000, distribution_percentage: { top_10: '12.5' } },
        websites: ['https://example.com'],
      },
    },
  }
  const out = normalizeToken(BONK, tokenBody, infoBody, null, [])
  assert.equal(out.symbol, 'BONK')
  assert.equal(out.priceUsd, 0.00001)
  assert.equal(out.priceChange24hPct, 3.5)
  assert.equal(out.totalReserveUsd, 500000)
  assert.equal(out.mintAuthority, 'no')
  assert.equal(out.top10Pct, 12.5)
  assert.equal(out.holdersCount, 1000)
  assert.equal(out.gtScore, 88)
})

test('handler rejects invalid address without calling CoinGecko', async () => {
  process.env.COINGECKO_API_KEY = 'test-key-not-real'
  globalThis.fetch = async () => {
    throw new Error('should not be called')
  }
  const res = mockRes()
  await handler({ method: 'GET', query: { address: 'nope' } }, res)
  assert.equal(res.statusCode, 400)
})

test('handler fails honestly when server key is missing', async () => {
  const res = mockRes()
  await handler({ method: 'GET', query: { address: BONK } }, res)
  assert.equal(res.statusCode, 500)
  assert.match(res.body.error, /not configured/)
})

test('handler returns normalized data and tolerates missing /info', async () => {
  process.env.COINGECKO_API_KEY = 'test-key-not-real'
  const seen = []
  globalThis.fetch = async (url, options) => {
    seen.push({ url: String(url), key: options.headers['x-cg-pro-api-key'] })
    if (String(url).includes('/info')) {
      return { status: 404, json: async () => ({}) }
    }
    if (String(url).includes('/top_holders')) {
      return {
        status: 200,
        json: async () => ({
          data: { attributes: { holders: [{ percentage: '10' }, { percentage: '5' }] } },
        }),
      }
    }
    return {
      status: 200,
      json: async () => ({
        data: { attributes: { name: 'Bonk', symbol: 'BONK', price_usd: '1', total_reserve_in_usd: '10' } },
        included: [],
      }),
    }
  }
  const res = mockRes()
  await handler({ method: 'GET', query: { address: BONK } }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.symbol, 'BONK')
  assert.equal(res.body.mintAuthority, 'unknown') // missing info never reads as safe
  assert.equal(res.body.top10Pct, 15) // summed from top_holders fallback
  assert.equal(res.body.warnings.length, 1)
  assert.ok(seen.every((call) => call.key === 'test-key-not-real'))
  assert.match(res.headers['Cache-Control'], /s-maxage=30/)
})

test('handler maps CoinGecko 404 to a clean not-found', async () => {
  process.env.COINGECKO_API_KEY = 'test-key-not-real'
  globalThis.fetch = async () => ({ status: 404, json: async () => ({}) })
  const res = mockRes()
  await handler({ method: 'GET', query: { address: BONK } }, res)
  assert.equal(res.statusCode, 404)
})
