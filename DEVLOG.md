# TapToken dev log

Built during the Long Tail Hackathon (Seeker Mobile Apps track), 14–15 December 2026.

## 14 Dec 2026

- Scaffolded from the official Solana Mobile template:
  `npx solana-mobile@latest create tap-token --template expo-kit-wallet` (Expo 58 / RN 0.88,
  `@wallet-ui/react-native-kit` Mobile Wallet Adapter, Uniwind, MMKV, expo-router).
- Renamed to TapToken (`com.nvsirx.taptoken`, scheme `taptoken`, v1.0.0), Obsidian Pulse dark-only theme,
  generated icon/splash wired in (stored as base64 text + decode script — repo pushed via a text-only route).
- Added `react-native-nfc-manager` 4.3.1 (Expo config plugin → Android NFC permission) and `expo-haptics`.
  NFC NDEF read (raw mint / `solana:` / `taptoken://token/` / URL) + write mode, with honest
  unsupported/disabled states. No-NFC devices get paste, sample chips, and a clearly labelled demo tag that
  runs through the same NDEF parsing pipeline.
- CoinGecko proxy in `proxy/` (Vercel serverless): key only in server env, calls Pro onchain
  `tokens/{address}?include=top_pools` + `tokens/{address}/info`, `top_holders` as fallback only, normalized
  JSON, ~30s cache, honest errors. Endpoint shapes verified against CoinGecko's official docs; the token
  endpoint also verified live (HTTP 200 for BONK, clean 404 for an unknown token) through the existing
  CoinGecko connector without exposing the key.
- Screens: Home (tap/paste/sample/demo/recents), Token detail (price, reserve, authorities, top-10 holders,
  gt_score, TapToken-computed risk verdict labelled as such, watchlist, wallet connect, attribution),
  Watchlist (MMKV), Wallet (template MWA flow incl. sign message, cluster, Seeker Genesis badge).
- GitHub Actions workflow builds the release APK (Node 22, JDK 17, prebuild + `assembleRelease`), uploads it as
  an artifact and attaches it to a GitHub Release on tags.
- Verified locally: `npm install` clean (no `--legacy-peer-deps`), `tsc --noEmit` pass, `expo lint` pass,
  13 node tests pass (mint/NDEF/risk/proxy), `expo prebuild -p android` produces a manifest with the NFC
  permission, `taptoken` scheme, correct package/version. No Java/Android SDK in the build VM, so the APK
  itself is built by CI.

## Still to do before submission

- DONE 14 Dec: proxy deployed at https://tap-token-proxy.vercel.app (key in host env only), health + live BONK
  token response verified; `EXPO_PUBLIC_PROXY_URL` set as a GitHub Actions variable. Tag a release so CI
  publishes the APK with the proxy URL baked in.
- Install the APK on a phone: test demo-tag/paste flow, Solflare connect + sign message, watchlist.
  Physical NFC test needs an NFC phone + tag (Seeker/judges' devices).
- Record demo video (≤3 min, shows app running + connect-and-sign), add 2–4 screenshots to README,
  X post tagging @coingecko_api and @superteam, then submit (answers drafted in `docs/submission-pack.md`).
