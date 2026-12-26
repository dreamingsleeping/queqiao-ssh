import { reactive } from 'vue'
import { describe, expect, it } from 'vitest'
import { toIpcPayload } from '../src/renderer/src/utils/ipc-payload'

describe('IPC payload conversion', () => {
  it('removes nested Vue proxies before Electron structured cloning', () => {
    const form = reactive({ privateKeyPath: 'C:/keys/id_ed25519', tags: ['prod'] })
    const payload = toIpcPayload(form)
    expect(() => structuredClone(payload)).not.toThrow()
    expect(payload).toEqual({ privateKeyPath: 'C:/keys/id_ed25519', tags: ['prod'] })
  })
})
