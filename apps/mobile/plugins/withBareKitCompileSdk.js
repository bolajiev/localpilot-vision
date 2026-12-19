// Expo config plugin: react-native-bare-kit@0.17.1 still compiles its Android
// library against compileSdk 34, which Android Gradle Plugin 9 rejects because
// its AndroidX/fbjni dependencies require compileSdk >= 35/36. Expo SDK 58
// compiles the app against SDK 37, so raise the library's compileSdk to match.
// The patch is idempotent and runs during Expo config evaluation (local
// prebuild, EAS Build and `expo export`).
const fs = require('node:fs')
const path = require('node:path')

const TARGET_SDK = 37

function patchBareKitCompileSdk(startDir) {
  let current = path.resolve(startDir)
  for (let depth = 0; depth < 8; depth += 1) {
    const gradleFile = path.join(current, 'node_modules', 'react-native-bare-kit', 'android', 'build.gradle')
    if (fs.existsSync(gradleFile)) {
      const source = fs.readFileSync(gradleFile, 'utf8')
      const patched = source.replace(/^(\s*compileSdk\s+)(\d+)\s*$/gm, (match, prefix, value) => {
        return Number(value) >= TARGET_SDK ? match : `${prefix}${TARGET_SDK}`
      })
      if (patched !== source) {
        fs.writeFileSync(gradleFile, patched)
        console.log(`[withBareKitCompileSdk] Set react-native-bare-kit compileSdk to ${TARGET_SDK}`)
      }
      return true
    }
    const parent = path.dirname(current)
    if (parent === current) break
    current = parent
  }
  return false
}

module.exports = function withBareKitCompileSdk(config) {
  const projectRoot = config?._internal?.projectRoot ?? process.cwd()
  patchBareKitCompileSdk(projectRoot)
  return config
}
module.exports.patchBareKitCompileSdk = patchBareKitCompileSdk
