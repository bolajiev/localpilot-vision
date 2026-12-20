import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const appConfig = require('../apps/mobile/app.config.js') as (context: { config: Record<string, any> }) => Record<string, any>
const appJson = JSON.parse(readFileSync(resolve(process.cwd(), 'apps/mobile/app.json'), 'utf8')) as {
  expo: Record<string, any>
}

describe('mobile OTA update publishing', () => {
  const savedRuntime = process.env.AURA_RUNTIME_VERSION

  afterEach(() => {
    if (savedRuntime === undefined) delete process.env.AURA_RUNTIME_VERSION
    else process.env.AURA_RUNTIME_VERSION = savedRuntime
  })

  it('enables ON_LOAD EAS Update for the linked project with appVersion policy by default', () => {
    delete process.env.AURA_RUNTIME_VERSION
    const config = appConfig({ config: appJson.expo })
    expect(config.updates).toMatchObject({
      url: 'https://u.expo.dev/0a872acd-9d05-4718-96ed-36bc68568912',
      enabled: true,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0
    })
    expect(config.runtimeVersion).toEqual({ policy: 'appVersion' })
    expect(config.extra.aura.otaRuntimes).toEqual(['0.1.0', '0.2.0', '0.3.0', '0.4.0'])
  })

  it('can publish a compatible JS bundle to an older runtime via AURA_RUNTIME_VERSION', () => {
    process.env.AURA_RUNTIME_VERSION = '0.1.0'
    const config = appConfig({ config: appJson.expo })
    expect(config.runtimeVersion).toBe('0.1.0')
  })

  it('publishes every compatible runtime in app.json through the OTA helper script', () => {
    const script = readFileSync(resolve(process.cwd(), 'apps/mobile/scripts/publish-ota.mjs'), 'utf8')
    expect(script).toContain("config.extra?.aura?.otaRuntimes")
    expect(script).toContain('AURA_RUNTIME_VERSION: runtime')
    expect(script).toContain("'--branch'")
    expect(script).toContain("'--platform'")
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'apps/mobile/package.json'), 'utf8')) as {
      scripts: Record<string, string>
    }
    expect(pkg.scripts['eas:update:preview']).toContain('scripts/publish-ota.mjs --branch preview')
  })
})
