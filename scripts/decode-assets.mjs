#!/usr/bin/env node
// The repo was pushed through a text-only route, so the app icon and splash
// PNGs are stored as base64 text in assets/*.png.b64. Run this once after
// cloning (CI runs it automatically) to materialise the PNGs Expo expects:
//   node scripts/decode-assets.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const assets = [
  ['assets/taptoken-icon.png.b64', 'assets/images/taptoken-icon.png'],
  ['assets/taptoken-splash.png.b64', 'assets/images/taptoken-splash.png'],
]

for (const [source, target] of assets) {
  const base64 = readFileSync(join(root, source), 'utf8').replace(/\s+/g, '')
  const png = Buffer.from(base64, 'base64')
  if (png.length < 8 || png.readUInt32BE(0) !== 0x89504e47) {
    throw new Error(`${source} did not decode to a PNG`)
  }
  mkdirSync(dirname(join(root, target)), { recursive: true })
  writeFileSync(join(root, target), png)
  console.log(`wrote ${target} (${png.length} bytes)`)
}
