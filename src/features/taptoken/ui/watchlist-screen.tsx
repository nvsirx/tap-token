import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text } from 'react-native'

import { getWatchlist, removeFromWatchlist } from '../data/storage'
import type { SavedToken } from '../lib/types'
import { Attribution, TokenRow } from './components'
import { colors } from './theme'

export function WatchlistScreen() {
  const router = useRouter()
  const [list, setList] = useState<SavedToken[]>([])

  useFocusEffect(
    useCallback(() => {
      setList(getWatchlist())
    }, []),
  )

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Text style={styles.title}>Watchlist</Text>
      {list.length === 0 ? (
        <Text style={styles.empty}>
          Nothing here yet. Tap a tag, paste an address, or open a sample token, then tap “Add to Watchlist”.
        </Text>
      ) : (
        list.map((token) => (
          <TokenRow
            key={token.address}
            onPress={() => router.push({ pathname: '/(home)/token', params: { address: token.address } } as never)}
            onRemove={() => setList(removeFromWatchlist(token.address))}
            token={token}
          />
        ))
      )}
      <Attribution />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 36 },
  empty: { color: colors.muted, fontSize: 16, lineHeight: 23 },
  screen: { backgroundColor: colors.background, flex: 1 },
  title: { color: colors.text, fontSize: 34, fontWeight: '900', paddingTop: 12 },
})
