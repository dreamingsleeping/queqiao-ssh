import { describe, expect, it } from 'vitest'
import { defaultSettings } from '../src/shared/types/models'

describe('default settings', () => {
  it('uses safe and bounded SSH defaults', () => {
    expect(defaultSettings.defaultPort).toBe(22)
    expect(defaultSettings.connectTimeout).toBeGreaterThanOrEqual(1000)
    expect(defaultSettings.keepaliveInterval).toBeGreaterThan(0)
  })
})
