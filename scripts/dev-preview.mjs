// Local design preview: `npm run dev:preview` (or `npm run dev:preview -- sample-votes`).
// Starts `next dev` with KCFA_PREVIEW_DATA set, so the public pages render
// the poster nominees without a database. Development only; see src/lib/env.ts.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const mode = process.argv[2] === 'sample-votes' ? 'sample-votes' : '1'
const port = process.env.PORT || (mode === 'sample-votes' ? '3101' : '3100')
const nextBin = require.resolve('next/dist/bin/next')
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const child = spawn(process.execPath, [nextBin, 'dev', '--port', port], {
  cwd: projectRoot,
  stdio: 'inherit',
  env: { ...process.env, KCFA_PREVIEW_DATA: mode },
})
child.on('exit', (code) => process.exit(code ?? 0))
