import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveUserDataPath } from '../src/main/user-data-path'

describe('user data after product rename', () => {
  const base = join('test-profile', 'AppData', 'Roaming')
  const current = join(base, 'QueQiao SSH')
  const legacy = join(base, 'Northstar SSH')
  const development = join(base, 'northstar-ssh')
  const has = (...paths: string[]) => (path: string) => paths.includes(path)

  it('uses the new product directory on a fresh installation', () => {
    expect(resolveUserDataPath(base, has())).toBe(current)
  })

  it('reuses existing packaged and development data without copying credentials', () => {
    for (const directory of [legacy, development]) {
      expect(resolveUserDataPath(base, has(join(directory, 'northstar.db')))).toBe(directory)
    }
  })

  it('prefers an existing new database when both products have data', () => {
    expect(resolveUserDataPath(base, has(join(current, 'northstar.db'), join(legacy, 'northstar.db')))).toBe(current)
  })
})
