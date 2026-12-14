import NfcManager, { Ndef, NfcTech } from 'react-native-nfc-manager'

import { extractMintFromNdef, type NdefRecordLike } from '../lib/ndef'
import { SAMPLE_TOKENS } from '../lib/types'

export type NfcAvailability = 'available' | 'disabled' | 'unsupported' | 'unknown'

let started = false

async function ensureStarted(): Promise<boolean> {
  try {
    if (!started) {
      await NfcManager.start()
      started = true
    }
    return true
  } catch {
    return false
  }
}

/** Honest device capability check — never throws, never fakes support. */
export async function checkNfcAvailability(): Promise<NfcAvailability> {
  try {
    const supported = await NfcManager.isSupported()
    if (!supported) return 'unsupported'
    if (!(await ensureStarted())) return 'unsupported'
    const enabled = await NfcManager.isEnabled()
    return enabled ? 'available' : 'disabled'
  } catch {
    return 'unsupported'
  }
}

export class NfcError extends Error {}

/**
 * Wait for a physical NFC tag, read its NDEF message, and extract a Solana
 * mint. Always releases the technology request, success or failure.
 */
export async function readMintFromTag(): Promise<string> {
  const availability = await checkNfcAvailability()
  if (availability === 'unsupported') {
    throw new NfcError('NFC is not available on this device. Paste a token address or try the demo tag instead.')
  }
  if (availability === 'disabled') {
    throw new NfcError('NFC is turned off. Enable it in Android Settings, then tap again.')
  }
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef)
    const tag = await NfcManager.getTag()
    const mint = extractMintFromNdef((tag?.ndefMessage ?? []) as NdefRecordLike[])
    if (!mint) {
      throw new NfcError('That tag does not contain a Solana token address.')
    }
    return mint
  } catch (error) {
    if (error instanceof NfcError) throw error
    throw new NfcError('Could not read that tag. Hold it against the back of the phone and try again.')
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => undefined)
  }
}

/** Write a mint as an NDEF URI record (taptoken://token/<mint>) to a blank tag,
 * so tapping the tag can also deep-link straight into TapToken. */
export async function writeMintToTag(mint: string): Promise<void> {
  const availability = await checkNfcAvailability()
  if (availability !== 'available') {
    throw new NfcError(
      availability === 'disabled'
        ? 'NFC is turned off. Enable it in Android Settings first.'
        : 'NFC is not available on this device, so tags cannot be written here.',
    )
  }
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef)
    const bytes = Ndef.encodeMessage([Ndef.uriRecord(`taptoken://token/${mint}`)])
    await NfcManager.writeNdefMessage(bytes)
  } catch (error) {
    if (error instanceof NfcError) throw error
    throw new NfcError('Could not write to that tag. Use a blank, writable NDEF tag and hold it steady.')
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => undefined)
  }
}

/**
 * Demo tag for devices without NFC (emulators, phones with no NFC hardware):
 * builds the same NDEF URI record a real TapToken tag carries and runs it
 * through the exact same parsing pipeline as a physical tap. The UI labels
 * this as a demo/simulated tag — it is never presented as a physical tap.
 */
export function readDemoTagMint(): string {
  const mint = SAMPLE_TOKENS[0].address
  const payloadText = `taptoken://token/${mint}`
  const payload = [0, ...[...payloadText].map((c) => c.charCodeAt(0))]
  const record: NdefRecordLike = { tnf: 1, type: [0x55], payload }
  const extracted = extractMintFromNdef([record])
  if (!extracted) throw new NfcError('Demo tag could not be read.')
  return extracted
}
