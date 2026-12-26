/** Convert Vue reactive proxies into Electron structured-clone-safe data. */
export function toIpcPayload<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
