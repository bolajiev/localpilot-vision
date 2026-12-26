#!/usr/bin/env node
/**
 * Build a slim, self-contained desktop package.
 *
 * electron-builder's npm-workspace dependency collector copies every workspace
 * production dependency (including Expo/React Native from apps/mobile) and all
 * QVAC audio/image engines. LocalPilot Vision Desktop only needs the llama.cpp
 * completion plugin + its worker/runtime closure. This script stages:
 *   - renderer/main/preload + the slim QVAC worker entry
 *   - only the @qvac/sdk runtime dependency closure on the target platform
 *   - only target platform/architecture prebuilds
 * then runs electron-builder from an isolated temp project (no workspace root).
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Arch, Platform, build } from 'electron-builder'

const here = dirname(fileURLToPath(import.meta.url))
const desktopDir = resolve(here, '..')
const repoRoot = resolve(desktopDir, '../..')
const releaseDir = join(desktopDir, 'release')

const dirOnly = process.argv.includes('--dir')
const mode = process.argv[2] === 'win' ? 'win' : process.argv[2] === 'linux' ? 'linux' : null
if (!mode) {
  console.error('Usage: node scripts/package-desktop.mjs <win|linux>')
  process.exit(1)
}
const targetPlatform = mode === 'win' ? 'win32' : 'linux'
const targetArch = 'x64'

// Native engines that the desktop build never registers or imports. The slim
// qvac-worker.mjs only registers llmPlugin (`llamacpp-completion`).
const DENIED_PACKAGES = [
  /^@qvac\/(asr-ggml|audiogen-ggml|bci-whispercpp|classification-ggml|decision-ggml|decoder-audio|diffusion-cpp|embed-llamacpp|ggml-rpc-server|langdetect-text|ocr-ggml|translation-nmtcpp|tts-ggml|turbovec-ggml|vla-ggml)(-|$)/,
  /^bare-ffmpeg$/,
  // bare-stow/mobile bundling helpers are not used by the desktop worker.
  /^bare-stow$/,
  /^bare-stow-target-react-native$/,
  /^bare-bundle-lower$/,
  /^bare-bundle-compress$/,
  /^bare-lief$/,
  /^bare-link$/,
  /^bare-pack$/,
  /^bare-unpack$/,
  // workspace/mobile/webpack leftovers must never enter the PC package
  /^expo($|-)/,
  /^@expo\//,
  /^react-native($|-)/,
  /^@react-native\//,
  /^metro(-|$)/
]

const isDenied = (name) => DENIED_PACKAGES.some((pattern) => pattern.test(name))
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const log = (message) => console.log(`[package-desktop] ${message}`)

function copyFiltered(source, destination) {
  const stats = statSync(source)
  if (stats.isFile()) {
    if (source.endsWith('.map')) return
    mkdirSync(dirname(destination), { recursive: true })
    cpSync(source, destination)
    return
  }
  mkdirSync(destination, { recursive: true })
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    if (entry.name.endsWith('.map')) continue
    copyFiltered(join(source, entry.name), join(destination, entry.name))
  }
}

function collectRuntimePackages(sourceModules, destinationModules) {
  const seen = new Set()
  const queue = ['@qvac/sdk']
  while (queue.length > 0) {
    const name = queue.pop()
    if (!name || seen.has(name) || isDenied(name)) continue
    const sourceDir = join(sourceModules, name)
    const pkgFile = join(sourceDir, 'package.json')
    if (!existsSync(pkgFile)) continue
    let pkg
    try {
      pkg = readJson(pkgFile)
    } catch {
      continue
    }
    seen.add(name)
    for (const dep of Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.optionalDependencies ?? {}) })) {
      queue.push(dep)
    }
    mkdirSync(dirname(join(destinationModules, name)), { recursive: true })
    cpSync(sourceDir, join(destinationModules, name), { recursive: true, dereference: true })
  }
  return seen
}

function walkPackageDirs(nodeModulesDir, callback) {
  for (const entry of readdirSync(nodeModulesDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    if (entry.name.startsWith('@')) {
      for (const scoped of readdirSync(join(nodeModulesDir, entry.name), { withFileTypes: true })) {
        if (scoped.isDirectory()) callback(`${entry.name}/${scoped.name}`, join(nodeModulesDir, entry.name, scoped.name))
      }
      continue
    }
    callback(entry.name, join(nodeModulesDir, entry.name))
  }
}

function pruneManifests(nodeModulesDir, packages) {
  walkPackageDirs(nodeModulesDir, (_name, pkgDir) => {
    const pkgFile = join(pkgDir, 'package.json')
    if (!existsSync(pkgFile)) return
    let pkg
    try {
      pkg = readJson(pkgFile)
    } catch {
      return
    }
    let changed = false
    for (const field of ['dependencies', 'optionalDependencies']) {
      if (!pkg[field]) continue
      for (const dep of Object.keys(pkg[field])) {
        const nested = join(pkgDir, 'node_modules', dep)
        const top = join(nodeModulesDir, dep)
        if (isDenied(dep) || (!packages.has(dep) && !existsSync(nested) && !existsSync(top))) {
          delete pkg[field][dep]
          changed = true
        }
      }
    }
    if (changed) writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`)
  })
}

function keepPrebuild(name) {
  return (
    name === `${targetPlatform}-${targetArch}` ||
    name.startsWith(`${targetPlatform}-${targetArch}+`) ||
    name.startsWith(`${targetPlatform}-${targetArch}-`)
  )
}

function prunePrebuilds(nodeModulesDir) {
  let removedDirs = 0
  let removedBytes = 0
  const dirSize = (dir) => {
    let total = 0
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const target = join(dir, entry.name)
      if (entry.isDirectory()) total += dirSize(target)
      else if (entry.isFile()) total += statSync(target).size
    }
    return total
  }
  const visit = (dir) => {
    if (!existsSync(dir)) return
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const full = join(dir, entry.name)
      if (entry.name === 'prebuilds') {
        for (const prebuild of readdirSync(full, { withFileTypes: true })) {
          if (!prebuild.isDirectory() || keepPrebuild(prebuild.name)) continue
          const target = join(full, prebuild.name)
          removedBytes += dirSize(target)
          rmSync(target, { recursive: true, force: true })
          removedDirs += 1
        }
        continue
      }
      // Walk package contents (including nested node_modules) to find prebuilds.
      visit(full)
    }
  }
  visit(nodeModulesDir)
  return { removedDirs, removedBytes }
}

function pruneNonRuntimeFiles(nodeModulesDir) {
  let removedBytes = 0
  const removeFile = (file) => {
    try {
      if (file.endsWith('.map') || /\.d\.(?:ts|cts|mts)$/.test(file)) {
        removedBytes += statSync(file).size
        rmSync(file, { force: true })
        return true
      }
    } catch {
      // ignore races/links
    }
    return false
  }
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        // Rollup/browser/mobile bundles are unused by the Electron desktop build.
        if (
          full.endsWith('/@qvac/sdk/dist/worker-mobile') ||
          full.endsWith('/@qvac/sdk/dist/examples') ||
          full.endsWith('/@qvac/sdk/src') ||
          full.endsWith('/@qvac/sdk/docs')
        ) {
          removedBytes += dirSizeOf(full)
          rmSync(full, { recursive: true, force: true })
          continue
        }
        visit(full)
      } else {
        removeFile(full)
      }
    }
  }
  const dirSizeOf = (dir) => {
    let total = 0
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const target = join(dir, entry.name)
      if (entry.isDirectory()) total += dirSizeOf(target)
      else if (entry.isFile()) total += statSync(target).size
    }
    return total
  }
  visit(nodeModulesDir)
  const browserBundle = join(nodeModulesDir, '@qvac/sdk/dist/worker.browser.mjs')
  if (existsSync(browserBundle)) {
    removedBytes += statSync(browserBundle).size
    rmSync(browserBundle, { force: true })
  }
  return removedBytes
}

async function main() {
  const desktopPkg = readJson(join(desktopDir, 'package.json'))
  const buildConfig = desktopPkg.build
  if (!buildConfig || buildConfig.electronVersion !== '39.8.10') {
    throw new Error('apps/desktop/package.json build.electronVersion must stay pinned to 39.8.10')
  }
  if (!existsSync(join(desktopDir, 'dist/index.html'))) {
    throw new Error('apps/desktop/dist is missing. Run "npm run build -w @aura/desktop" first.')
  }

  const stage = mkdtempSync(join(tmpdir(), 'localpilot-vision-pack-'))
  log(`staging in ${stage}`)
  try {
    copyFiltered(join(desktopDir, 'dist'), join(stage, 'dist'))
    copyFiltered(join(desktopDir, 'dist-electron'), join(stage, 'dist-electron'))
    if (!existsSync(join(stage, 'dist-electron', 'qvac-worker.mjs'))) {
      throw new Error('dist-electron/qvac-worker.mjs is missing')
    }

    const sourceModules = join(repoRoot, 'node_modules')
    const stagedModules = join(stage, 'node_modules')
    mkdirSync(stagedModules, { recursive: true })
    const packages = collectRuntimePackages(sourceModules, stagedModules)
    pruneManifests(stagedModules, packages)
    const prebuildResult = prunePrebuilds(stagedModules)
    const cleanedBytes = pruneNonRuntimeFiles(stagedModules)

    const stagedBuild = {
      ...buildConfig,
      // bare-sidecar resolves its native executable via require.asset(); inside
      // an asar archive that resolves to a virtual path Node cannot spawn.
      asar: false,
      npmRebuild: false,
      electronLanguages: ['en-US'],
      directories: { output: releaseDir },
      files: ['dist/**/*', 'dist-electron/**/*', 'package.json']
    }
    const stagedPkg = {
      name: 'localpilot-vision',
      version: desktopPkg.version,
      description: desktopPkg.description,
      author: desktopPkg.author,
      license: desktopPkg.license,
      private: true,
      type: 'module',
      main: 'dist-electron/main.mjs',
      dependencies: { '@qvac/sdk': '0.27.0' },
      build: stagedBuild
    }
    writeFileSync(join(stage, 'package.json'), `${JSON.stringify(stagedPkg, null, 2)}\n`)

    log(
      `staged ${packages.size} runtime packages, pruned ${prebuildResult.removedDirs} foreign prebuild dirs ` +
        `(${(prebuildResult.removedBytes / 1048576).toFixed(1)} MB) and ${(cleanedBytes / 1048576).toFixed(1)} MB of maps/types/unused bundles`
    )

    rmSync(releaseDir, { recursive: true, force: true })
    mkdirSync(releaseDir, { recursive: true })
    process.env.CSC_IDENTITY_AUTO_DISCOVERY ??= 'false'

    const targets =
      targetPlatform === 'win32'
        ? Platform.WINDOWS.createTarget([dirOnly ? 'dir' : 'nsis'], Arch.x64)
        : Platform.LINUX.createTarget([dirOnly ? 'dir' : 'AppImage'], Arch.x64)
    await build({ projectDir: stage, targets, publish: 'never' })

    const artifacts = readdirSync(releaseDir)
      .filter((name) => /\.(exe|AppImage|yml|blockmap)$/.test(name))
      .map((name) => ({ name, bytes: statSync(join(releaseDir, name)).size }))
    for (const artifact of artifacts) {
      log(`artifact ${artifact.name} (${(artifact.bytes / 1048576).toFixed(1)} MB)`)
    }
    if (artifacts.length === 0) throw new Error('electron-builder produced no artifacts')
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
