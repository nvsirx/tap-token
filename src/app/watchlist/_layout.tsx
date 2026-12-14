import { Stack } from 'expo-router/stack'

import { colors } from '@/features/taptoken/ui/theme'

export default function WatchlistLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.teal,
        headerTitleStyle: { color: colors.text },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Watchlist' }} />
    </Stack>
  )
}
