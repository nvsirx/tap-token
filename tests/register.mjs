// Lets plain Node run the app's TypeScript lib files: extensionless
// relative imports (Metro style) resolve to .ts files.
import { register } from 'node:module'

register('./ts-resolve.mjs', import.meta.url)
