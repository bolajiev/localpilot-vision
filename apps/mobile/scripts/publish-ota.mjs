#!/usr/bin/env node
// Publish one JS/UI bundle to every compatible OTA runtime listed in app.json
// (`expo.extra.aura.otaRuntimes`). A single EAS Update targets one
// runtimeVersion, so older binaries kept compatible through the safe-area
// adapter still receive updates alongside the current version.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function parseArgs(argv) {
  const options = {}
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (!arg.startsWith('--')) continue
    const eq = arg.indexOf('=')
    if (eq !== -1) {
      options[arg.slice(2, eq)] = arg.slice(eq + 1)
    } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
      options[arg.slice(2)] = argv[i + 1]
      i += 1
    } else {
      options[arg.slice(2)] = true
    }
  }
  return options
}

const args = parseArgs(process.argv.slice(2))
if (args.help) {
  console.log(`Usage: node scripts/publish-ota.mjs [--branch preview] [--platform android|ios|all] [--message text]

Publishes the current JS/UI bundle with EAS Update once per runtime listed in
app.json expo.extra.aura.otaRuntimes (or AURA_OTA_RUNTIMES=a,b). Requires
EXPO_TOKEN / eas login. Native dependency changes still require a new build.`)
  process.exit(0)
}

const appJson = JSON.parse(readFileSync(resolve(mobileRoot, 'app.json'), 'utf8'))
const config = appJson.expo ?? {}
const branch = typeof args.branch === 'string' ? args.branch : 'preview'
const platform = typeof args.platform === 'string' ? args.platform : 'android'
const message = typeof args.message === 'string' ? args.message : 'AURA OTA update'
const envRuntimes = (process.env.AURA_OTA_RUNTIMES ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)
const configured = Array.isArray(config.extra?.aura?.otaRuntimes)
  ? config.extra.aura.otaRuntimes.filter((value) => typeof value === 'string' && value.trim())
  : []
const runtimes = envRuntimes.length > 0 ? envRuntimes : configured.length > 0 ? configured : [config.version]
if (runtimes.length === 0) {
  console.error('No OTA runtimes configured.')
  process.exit(1)
}

console.log(
  `Publishing ${platform} update to branch "${branch}" for runtime(s): ${runtimes.join(', ')}`
)
for (const runtime of runtimes) {
  console.log(`\n→ runtime ${runtime}`)
  const result = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    [
      'eas-cli@latest',
      'update',
      '--branch',
      branch,
      '--platform',
      platform,
      '--message',
      `${message} (runtime ${runtime})`,
      '--non-interactive'
    ],
    {
      cwd: mobileRoot,
      env: {
        ...process.env,
        AURA_RUNTIME_VERSION: runtime,
        EXPO_NO_TELEMETRY: '1'
      },
      stdio: 'inherit'
    }
  )
  if (result.status !== 0) process.exit(result.status ?? 1)
}
console.log('\nOTA publish complete for all configured runtimes.')
