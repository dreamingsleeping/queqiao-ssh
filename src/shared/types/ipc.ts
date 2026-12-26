import type { AppSettings, BatchRequest, BatchTargetResult, CommandSnippet, CommandSnippetDraft, Connection, ConnectionDraft, ConnectionGroup, ForwardStatus, HostKeyPrompt, KnownHost, MonitorSnapshot, PortForward, PortForwardDraft, SftpPage } from './models'

export interface ConnectRequest { connectionId: number; cols: number; rows: number }
export interface SessionEvent { sessionId: string; status: 'connected' | 'disconnected' | 'error'; error?: string }

export interface QueQiaoApi {
  connections: {
    list(search?: string, groupId?: number | null): Promise<Connection[]>
    save(draft: ConnectionDraft): Promise<Connection>
    remove(id: number): Promise<void>
    duplicate(id: number): Promise<Connection>
    groups(): Promise<ConnectionGroup[]>
    saveGroup(input: { id?: number; name: string; parentId?: number | null }): Promise<ConnectionGroup>
  }
  ssh: {
    connect(request: ConnectRequest): Promise<string>
    disconnect(sessionId: string): Promise<void>
    write(sessionId: string, data: string): void
    resize(sessionId: string, cols: number, rows: number): void
    onData(callback: (sessionId: string, data: string) => void): () => void
    onState(callback: (event: SessionEvent) => void): () => void
    onHostKey(callback: (prompt: HostKeyPrompt) => void): () => void
    answerHostKey(requestId: string, trust: boolean, replace: boolean): void
  }
  sftp: {
    list(sessionId: string, path: string, offset?: number, limit?: number): Promise<SftpPage>
    mkdir(sessionId: string, path: string): Promise<void>
    remove(sessionId: string, path: string, directory: boolean): Promise<void>
    rename(sessionId: string, from: string, to: string): Promise<void>
    upload(sessionId: string, remoteDirectory: string): Promise<boolean>
    download(sessionId: string, remotePath: string, suggestedName: string): Promise<boolean>
  }
  snippets: { list(search?: string): Promise<CommandSnippet[]>; save(draft: CommandSnippetDraft): Promise<CommandSnippet>; remove(id: number): Promise<void> }
  forwards: { list(): Promise<PortForward[]>; save(draft: PortForwardDraft): Promise<PortForward>; remove(id: number): Promise<void>; start(id: number): Promise<void>; stop(id: number): Promise<void>; onStatus(callback: (status: ForwardStatus) => void): () => void }
  monitor: { start(sessionId: string): Promise<void>; stop(sessionId: string): Promise<void>; onData(callback: (sessionId: string, data: MonitorSnapshot) => void): () => void }
  batch: { start(request: BatchRequest): Promise<string>; cancel(jobId: string): Promise<void>; onResult(callback: (jobId: string, result: BatchTargetResult) => void): () => void }
  settings: { get(): Promise<AppSettings>; set(settings: Partial<AppSettings>): Promise<AppSettings>; clearSecrets(): Promise<void> }
  knownHosts: { list(): Promise<KnownHost[]>; remove(id: number): Promise<void> }
  system: { choosePrivateKey(): Promise<string | null>; platform(): Promise<string> }
}

export const channels = {
  terminalData: 'ssh:terminal-data', sessionState: 'ssh:state', hostKeyPrompt: 'ssh:host-key',
  forwardStatus: 'forward:status', monitorData: 'monitor:data', batchResult: 'batch:result'
} as const
