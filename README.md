# TapToken

**Tap a tag. Know the token.**

TapToken is a native Android app for Solana Seeker (and any Android phone) that turns a physical NFC tag into a
live crypto safety check. Tap an NFC tag that carries a Solana token mint address — or paste the address, open a
sample token, or use the clearly labelled demo tag on devices without NFC — and TapToken shows a clean,
plain-language risk card built from live CoinGecko data: price, pool reserve, mint/freeze authority status,
holder concentration, and a simple Low / Medium / High verdict with the reasons in one sentence. Connect your
Solana wallet (Mobile Wallet Adapter) and add tokens to a watchlist.

> Data by Coingecko API · Price data provided by CoinGecko · On-chain data powered by CoinGecko

Built during the Long Tail Hackathon (Seeker Mobile Apps track), 14–15 December 2026.

## Download the APK

**[Download TapToken v1.0.1 APK](https://github.com/nvsirx/tap-token/releases/download/v1.0.1/taptoken.apk)**
(138 MB, Android. All releases: https://github.com/nvsirx/tap-token/releases)

The release APK is built by GitHub Actions (`.github/workflows/build-apk.yml`): Expo prebuild +
`gradlew assembleRelease`, so the JavaScript is bundled and the APK installs standalone. It is signed with the
template's debug signing config (fine for hackathon judging/sideloading, not a Play Store release key).

## How it works

1. **Tap** — the Home screen reads an NDEF record from a physical NFC tag
   (`react-native-nfc-manager`). It accepts a raw mint, `solana:<mint>`, `taptoken://token/<mint>`, or any
   URL/text containing a mint. Tags written by TapToken itself carry a `taptoken://token/<mint>` URI record, so
   tapping one can also deep-link straight into the token screen.
2. **No NFC? No dead end** — devices without NFC hardware (and emulators) get an honest
   "NFC is not available on this device" state, plus first-class alternatives: paste a mint, sample tokens
   (BONK, USDC), and a **"Try a demo tag"** action that feeds a sample mint through the exact same NDEF parsing
   pipeline as a physical tap, labelled in the UI as a simulated tag. It is never presented as a physical tap.
3. **Check** — the token screen shows logo, name, symbol, live price, 24h change (top pool), pool reserve
   (liquidity), market cap, mint authority, freeze authority, top-10 holder concentration, holder count, and
   CoinGecko `gt_score`.
4. **Verdict** — a big Low / Medium / High badge with one plain sentence naming the actual reasons.
5. **Act** — connect a wallet via Mobile Wallet Adapter (works with Solflare and other MWA wallets; sign a
   message from Wallet → Wallet actions), add the token to the local watchlist (MMKV), or write the token onto
   a blank NFC tag for the next person.

## How CoinGecko API is used

CoinGecko is the core data source — every number on the token card comes from it, attributed in-app on the Home
and token screens ("Data by Coingecko API · Price data provided by CoinGecko").

- The app **never** holds a CoinGecko API key. All calls go through the small serverless proxy in
  [`proxy/`](proxy/), which holds the key in a server-side environment variable (`COINGECKO_API_KEY`, set in the
  host dashboard) and calls CoinGecko Pro onchain endpoints with the `x-cg-pro-api-key` header:
  - `GET /onchain/networks/solana/tokens/{address}?include=top_pools` — name, symbol, image, `price_usd`,
    `market_cap_usd`, `total_reserve_in_usd` (labelled honestly as pool reserve), `volume_usd.h24`, and the top
    pool's `reserve_in_usd` + `price_change_percentage.h24`.
  - `GET /onchain/networks/solana/tokens/{address}/info` — `mint_authority`, `freeze_authority` (string|null;
    `"no"` = revoked, an address = still active, null = unknown), `holders.count`,
    `holders.distribution_percentage.top_10`, `gt_score`, `gt_verified`.
  - `GET /onchain/networks/solana/tokens/{address}/top_holders` — only as a fallback when `/info` has no holder
    distribution (Analyst+ endpoint, Beta).
- The proxy validates the mint, tolerates partial failures (missing info → honest `null`/Unknown values, never
  fake data), returns one clean normalized JSON, and caches for ~30s. The app reads the proxy base URL from
  `EXPO_PUBLIC_PROXY_URL`; if it is unset the app shows a clear setup state instead of inventing data.

### Risk verdict methodology (TapToken's own computation)

The Low / Medium / High verdict is **computed by TapToken in the app** (`src/features/taptoken/lib/risk.ts`)
from the CoinGecko data above — it is not a CoinGecko field, and the UI says so. Points: mint authority active
+3 (unknown +1), freeze authority active +3 (unknown +1), top-10 holders ≥80% +3 / ≥50% +2 / ≥30% +1 (unknown
+1), pool reserve <$1k +3 / <$10k +2 / <$100k +1 (unknown +1), `gt_score` <30 +2 / <60 +1. Score ≥5 = High,
≥2 = Medium, otherwise Low — except missing data can never read as safe: any unknown core input floors the
verdict at Medium. It is a quick plain-language signal, not financial advice and not a guarantee of safety.

## How Solana Mobile is used

- Started from the **official Solana Mobile template**:
  `npx solana-mobile@latest create tap-token --template expo-kit-wallet` (Expo 58, React Native 0.88,
  `@wallet-ui/react-native-kit`, Uniwind, MMKV, expo-router). Native Android only — no web app, PWA or webshell.
- **Mobile Wallet Adapter** via `@wallet-ui/react-native-kit`: connect/disconnect, account + balance, activity,
  cluster selection (devnet/mainnet), sign message, sign-in, and memo transaction actions from the template are
  all kept and reachable (Wallet tab → Wallet actions / Settings & cluster). Judges can test connect + sign
  with a real MWA wallet (e.g. Solflare) or the Fake Wallet on an emulator — a Seeker handset is not required.
- **Seeker touches**: the template's `.skr` domain + Seeker Genesis Token check surfaces a "Seeker verified"
  badge on the Wallet screen when the connected wallet holds one.
- **NFC** (a phone-native hardware feature browsers can't do well): NDEF read/write via
  `react-native-nfc-manager` with its Expo config plugin (adds the Android NFC permission), honest
  unsupported/disabled states, and `taptoken://token/<mint>` deep links.

## Run it yourself

Prerequisites: Node 22, and for a device build the Android toolchain (or use the GitHub Actions workflow).

```bash
npm install
node scripts/decode-assets.mjs   # icon/splash PNGs are stored as base64 text (see below)
cp .env.example .env             # set EXPO_PUBLIC_PROXY_URL to your deployed proxy
npm run android                  # development build on a device/emulator
```

Deploy the proxy (any serverless host; Vercel config included):

```bash
cd proxy
# set COINGECKO_API_KEY in the host dashboard — never in code, never in the app
vercel deploy
```

The production proxy is deployed at `https://tap-token-proxy.vercel.app` (health: `/api/health`).
Set `EXPO_PUBLIC_PROXY_URL=https://tap-token-proxy.vercel.app` in `.env` (local) or as a GitHub Actions repository
variable (for the release APK), and rebuild. `GET /api/health` on the proxy confirms it is up and whether the
server-side key is configured (it never returns the key).

Checks:

```bash
npx tsc --noEmit   # typecheck
npm run lint:check # lint
npm test           # mint extraction, NDEF parsing, risk verdict, proxy handler (mocked fetch)
```

### Why are the icon/splash stored as base64?

This repo was pushed through a text-only route that cannot carry binary files, so
`assets/taptoken-icon.png.b64` and `assets/taptoken-splash.png.b64` hold the PNGs as base64 text.
`scripts/decode-assets.mjs` materialises `assets/images/taptoken-icon.png` (1024×1024) and
`assets/images/taptoken-splash.png`; CI runs it before `expo prebuild`. No other binary assets are referenced.

## Screenshots

| Home (honest no-NFC state + demo tag) | Live BONK risk card | Watchlist + wallet actions | Solflare connected |
| --- | --- | --- | --- |
| ![Home](docs/screenshots/Screenshot%201.jpg) | ![BONK risk card](docs/screenshots/Screenshot%202.jpg) | ![Token actions](docs/screenshots/Screenshot%203.jpg) | ![Wallet connected](docs/screenshots/Screenshot%204.jpg) |

Screenshots from the installed v1.0.0 APK on a real phone (live CoinGecko data).

## Honest limits

- Physical NFC needs an NFC-capable phone and a tag; on other devices use paste/sample/demo tag (labelled).
- Holder distribution and `gt_score` are CoinGecko Beta data; unknown values are shown as Unknown.
- The verdict is a deterministic heuristic over a few signals — always do your own research.
- No swap in this MVP: connect + sign + watchlist are the wallet actions.

## Submission checklist

- [x] Public GitHub repo (this repo) + APK on GitHub Release, linked above
- [ ] Demo video ≤ 3 minutes: app running, demo-tag/paste flow, risk card, wallet connect + sign, watchlist
- [ ] X post tagging @coingecko_api and @superteam
- [x] 2–4 screenshots/GIFs in this README
- [ ] Submission form answers (drafted in `docs/submission-pack.md`)

See `DEVLOG.md` for the build log.
