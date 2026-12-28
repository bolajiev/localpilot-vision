#!/usr/bin/env node
// Publish one JS/UI bundle to every compatible OTA runtime listed in app.json
// (`expo.extra.aura.otaRuntimes`). A single EAS Update targets one
// runtimeVersion, so older binaries kept compatible through the safe-area
// adapter still receive updates alongside the current version.
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Optional server-side credential file for repeat publishes (never committed):
// ~/.config/aura/expo.env with EXPO_TOKEN=... (mode 0600). An explicit
// EXPO_TOKEN in the process environment always wins.
function loadLocalExpoEnv() {
  if (process.env.EXPO_TOKEN) return
  const envFile = process.env.AURA_EXPO_ENV || resolve(homedir(), '.config', 'aura', 'expo.env')
  if (!existsSync(envFile)) return
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!match) continue
    const key = match[1]
    let value = match[2]
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (key && !process.env[key]) process.env[key] = value
  }
}

loadLocalExpoEnv()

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
  console.log(`Usage: node scripts/publish-ota.mjs [--branch preview] [--environment preview] [--platform android|ios|all] [--message text]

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
const environment =
  typeof args.environment === 'string'
    ? args.environment
    : branch === 'production'
      ? 'production'
      : 'preview'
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
      '--environment',
      environment,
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
