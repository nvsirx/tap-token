# TapToken — submission pack (draft, paste-ready)

Long Tail Hackathon, Seeker Mobile Apps track. Deadline 15 Dec 2026 23:59 UTC.
Listing: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data

## Form fields → artifacts

| Field                                                    | Value / artifact                             | Status                              |
| -------------------------------------------------------- | -------------------------------------------- | ----------------------------------- |
| Project name                                             | TapToken                                     | ready                               |
| Submission link (repo)                                   | https://github.com/nvsirx/tap-token          | repo created; push pending approval |
| GitHub profile                                           | https://github.com/nvsirx                    | ready                               |
| APK link                                                 | GitHub Release APK, also linked from README  | pending CI release build            |
| Demo video link (≤3 min, app running + connect-and-sign) | —                                            | pending recording                   |
| Tweet link (optional)                                    | X post tagging @coingecko_api and @superteam | pending                             |
| How is CoinGecko API used                                | answer below                                 | ready                               |
| How is Solana Mobile used                                | answer below                                 | ready                               |
| Team (optional)                                          | Solo — nvsirx                                | ready                               |
| Feedback (optional)                                      | —                                            | optional                            |
| Anything else (optional)                                 | honest-limits note below                     | ready                               |
| Confirmation checkbox                                    | tick at submit time                          | at submission                       |

## How is CoinGecko API used?

TapToken's entire token card is live CoinGecko data. When you tap an NFC tag (or paste a mint), the app calls a
small serverless proxy we control — the CoinGecko API key lives only in that proxy's server environment, never in
the APK. The proxy calls CoinGecko Pro onchain endpoints for Solana:
`GET /onchain/networks/solana/tokens/{address}?include=top_pools` for name, symbol, image, price, market cap,
total pool reserve, 24h volume and the top pool's 24h price change;
`GET /onchain/networks/solana/tokens/{address}/info` for mint authority, freeze authority, holder count,
top-10 holder concentration and gt_score; and `top_holders` only as a fallback when holder distribution is
missing. The app turns that into a plain-language Low/Medium/High risk verdict (computed by TapToken from the
CoinGecko data, and labelled in the UI as TapToken's own computation, not a CoinGecko field). Attribution
"Data by Coingecko API · Price data provided by CoinGecko" is shown on the Home and token screens.

## How is Solana Mobile used?

TapToken is a native Android app started from the official Solana Mobile template
(`npx solana-mobile@latest create --template expo-kit-wallet`, Expo/React Native). Wallet connection uses Mobile
Wallet Adapter via @wallet-ui/react-native-kit — judges can connect and sign a message with a real MWA wallet
(e.g. Solflare) or the Fake Wallet on an emulator, on devnet or mainnet; cluster selection, balance, activity
and the template's sign-in/sign-transaction actions are kept. The template's Seeker Genesis Token / .skr domain
check surfaces a "Seeker verified" badge on the Wallet screen. On top of that, TapToken uses the phone's NFC
hardware (NDEF read/write) so a physical tag carrying a Solana mint opens a live token risk card, with
taptoken://token/<mint> deep links.

## Anything else (honest limits)

Physical NFC needs an NFC-capable phone and a tag. For devices without NFC (including emulators), the app shows
an honest "NFC is not available on this device" state and offers paste-a-mint, sample tokens (BONK/USDC), and a
clearly labelled demo tag that runs a sample mint through the same NDEF parsing pipeline — never presented as a
physical tap. The demo video uses that labelled path plus Solflare connect + sign. Unknown CoinGecko values are
shown as Unknown, never as safe, and missing data floors the risk verdict at Medium.

## Pre-submit checklist

- [ ] Proxy deployed, key in host dashboard, `/api/health` shows key configured
- [ ] `EXPO_PUBLIC_PROXY_URL` set as GitHub Actions variable; release tag pushed; APK on GitHub Release
- [ ] APK installed and tested: demo tag, paste, sample, risk card, Solflare connect + sign, watchlist
- [ ] README APK link + 2–4 screenshots filled in
- [ ] Demo video ≤3 min uploaded (app running + connect-and-sign visible)
- [ ] X post tagging @coingecko_api and @superteam
- [ ] Final submission shown to lvffy and explicitly approved before submitting
