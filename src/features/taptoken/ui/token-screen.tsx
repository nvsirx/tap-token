import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'

import { fetchToken } from '../data/api'
import { highRiskHaptic, tapSuccessHaptic } from '../data/haptics'
import { checkNfcAvailability, writeMintToTag } from '../data/nfc'
import { addRecent, addToWatchlist, isWatchlisted, removeFromWatchlist } from '../data/storage'
import { formatPct, formatPrice, formatUsd, shortAddress } from '../lib/format'
import { computeRisk, type AuthorityStatus } from '../lib/risk'
import type { TokenData } from '../lib/types'
import { Attribution, RiskBadge } from './components'
import { colors } from './theme'

function authorityLabel(status: AuthorityStatus): string {
  if (status === 'yes') return 'Yes — active'
  if (status === 'no') return 'No — revoked'
  return 'Unknown'
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, tone ? { color: tone } : null]}>{value}</Text>
    </View>
  )
}

export function TokenScreen({ address }: { address: string }) {
  const wallet = useMobileWallet()
  const router = useRouter()
  const [token, setToken] = useState<TokenData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [watchlisted, setWatchlisted] = useState(() => isWatchlisted(address))
  const [justAdded, setJustAdded] = useState(false)
  const [nfcAvailable, setNfcAvailable] = useState(false)
  const [writeNotice, setWriteNotice] = useState<string | null>(null)
  const highRiskFired = useRef(false)

  const applyData = useCallback((data: TokenData) => {
    setToken(data)
    addRecent({ address: data.address, name: data.name, symbol: data.symbol, imageUrl: data.imageUrl })
    const verdict = computeRisk({
      mintAuthority: data.mintAuthority,
      freezeAuthority: data.freezeAuthority,
      top10Pct: data.top10Pct,
      totalReserveUsd: data.totalReserveUsd,
      gtScore: data.gtScore,
    })
    if (verdict.level === 'High' && !highRiskFired.current) {
      highRiskFired.current = true
      highRiskHaptic()
    }
  }, [])

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    fetchToken(address)
      .then(applyData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not load token data.'))
      .finally(() => setLoading(false))
  }, [address, applyData])

  useEffect(() => {
    let cancelled = false
    fetchToken(address)
      .then((data) => {
        if (!cancelled) applyData(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load token data.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    checkNfcAvailability()
      .then((availability) => {
        if (!cancelled) setNfcAvailable(availability === 'available')
      })
      .catch(() => {
        if (!cancelled) setNfcAvailable(false)
      })
    return () => {
      cancelled = true
    }
  }, [address, applyData])

  if (loading && !token) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator color={colors.teal} size="large" />
        <Text style={styles.muted}>Loading live CoinGecko data…</Text>
        <Attribution />
      </View>
    )
  }

  if (error && !token) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Ionicons color={colors.danger} name="alert-circle-outline" size={44} />
        <Text style={styles.errorTitle}>Could not load this token</Text>
        <Text style={styles.muted}>{error}</Text>
        <Text style={styles.muted}>{shortAddress(address)}</Text>
        <Pressable accessibilityRole="button" onPress={load} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Try again</Text>
        </Pressable>
        <Attribution />
      </View>
    )
  }

  if (!token) return null

  const verdict = computeRisk({
    mintAuthority: token.mintAuthority,
    freezeAuthority: token.freezeAuthority,
    top10Pct: token.top10Pct,
    totalReserveUsd: token.totalReserveUsd,
    gtScore: token.gtScore,
  })
  const change = token.priceChange24hPct

  function toggleWatchlist() {
    if (!token) return
    if (watchlisted) {
      removeFromWatchlist(token.address)
      setWatchlisted(false)
      setJustAdded(false)
    } else {
      addToWatchlist({ address: token.address, name: token.name, symbol: token.symbol, imageUrl: token.imageUrl })
      setWatchlisted(true)
      setJustAdded(true)
      tapSuccessHaptic()
    }
  }

  async function handleWrite() {
    if (!token) return
    setWriteNotice('Hold a blank NFC tag to the back of the phone…')
    try {
      await writeMintToTag(token.address)
      tapSuccessHaptic()
      setWriteNotice(`Tag written with ${token.symbol ?? 'this token'}.`)
    } catch (err) {
      setWriteNotice(err instanceof Error ? err.message : 'Could not write to that tag.')
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
        {token.imageUrl ? (
          <Image source={{ uri: token.imageUrl }} style={styles.logo} />
        ) : (
          <View style={[styles.logo, styles.logoFallback]}>
            <Ionicons color={colors.teal} name="ellipse-outline" size={34} />
          </View>
        )}
        <View style={styles.headerText}>
          <Text style={styles.name}>
            {token.name ?? 'Unknown token'}
            {token.symbol ? ` (${token.symbol})` : ''}
          </Text>
          <Text style={styles.muted}>{shortAddress(token.address)}</Text>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(60).duration(350)} style={styles.card}>
        <Text style={styles.price}>{formatPrice(token.priceUsd)}</Text>
        <Text
          style={[
            styles.change,
            { color: change === null ? colors.muted : change >= 0 ? colors.success : colors.danger },
          ]}
        >
          {change === null ? '24h change unknown' : `${formatPct(change, true)} in 24h (top pool)`}
        </Text>
        <Attribution />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(350)} style={styles.card}>
        <RiskBadge level={verdict.level} />
        <Text style={styles.sentence}>{verdict.sentence}</Text>
        <Text style={styles.riskNote}>
          TapToken risk verdict — computed by TapToken from the CoinGecko data below. It is not a CoinGecko field and
          not financial advice.
        </Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(180).duration(350)} style={styles.grid}>
        <Stat label="Pool reserve (liquidity)" value={formatUsd(token.totalReserveUsd)} />
        <Stat label="Market cap" value={formatUsd(token.marketCapUsd)} />
        <Stat
          label="Mint authority"
          tone={
            token.mintAuthority === 'yes'
              ? colors.danger
              : token.mintAuthority === 'no'
                ? colors.success
                : colors.warning
          }
          value={authorityLabel(token.mintAuthority)}
        />
        <Stat
          label="Freeze authority"
          tone={
            token.freezeAuthority === 'yes'
              ? colors.danger
              : token.freezeAuthority === 'no'
                ? colors.success
                : colors.warning
          }
          value={authorityLabel(token.freezeAuthority)}
        />
        <Stat label="Top 10 holders" value={token.top10Pct === null ? 'Unknown' : formatPct(token.top10Pct)} />
        <Stat label="Holders" value={token.holdersCount === null ? 'Unknown' : token.holdersCount.toLocaleString()} />
        <Stat
          label="CoinGecko gt_score"
          value={token.gtScore === null ? 'Unknown' : `${Math.round(token.gtScore)}/100`}
        />
        <Stat label="24h volume" value={formatUsd(token.volume24hUsd)} />
      </Animated.View>

      {token.topPool?.name ? (
        <Text style={styles.muted}>
          Top pool: {token.topPool.name}
          {token.topPool.reserveUsd !== null ? ` · reserve ${formatUsd(token.topPool.reserveUsd)}` : ''}
        </Text>
      ) : null}
      {token.warnings.map((warning) => (
        <Text key={warning} style={styles.warning}>
          {warning} Unknown values are shown as unknown — never as safe.
        </Text>
      ))}

      <Animated.View entering={FadeInDown.delay(240).duration(350)} style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={toggleWatchlist} style={styles.primaryButton}>
          <Ionicons color={colors.onTeal} name={watchlisted ? 'checkmark-circle' : 'star-outline'} size={22} />
          <Text style={styles.primaryButtonText}>
            {watchlisted ? (justAdded ? 'Added to Watchlist ✓' : 'On Watchlist — tap to remove') : 'Add to Watchlist'}
          </Text>
        </Pressable>

        {wallet.account ? (
          <View style={styles.walletCard}>
            <Ionicons color={colors.teal} name="wallet-outline" size={22} />
            <Text style={styles.walletText}>Wallet connected: {ellipsify(wallet.account.address)}</Text>
          </View>
        ) : (
          <WalletUiConnectButton connect={wallet.connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/tools/wallet-actions' as never)}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Wallet actions (sign a message)</Text>
        </Pressable>

        {nfcAvailable ? (
          <Pressable accessibilityRole="button" onPress={() => void handleWrite()} style={styles.secondaryButton}>
            <Ionicons color={colors.violet} name="radio-outline" size={20} />
            <Text style={styles.secondaryButtonText}>Write this token to an NFC tag</Text>
          </Pressable>
        ) : null}
        {writeNotice ? <Text style={styles.muted}>{writeNotice}</Text> : null}
      </Animated.View>

      <Attribution />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  actions: { gap: 14 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 24,
    borderWidth: 1,
    gap: 12,
    padding: 20,
  },
  centered: { alignItems: 'center', gap: 16, justifyContent: 'center', padding: 24 },
  change: { fontSize: 16, fontWeight: '700' },
  content: { gap: 18, padding: 20, paddingBottom: 36 },
  errorTitle: { color: colors.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  headerText: { flex: 1, gap: 2 },
  logo: { borderRadius: 32, height: 64, width: 64 },
  logoFallback: { alignItems: 'center', backgroundColor: colors.card, justifyContent: 'center' },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  name: { color: colors.text, fontSize: 26, fontWeight: '900' },
  price: { color: colors.text, fontSize: 40, fontWeight: '900' },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.teal,
    borderRadius: 18,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 60,
    paddingHorizontal: 20,
  },
  primaryButtonText: { color: colors.onTeal, fontSize: 17, fontWeight: '800' },
  riskNote: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  screen: { backgroundColor: colors.background, flex: 1 },
  secondaryButton: {
    alignItems: 'center',
    borderColor: colors.cardBorder,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 56,
    paddingHorizontal: 16,
  },
  secondaryButtonText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sentence: { color: colors.text, fontSize: 17, lineHeight: 24 },
  stat: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 20,
    borderWidth: 1,
    flexBasis: '47%',
    flexGrow: 1,
    gap: 6,
    padding: 16,
  },
  statLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  statValue: { color: colors.text, fontSize: 18, fontWeight: '800' },
  walletCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.teal,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 16,
  },
  walletText: { color: colors.text, flex: 1, fontSize: 15, fontWeight: '700' },
  warning: { color: colors.warning, fontSize: 14, lineHeight: 20 },
})
