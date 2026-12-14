const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const BASE58_INDEX = new Map([...BASE58_ALPHABET].map((char, index) => [char, index]))

/** Decode base58 to bytes, or null if any character is outside the alphabet. */
export function decodeBase58(value: string): number[] | null {
  if (!value) return null
  const bytes: number[] = [0]
  for (const char of value) {
    const digit = BASE58_INDEX.get(char)
    if (digit === undefined) return null
    let carry = digit
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58
      bytes[i] = carry & 0xff
      carry >>= 8
    }
    while (carry > 0) {
      bytes.push(carry & 0xff)
      carry >>= 8
    }
  }
  let leadingZeros = 0
  while (leadingZeros < value.length && value[leadingZeros] === '1') leadingZeros++
  const decoded = bytes.reverse()
  // A single zero byte represents an all-'1' string; leading '1's add zero bytes.
  const body = decoded.length === 1 && decoded[0] === 0 ? [] : decoded
  return [...Array(leadingZeros).fill(0), ...body]
}

/** A Solana mint is base58 that decodes to exactly 32 bytes. */
export function isValidMint(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length < 32 || trimmed.length > 44) return false
  const decoded = decodeBase58(trimmed)
  return decoded !== null && decoded.length === 32
}

const CANDIDATE = /[1-9A-HJ-NP-Za-km-z]{32,44}/g

/**
 * Extract a Solana mint from whatever a tag or paste contains:
 * a raw mint, `solana:<mint>`, `taptoken://token/<mint>`, or any URL/text
 * containing a mint. Returns null when nothing valid is present.
 */
export function extractMint(input: string | null | undefined): string | null {
  if (!input) return null
  const text = input.trim()
  if (!text) return null
  if (isValidMint(text)) return text

  // Prefer an explicit query parameter when present.
  const param = text.match(/[?&](?:mint|address|token)=([1-9A-HJ-NP-Za-km-z]{32,44})/)
  if (param && isValidMint(param[1])) return param[1]

  for (const match of text.matchAll(CANDIDATE)) {
    // Skip candidates that are really a slice of a longer base58 run.
    const before = text[match.index - 1]
    const after = text[match.index + match[0].length]
    const isBase58 = (char: string | undefined) => char !== undefined && BASE58_INDEX.has(char)
    if (isBase58(before) || isBase58(after)) continue
    if (isValidMint(match[0])) return match[0]
  }
  return null
}
