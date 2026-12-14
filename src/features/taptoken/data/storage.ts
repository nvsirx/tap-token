import { createMMKV } from 'react-native-mmkv'

import type { SavedToken } from '../lib/types'

const storage = createMMKV({ id: 'taptoken' })
const WATCHLIST_KEY = 'watchlist'
const RECENTS_KEY = 'recents'
const MAX_RECENTS = 10

function readList(key: string): SavedToken[] {
  try {
    const raw = storage.getString(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is SavedToken =>
        typeof item === 'object' && item !== null && typeof (item as SavedToken).address === 'string',
    )
  } catch {
    return []
  }
}

function writeList(key: string, list: SavedToken[]) {
  storage.set(key, JSON.stringify(list))
}

export function getWatchlist(): SavedToken[] {
  return readList(WATCHLIST_KEY)
}

export function isWatchlisted(address: string): boolean {
  return getWatchlist().some((item) => item.address === address)
}

export function addToWatchlist(token: Omit<SavedToken, 'savedAt'>): SavedToken[] {
  const list = getWatchlist().filter((item) => item.address !== token.address)
  const next = [{ ...token, savedAt: Date.now() }, ...list]
  writeList(WATCHLIST_KEY, next)
  return next
}

export function removeFromWatchlist(address: string): SavedToken[] {
  const next = getWatchlist().filter((item) => item.address !== address)
  writeList(WATCHLIST_KEY, next)
  return next
}

export function getRecents(): SavedToken[] {
  return readList(RECENTS_KEY)
}

export function addRecent(token: Omit<SavedToken, 'savedAt'>): SavedToken[] {
  const list = getRecents().filter((item) => item.address !== token.address)
  const next = [{ ...token, savedAt: Date.now() }, ...list].slice(0, MAX_RECENTS)
  writeList(RECENTS_KEY, next)
  return next
}
