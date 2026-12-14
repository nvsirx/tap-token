import Ionicons from '@expo/vector-icons/Ionicons'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { getProxyUrl } from '../data/api'
import { tapSuccessHaptic } from '../data/haptics'
import {
  checkNfcAvailability,
  readDemoTagMint,
  readMintFromTag,
  writeMintToTag,
  type NfcAvailability,
} from '../data/nfc'
import { getRecents, getWatchlist } from '../data/storage'
import { extractMint } from '../lib/mint'
import { SAMPLE_TOKENS, type SavedToken } from '../lib/types'
import { Attribution, TokenRow } from './components'
import { colors } from './theme'

function PulseRings({ active }: { active: boolean }) {
  const progress = useSharedValue(0)
  useEffect(() => {
    progress.value = active
      ? withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.ease) }), -1, false)
      : withTiming(0, { duration: 300 })
  }, [active, progress])
  const ring1 = useAnimatedStyle(() => ({
    opacity: active ? 0.55 * (1 - progress.value) : 0.18,
    transform: [{ scale: 1 + progress.value * 0.55 }],
  }))
  const ring2 = useAnimatedStyle(() => ({
    opacity: active ? 0.35 * (1 - progress.value) : 0.1,
    transform: [{ scale: 1.25 + progress.value * 0.55 }],
  }))
  return (
    <View style={styles.rings}>
      <Animated.View style={[styles.ring, ring2]} />
      <Animated.View style={[styles.ring, ring1]} />
      <View style={styles.ringCenter}>
        <Ionicons color={colors.teal} name="radio-outline" size={44} />
      </View>
    </View>
  )
}

export function HomeScreen() {
  const router = useRouter()
  const [availability, setAvailability] = useState<NfcAvailability>('unknown')
  const [scanning, setScanning] = useState(false)
  const [writing, setWriting] = useState(false)
  const [paste, setPaste] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [recents, setRecents] = useState<SavedToken[]>([])
  const [watchlistCount, setWatchlistCount] = useState(0)
  const proxyConfigured = getProxyUrl() !== null

  useFocusEffect(
    useCallback(() => {
      setRecents(getRecents())
      setWatchlistCount(getWatchlist().length)
      checkNfcAvailability()
        .then(setAvailability)
        .catch(() => setAvailability('unsupported'))
    }, []),
  )

  const openToken = useCallback(
    (address: string) => {
      router.push({ pathname: '/(home)/token', params: { address } } as never)
    },
    [router],
  )

  async function handleTap() {
    setError(null)
    setNotice(null)
    setScanning(true)
    try {
      const mint = await readMintFromTag()
      tapSuccessHaptic()
      openToken(mint)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that tag.')
    } finally {
      setScanning(false)
    }
  }

  function handleDemoTag() {
    setError(null)
    try {
      const mint = readDemoTagMint()
      tapSuccessHaptic()
      openToken(mint)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo tag could not be read.')
    }
  }

  function handlePaste() {
    const mint = extractMint(paste)
    if (!mint) {
      setError('That does not contain a valid Solana token address.')
      return
    }
    setError(null)
    openToken(mint)
  }

  async function handleWrite() {
    setError(null)
    setNotice(null)
    setWriting(true)
    try {
      await writeMintToTag(SAMPLE_TOKENS[0].address)
      tapSuccessHaptic()
      setNotice('Tag written with BONK. Tap it with TapToken to test the full flow.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not write to that tag.')
    } finally {
      setWriting(false)
    }
  }

  const nfcUnavailable = availability === 'unsupported'
  const nfcDisabled = availability === 'disabled'

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
        <Text style={styles.title}>TapToken</Text>
        <Text style={styles.subtitle}>Tap a tag. Know the token.</Text>
      </Animated.View>

      {!proxyConfigured ? (
        <View style={styles.warningCard}>
          <Ionicons color={colors.warning} name="construct-outline" size={20} />
          <Text style={styles.warningText}>
            Data proxy not configured in this build. Set EXPO_PUBLIC_PROXY_URL to the deployed proxy and rebuild —
            TapToken never embeds a CoinGecko key in the app.
          </Text>
        </View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(60).duration(350)} style={styles.tapCard}>
        <PulseRings active={scanning} />
        <Text style={styles.tapStatus}>
          {scanning
            ? 'Ready to tap… hold the tag to the back of your phone'
            : nfcUnavailable
              ? 'NFC is not available on this device'
              : nfcDisabled
                ? 'NFC is turned off on this device'
                : 'Tap an NFC token tag'}
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={scanning || nfcUnavailable}
          onPress={() => void handleTap()}
          style={[styles.primaryButton, (scanning || nfcUnavailable) && styles.buttonDisabled]}
        >
          <Ionicons color={colors.onTeal} name="radio-outline" size={22} />
          <Text style={styles.primaryButtonText}>{scanning ? 'Waiting for tag…' : 'Tap NFC Tag'}</Text>
        </Pressable>
        {nfcUnavailable || nfcDisabled ? (
          <Text style={styles.hint}>
            No problem — paste an address, pick a sample, or try the demo tag below. Physical NFC works on Seeker and
            other NFC phones.
          </Text>
        ) : null}
        <Pressable accessibilityRole="button" onPress={handleDemoTag} style={styles.secondaryButton}>
          <Ionicons color={colors.violet} name="flask-outline" size={20} />
          <Text style={styles.secondaryButtonText}>Try a demo tag (simulated, for no-NFC devices)</Text>
        </Pressable>
        {availability === 'available' ? (
          <Pressable
            accessibilityRole="button"
            disabled={writing}
            onPress={() => void handleWrite()}
            style={styles.ghostButton}
          >
            <Text style={styles.ghostButtonText}>
              {writing ? 'Hold a blank tag to the phone…' : 'Write BONK to a blank NFC tag'}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Or paste a token address</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setPaste}
          placeholder="Solana mint address…"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={paste}
        />
        <Pressable accessibilityRole="button" onPress={handlePaste} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Check token</Text>
        </Pressable>
        <View style={styles.chips}>
          {SAMPLE_TOKENS.map((sample) => (
            <Pressable
              accessibilityRole="button"
              key={sample.address}
              onPress={() => openToken(sample.address)}
              style={styles.chip}
            >
              <Text style={styles.chipText}>Sample: {sample.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/watchlist' as never)}
        style={styles.watchlistEntry}
      >
        <Ionicons color={colors.teal} name="star-outline" size={22} />
        <Text style={styles.watchlistText}>Watchlist ({watchlistCount})</Text>
        <Ionicons color={colors.muted} name="chevron-forward" size={18} />
      </Pressable>

      {recents.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent scans</Text>
          {recents.map((token) => (
            <TokenRow key={token.address} onPress={() => openToken(token.address)} token={token} />
          ))}
        </View>
      ) : null}

      <Attribution />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  buttonDisabled: { opacity: 0.45 },
  chip: {
    borderColor: colors.violet,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chipText: { color: colors.violet, fontSize: 15, fontWeight: '700' },
  content: { gap: 20, padding: 20, paddingBottom: 36 },
  error: { color: colors.danger, fontSize: 15, lineHeight: 21 },
  ghostButton: { alignItems: 'center', minHeight: 48, justifyContent: 'center' },
  ghostButtonText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  header: { gap: 4, paddingTop: 12 },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 16,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 56,
    paddingHorizontal: 16,
  },
  notice: { color: colors.success, fontSize: 15, lineHeight: 21 },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.teal,
    borderRadius: 18,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 60,
    paddingHorizontal: 20,
    shadowColor: colors.teal,
    shadowOpacity: 0.45,
    shadowRadius: 16,
  },
  primaryButtonText: { color: colors.onTeal, fontSize: 18, fontWeight: '800' },
  ring: {
    borderColor: colors.teal,
    borderRadius: 90,
    borderWidth: 2,
    height: 150,
    position: 'absolute',
    width: 150,
  },
  ringCenter: {
    alignItems: 'center',
    backgroundColor: '#10201E',
    borderColor: colors.teal,
    borderRadius: 60,
    borderWidth: 1,
    height: 110,
    justifyContent: 'center',
    width: 110,
  },
  rings: { alignItems: 'center', height: 170, justifyContent: 'center' },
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
  secondaryButtonText: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  section: { gap: 12 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 17 },
  tapCard: {
    alignItems: 'stretch',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 24,
    borderWidth: 1,
    gap: 16,
    padding: 20,
  },
  tapStatus: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  title: { color: colors.text, fontSize: 40, fontWeight: '900', letterSpacing: -0.5 },
  warningCard: {
    alignItems: 'flex-start',
    backgroundColor: '#241E10',
    borderColor: colors.warning,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 16,
  },
  warningText: { color: colors.text, flex: 1, fontSize: 14, lineHeight: 20 },
  watchlistEntry: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
  },
  watchlistText: { color: colors.text, flex: 1, fontSize: 17, fontWeight: '700' },
})
