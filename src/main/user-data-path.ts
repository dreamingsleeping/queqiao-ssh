import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** Reuse the complete legacy directory, including encrypted secrets and SQLite WAL. */
export function resolveUserDataPath(
  appDataDirectory: string,
  exists: (path: string) => boolean = existsSync
): string {
  const current = join(appDataDirectory, 'QueQiao SSH')
  if (exists(join(current, 'northstar.db'))) return current
  for (const name of ['Northstar SSH', 'northstar-ssh']) {
    const legacy = join(appDataDirectory, name)
    if (exists(join(legacy, 'northstar.db'))) return legacy
  }
  return current
}
