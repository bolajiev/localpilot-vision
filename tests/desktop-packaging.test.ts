import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')

describe('slim desktop packaging invariants', () => {
  it('registers only the llama.cpp completion plugin in the desktop Bare worker', () => {
    const worker = read('apps/desktop/electron/qvac-worker.mjs')
    expect(worker).toContain("from '@qvac/sdk/worker'")
    expect(worker).toContain("from '@qvac/inference/llamacpp-completion/plugin'")
    expect(worker).toContain('plugins: [llmPlugin]')
    expect(worker).not.toContain('ocr')
    expect(worker).not.toContain('tts')
  })

  it('stages only the desktop runtime closure, prunes unused engines/foreign prebuilds and disables asar', () => {
    const script = read('apps/desktop/scripts/package-desktop.mjs')
    expect(script).toContain("const queue = ['@qvac/sdk']")
    expect(script).toContain('diffusion-cpp')
    expect(script).toContain('bare-ffmpeg')
    expect(script).toContain('keepPrebuild')
    expect(script).toContain('pruneNonRuntimeFiles')
    expect(script).toContain('asar: false')
    expect(script).toContain('electronLanguages')

    const pkg = JSON.parse(read('apps/desktop/package.json')) as {
      version: string
      build: { asar?: boolean; electronVersion?: string; win?: { artifactName?: string }; linux?: { artifactName?: string } }
    }
    expect(pkg.version).toBe('0.1.3')
    expect(pkg.build.asar).toBe(false)
    expect(pkg.build.electronVersion).toBe('39.8.10')
    expect(pkg.build.win?.artifactName).toContain('LocalPilot-Vision')
    expect(pkg.build.linux?.artifactName).toContain('LocalPilot-Vision')

    const builder = read('apps/desktop/scripts/build-electron.mjs')
    expect(builder).toContain("copyFileSync('electron/qvac-worker.mjs', 'dist-electron/qvac-worker.mjs')")
    const main = read('apps/desktop/electron/main/index.ts')
    expect(main).toContain("join(app.getAppPath(), 'dist-electron', 'qvac-worker.mjs')")
    expect(main).toContain("process.env.QVAC_WORKER_PATH = workerEntry")

    const workflow = read('.github/workflows/release-desktop.yml')
    expect(workflow).toContain('npm run package:win -w @aura/desktop')
    expect(workflow).toContain('npm run package:linux -w @aura/desktop')
    expect(workflow).toContain('--notes-file .github/DESKTOP_RELEASE_NOTES.md')
  })
})
