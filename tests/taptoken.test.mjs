import assert from 'node:assert/strict'
import { test } from 'node:test'

import { extractMint, isValidMint } from '../src/features/taptoken/lib/mint.ts'
import { decodeNdefRecord, extractMintFromNdef } from '../src/features/taptoken/lib/ndef.ts'
import { computeRisk } from '../src/features/taptoken/lib/risk.ts'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

test('valid mints', () => {
  assert.equal(isValidMint(BONK), true)
  assert.equal(isValidMint(USDC), true)
  assert.equal(isValidMint('11111111111111111111111111111111'), true) // system program, 32 zero bytes
  assert.equal(isValidMint('not-a-mint'), false)
  assert.equal(isValidMint(''), false)
  assert.equal(isValidMint(BONK + '1'), false) // too long / wrong byte length
})

test('extractMint from raw, schemes and URLs', () => {
  assert.equal(extractMint(BONK), BONK)
  assert.equal(extractMint(`  ${BONK}  `), BONK)
  assert.equal(extractMint(`solana:${BONK}`), BONK)
  assert.equal(extractMint(`taptoken://token/${BONK}`), BONK)
  assert.equal(extractMint(`https://example.com/token/${USDC}?ref=x`), USDC)
  assert.equal(extractMint(`https://example.com/check?mint=${BONK}`), BONK)
  assert.equal(extractMint('hello world'), null)
  assert.equal(extractMint(null), null)
  assert.equal(extractMint(''), null)
})

function textRecord(text) {
  const payload = [2, ...[...'en'].map((c) => c.charCodeAt(0)), ...[...text].map((c) => c.charCodeAt(0))]
  return { tnf: 1, type: [0x54], payload }
}
function uriRecord(uri) {
  return { tnf: 1, type: [0x55], payload: [0, ...[...uri].map((c) => c.charCodeAt(0))] }
}

test('NDEF text and URI records', () => {
  assert.equal(decodeNdefRecord(textRecord(BONK)), BONK)
  assert.equal(decodeNdefRecord(uriRecord(`taptoken://token/${BONK}`)), `taptoken://token/${BONK}`)
  // URI prefix code 0x04 = https://
  const prefixed = { tnf: 1, type: [0x55], payload: [4, ...[...`example.com/${USDC}`].map((c) => c.charCodeAt(0))] }
  assert.equal(decodeNdefRecord(prefixed), `https://example.com/${USDC}`)
  assert.equal(extractMintFromNdef([textRecord('nothing here'), uriRecord(`solana:${USDC}`)]), USDC)
  assert.equal(extractMintFromNdef([]), null)
  assert.equal(extractMintFromNdef(null), null)
})

test('risk: healthy token is Low', () => {
  const verdict = computeRisk({
    mintAuthority: 'no',
    freezeAuthority: 'no',
    top10Pct: 12,
    totalReserveUsd: 5_000_000,
    gtScore: 90,
  })
  assert.equal(verdict.level, 'Low')
})

test('risk: active authorities + concentration + thin reserve is High', () => {
  const verdict = computeRisk({
    mintAuthority: 'yes',
    freezeAuthority: 'yes',
    top10Pct: 85,
    totalReserveUsd: 500,
    gtScore: 10,
  })
  assert.equal(verdict.level, 'High')
  assert.match(verdict.sentence, /mint authority/)
  assert.match(verdict.sentence, /top 10/)
})

test('risk: unknown data never reads as safe', () => {
  const verdict = computeRisk({
    mintAuthority: 'unknown',
    freezeAuthority: 'unknown',
    top10Pct: null,
    totalReserveUsd: null,
    gtScore: null,
  })
  assert.notEqual(verdict.level, 'Low')
})

test('risk: freeze authority alone (e.g. a stablecoin) is Medium, explained', () => {
  const verdict = computeRisk({
    mintAuthority: 'no',
    freezeAuthority: 'yes',
    top10Pct: 20,
    totalReserveUsd: 100_000_000,
    gtScore: 95,
  })
  assert.equal(verdict.level, 'Medium')
  assert.match(verdict.sentence, /freeze authority/)
})
