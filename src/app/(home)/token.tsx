import { useLocalSearchParams } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'

import { extractMint } from '@/features/taptoken/lib/mint'
import { TokenScreen } from '@/features/taptoken/ui/token-screen'
import { colors } from '@/features/taptoken/ui/theme'

export default function Token() {
  const params = useLocalSearchParams<{ address?: string }>()
  const address = extractMint(params.address)
  if (!address) {
    return (
      <View style={styles.centered}>
        <Text style={styles.text}>No valid Solana token address was provided.</Text>
      </View>
    )
  }
  return <TokenScreen address={address} />
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  text: { color: colors.text, fontSize: 16, textAlign: 'center' },
})
