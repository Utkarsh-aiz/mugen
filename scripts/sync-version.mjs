import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'))
const version = String(pkg.version || '1.0.0').replace(/^v/, '')

// Keep Android versionName in sync with package.json (web + desktop + APK share one version)
const gradlePath = path.join(rootDir, 'android/app/build.gradle')
if (fs.existsSync(gradlePath)) {
  const parts = version.split('.').map((n) => Number(n) || 0)
  const versionCode = Math.max(1, (parts[0] || 1) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0))
  let gradle = fs.readFileSync(gradlePath, 'utf8')
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${version}"`)
  fs.writeFileSync(gradlePath, gradle)
  console.log(`Synced Android build.gradle -> versionName "${version}", versionCode ${versionCode}`)
}
