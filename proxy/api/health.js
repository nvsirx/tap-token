// GET /api/health — proves the proxy is up and whether the server-side
// CoinGecko key is configured. Never returns the key itself.
export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).json({
    ok: true,
    service: 'taptoken-proxy',
    coingeckoKeyConfigured: Boolean(process.env.COINGECKO_API_KEY),
  })
}
