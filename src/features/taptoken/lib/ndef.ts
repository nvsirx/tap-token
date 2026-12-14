import { extractMint } from './mint'

export interface NdefRecordLike {
  tnf?: number
  type?: number[] | string
  payload?: number[]
}

const URI_PREFIXES = [
  '',
  'http://www.',
  'https://www.',
  'http://',
  'https://',
  'tel:',
  'mailto:',
  'ftp://anonymous:anonymous@',
  'ftp://ftp.',
  'ftps://',
  'sftp://',
  'smb://',
  'nfs://',
  'ftp://',
  'dav://',
  'news:',
  'telnet://',
  'imap:',
  'rtsp://',
  'urn:',
  'pop:',
  'sip:',
  'sips:',
  'tftp:',
  'btspp://',
  'btl2cap://',
  'btgoep://',
  'tcpobex://',
  'irdaobex://',
  'file://',
  'urn:epc:id:',
  'urn:epc:tag:',
  'urn:epc:pat:',
  'urn:epc:raw:',
  'urn:epc:',
  'urn:nfc:',
]

function recordType(record: NdefRecordLike): string {
  if (typeof record.type === 'string') return record.type
  if (Array.isArray(record.type)) return String.fromCharCode(...record.type)
  return ''
}

function bytesToUtf8(bytes: number[]): string {
  // TextDecoder is available in Hermes/modern RN; fall back to latin1-ish.
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes))
  } catch {
    return String.fromCharCode(...bytes)
  }
}

/** Decode one NDEF record to plain text (Text and URI records), else null. */
export function decodeNdefRecord(record: NdefRecordLike): string | null {
  const payload = record.payload ?? []
  const type = recordType(record)
  if (type === 'T' && payload.length > 0) {
    // Status byte: bit 7 = UTF-16, low 6 bits = language-code length.
    const languageLength = payload[0] & 0x3f
    return bytesToUtf8(payload.slice(1 + languageLength))
  }
  if (type === 'U' && payload.length > 0) {
    const prefix = URI_PREFIXES[payload[0]] ?? ''
    return prefix + bytesToUtf8(payload.slice(1))
  }
  if (payload.length > 0) {
    const text = bytesToUtf8(payload)
    // Only surface printable payloads from unknown record types.
    if (/^[\x20-\x7e\s]+$/.test(text)) return text
  }
  return null
}

/** Find a Solana mint in any record of a tag's NDEF message. */
export function extractMintFromNdef(records: NdefRecordLike[] | null | undefined): string | null {
  if (!records) return null
  for (const record of records) {
    const mint = extractMint(decodeNdefRecord(record))
    if (mint) return mint
  }
  return null
}
