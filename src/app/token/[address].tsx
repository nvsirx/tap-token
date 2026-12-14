import { Redirect, useLocalSearchParams } from 'expo-router'

import { extractMint } from '@/features/taptoken/lib/mint'

// Deep link target for NFC tags / links: taptoken://token/<mint>
export default function TokenDeepLink() {
  const params = useLocalSearchParams<{ address?: string }>()
  const address = extractMint(params.address)
  if (!address) return <Redirect href={'/(home)' as never} />
  return <Redirect href={{ pathname: '/(home)/token', params: { address } } as never} />
}
