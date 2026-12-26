import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const sections = [
  '# Third-party notices',
  'Generated from the installed packages and package-lock.json by scripts/generate-notices.mjs. These components retain their original licenses; MITNC-1.0 applies only to QueQiao SSH original work. Electron/Chromium notices are also distributed alongside the executable.'
]
let count = 0
for (const [path, dependency] of Object.entries(lock.packages)) {
  if (!path || (dependency.dev && path !== 'node_modules/electron') || !existsSync(path)) continue
  const metadata = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'))
  const repository = typeof metadata.repository === 'string' ? metadata.repository : metadata.repository?.url
  const licenses = readdirSync(path).filter(name => /^(?:licen[cs]e|copying|notice)(?:$|[._-])/i.test(name) && statSync(join(path, name)).isFile())
  sections.push(`## ${metadata.name} ${metadata.version}`, `Declared license: ${dependency.license ?? metadata.license ?? 'See upstream package'}`)
  if (repository) sections.push(`Upstream: ${repository}`)
  if (!licenses.length) sections.push('The published npm package contains no standalone license or notice file. See its declared license and upstream repository.')
  for (const name of licenses.sort()) {
    sections.push(`### ${name}`, readFileSync(join(path, name), 'utf8').trim())
  }
  count++
}
writeFileSync('THIRD_PARTY_NOTICES.md', `${sections.join('\n\n')}\n`)
console.log(`Collected notices for ${count} installed third-party packages`)
