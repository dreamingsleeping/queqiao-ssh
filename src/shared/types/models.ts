export type Id = number
export type AuthType = 'password' | 'privateKey'
export type SessionStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

export interface ConnectionGroup {
  id: Id
  name: string
  parentId: Id | null
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface Connection {
  id: Id
  name: string
  host: string
  port: number
  username: string
  authType: AuthType
  passwordSecretKey: string | null
  privateKeyPath: string | null
  privateKeyPassphraseSecretKey: string | null
  groupId: Id | null
  tags: string[]
  remark: string | null
  favorite: boolean
  lastConnectedAt: string | null
  connectTimeout: number
  keepaliveInterval: number
  createdAt: string
  updatedAt: string
}

export type ConnectionDraft = Omit<Connection, 'id' | 'createdAt' | 'updatedAt' | 'passwordSecretKey' | 'privateKeyPassphraseSecretKey' | 'lastConnectedAt'> & {
  id?: Id
  password?: string
  privateKeyPassphrase?: string
}

export interface TerminalTab {
  tabId: string
  sessionId: string
  title: string
  connectionId: Id
  status: SessionStatus
  error?: string
}

export interface SftpEntry {
  name: string
  path: string
  size: number
  type: 'file' | 'directory' | 'symlink' | 'other'
  permissions: string
  modifiedAt: string
}

export interface SftpPage {
  path: string
  entries: SftpEntry[]
  total: number
  offset: number
  limit: number
}

export interface KnownHost {
  id: Id
  host: string
  port: number
  fingerprint: string
  algorithm: string | null
  createdAt: string
  updatedAt: string
}

export interface HostKeyPrompt {
  requestId: string
  host: string
  port: number
  fingerprint: string
  algorithm: string
  changed: boolean
  previousFingerprint?: string
}

export interface CommandSnippet {
  id: Id
  name: string
  command: string
  description: string | null
  groupName: string | null
  createdAt: string
  updatedAt: string
}

export type CommandSnippetDraft = Omit<CommandSnippet, 'id' | 'createdAt' | 'updatedAt'> & { id?: Id }

export interface PortForward {
  id: Id
  name: string
  connectionId: Id
  localHost: string
  localPort: number
  remoteHost: string
  remotePort: number
  autoStart: boolean
  createdAt: string
  updatedAt: string
}

export type PortForwardDraft = Omit<PortForward, 'id' | 'createdAt' | 'updatedAt'> & { id?: Id }

export interface ForwardStatus { forwardId: Id; status: 'stopped' | 'starting' | 'running' | 'error'; error?: string }

export interface MonitorSnapshot {
  timestamp: string
  uptime: string
  load: number[]
  memory: { totalMb: number; usedMb: number; percent: number }
  disks: Array<{ filesystem: string; mount: string; size: string; used: string; percent: string }>
  cpuPercent: number
  publicIp: string | null
  privateIps: string[]
  processCount: number
  topProcesses: Array<{ pid: string; user: string; cpu: string; memory: string; command: string }>
}

export interface BatchTargetResult {
  connectionId: Id
  name: string
  status: 'pending' | 'running' | 'success' | 'error' | 'cancelled'
  stdout: string
  stderr: string
  error?: string
}

export interface BatchRequest { connectionIds: Id[]; command: string; timeoutMs: number; concurrency: number }

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  terminalFont: string
  terminalFontSize: number
  terminalLineHeight: number
  cursorStyle: 'block' | 'underline' | 'bar'
  rightClickPaste: boolean
  selectionCopy: boolean
  defaultPort: number
  connectTimeout: number
  keepaliveInterval: number
  terminalType: string
  downloadDirectory: string
  confirmUploadOverwrite: boolean
  confirmDelete: boolean
  rememberPasswords: boolean
  autoReconnect: boolean
}

export const defaultSettings: AppSettings = {
  theme: 'system', terminalFont: 'Cascadia Mono, Consolas, monospace', terminalFontSize: 14,
  terminalLineHeight: 1.2, cursorStyle: 'block', rightClickPaste: false, selectionCopy: false,
  defaultPort: 22, connectTimeout: 10000, keepaliveInterval: 30000, terminalType: 'xterm-256color',
  downloadDirectory: '', confirmUploadOverwrite: true, confirmDelete: true, rememberPasswords: true, autoReconnect: false
}
