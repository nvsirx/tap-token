import Ionicons from '@expo/vector-icons/Ionicons'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

import { shortAddress } from '../lib/format'
import type { RiskLevel } from '../lib/risk'
import type { SavedToken } from '../lib/types'
import { colors } from './theme'

export function Attribution() {
  return (
    <Text style={styles.attribution}>
      Data by Coingecko API · Price data provided by CoinGecko · On-chain data powered by CoinGecko
    </Text>
  )
}

const RISK_COLORS: Record<RiskLevel, string> = {
  Low: colors.success,
  Medium: colors.warning,
  High: colors.danger,
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  const color = RISK_COLORS[level]
  return (
    <Animated.View
      entering={FadeInDown.duration(350)}
      style={[styles.riskBadge, { backgroundColor: color, shadowColor: color }]}
    >
      <Ionicons color="#0A0B0F" name={level === 'Low' ? 'shield-checkmark' : 'warning'} size={22} />
      <Text style={styles.riskBadgeText}>{level} risk</Text>
    </Animated.View>
  )
}

export function TokenRow({
  token,
  onPress,
  onRemove,
}: {
  token: SavedToken
  onPress: () => void
  onRemove?: () => void
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      {token.imageUrl ? (
        <Image source={{ uri: token.imageUrl }} style={styles.rowImage} />
      ) : (
        <View style={[styles.rowImage, styles.rowImageFallback]}>
          <Ionicons color={colors.teal} name="ellipse-outline" size={22} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{token.symbol ?? token.name ?? 'Token'}</Text>
        <Text style={styles.rowSubtitle}>
          {token.name && token.symbol ? `${token.name} · ` : ''}
          {shortAddress(token.address)}
        </Text>
      </View>
      {onRemove ? (
        <Pressable
          accessibilityLabel={`Remove ${token.symbol ?? 'token'} from watchlist`}
          accessibilityRole="button"
          hitSlop={12}
          onPress={onRemove}
        >
          <Ionicons color={colors.muted} name="trash-outline" size={20} />
        </Pressable>
      ) : (
        <Ionicons color={colors.muted} name="chevron-forward" size={18} />
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  attribution: { color: colors.muted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  riskBadge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    elevation: 6,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowOpacity: 0.55,
    shadowRadius: 14,
  },
  riskBadgeText: { color: '#0A0B0F', fontSize: 18, fontWeight: '800' },
  row: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 14,
    minHeight: 72,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowImage: { borderRadius: 24, height: 48, width: 48 },
  rowImageFallback: { alignItems: 'center', backgroundColor: '#1F1F2A', justifyContent: 'center' },
  rowSubtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
})
