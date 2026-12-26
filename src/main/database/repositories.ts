import type Database from 'better-sqlite3'
import type { AppSettings, CommandSnippet, CommandSnippetDraft, Connection, ConnectionDraft, ConnectionGroup, KnownHost, PortForward, PortForwardDraft } from '@shared/types'
import { defaultSettings } from '@shared/types'

const now = (): string => new Date().toISOString()
const bool = (value: unknown): boolean => value === 1

function mapConnection(row: any): Connection {
  return { id: row.id, name: row.name, host: row.host, port: row.port, username: row.username, authType: row.auth_type,
    passwordSecretKey: row.password_secret_key, privateKeyPath: row.private_key_path, privateKeyPassphraseSecretKey: row.private_key_passphrase_secret_key,
    groupId: row.group_id, tags: JSON.parse(row.tags || '[]'), remark: row.remark, favorite: bool(row.favorite), lastConnectedAt: row.last_connected_at,
    connectTimeout: row.connect_timeout, keepaliveInterval: row.keepalive_interval, createdAt: row.created_at, updatedAt: row.updated_at }
}

export class ConnectionRepository {
  constructor(private db: Database.Database) {}
  list(search = '', groupId?: number | null): Connection[] {
    const clauses: string[] = []
    const params: Record<string, unknown> = {}
    if (search.trim()) { clauses.push('(name LIKE @search OR host LIKE @search OR username LIKE @search OR tags LIKE @search)'); params.search = `%${search.trim()}%` }
    if (groupId !== undefined) { clauses.push(groupId === null ? 'group_id IS NULL' : 'group_id = @groupId'); params.groupId = groupId }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    return this.db.prepare(`SELECT * FROM connections ${where} ORDER BY favorite DESC, COALESCE(last_connected_at, '') DESC, name`).all(params).map(mapConnection)
  }
  get(id: number): Connection | undefined { const row = this.db.prepare('SELECT * FROM connections WHERE id = ?').get(id); return row ? mapConnection(row) : undefined }
  save(draft: ConnectionDraft, secretKeys: { password?: string | null; passphrase?: string | null }): Connection {
    const timestamp = now(); const tags = JSON.stringify(draft.tags ?? [])
    if (draft.id) {
      this.db.prepare(`UPDATE connections SET name=@name,host=@host,port=@port,username=@username,auth_type=@authType,
        password_secret_key=@passwordKey,private_key_path=@privateKeyPath,private_key_passphrase_secret_key=@passphraseKey,
        group_id=@groupId,tags=@tags,remark=@remark,favorite=@favorite,connect_timeout=@connectTimeout,
        keepalive_interval=@keepaliveInterval,updated_at=@updatedAt WHERE id=@id`).run({ ...draft, tags, favorite: draft.favorite ? 1 : 0,
          passwordKey: secretKeys.password ?? null, passphraseKey: secretKeys.passphrase ?? null, updatedAt: timestamp })
      return this.get(draft.id)!
    }
    const info = this.db.prepare(`INSERT INTO connections (name,host,port,username,auth_type,password_secret_key,private_key_path,
      private_key_passphrase_secret_key,group_id,tags,remark,favorite,connect_timeout,keepalive_interval,created_at,updated_at)
      VALUES (@name,@host,@port,@username,@authType,@passwordKey,@privateKeyPath,@passphraseKey,@groupId,@tags,@remark,@favorite,
      @connectTimeout,@keepaliveInterval,@createdAt,@updatedAt)`).run({ ...draft, tags, favorite: draft.favorite ? 1 : 0,
        passwordKey: secretKeys.password ?? null, passphraseKey: secretKeys.passphrase ?? null, createdAt: timestamp, updatedAt: timestamp })
    return this.get(Number(info.lastInsertRowid))!
  }
  remove(id: number): void { this.db.prepare('DELETE FROM connections WHERE id = ?').run(id) }
  touch(id: number): void { this.db.prepare('UPDATE connections SET last_connected_at=?,updated_at=? WHERE id=?').run(now(), now(), id) }
}

export class GroupRepository {
  constructor(private db: Database.Database) {}
  list(): ConnectionGroup[] { return (this.db.prepare('SELECT * FROM connection_groups ORDER BY sort_order,name').all() as any[]).map(r => ({ id:r.id,name:r.name,parentId:r.parent_id,sortOrder:r.sort_order,createdAt:r.created_at,updatedAt:r.updated_at })) }
  save(input: { id?: number; name: string; parentId?: number | null }): ConnectionGroup {
    const timestamp = now()
    if (input.id) this.db.prepare('UPDATE connection_groups SET name=?,parent_id=?,updated_at=? WHERE id=?').run(input.name,input.parentId??null,timestamp,input.id)
    else input.id = Number(this.db.prepare('INSERT INTO connection_groups(name,parent_id,created_at,updated_at) VALUES(?,?,?,?)').run(input.name,input.parentId??null,timestamp,timestamp).lastInsertRowid)
    const r:any = this.db.prepare('SELECT * FROM connection_groups WHERE id=?').get(input.id)
    return { id:r.id,name:r.name,parentId:r.parent_id,sortOrder:r.sort_order,createdAt:r.created_at,updatedAt:r.updated_at }
  }
}

export class KnownHostRepository {
  constructor(private db: Database.Database) {}
  find(host: string, port: number): KnownHost | undefined { const r:any=this.db.prepare('SELECT * FROM known_hosts WHERE host=? AND port=?').get(host,port); return r && this.map(r) }
  list(): KnownHost[] { return (this.db.prepare('SELECT * FROM known_hosts ORDER BY host,port').all() as any[]).map(this.map) }
  trust(host:string,port:number,fingerprint:string,algorithm:string):void { const t=now(); this.db.prepare(`INSERT INTO known_hosts(host,port,fingerprint,algorithm,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(host,port) DO UPDATE SET fingerprint=excluded.fingerprint,algorithm=excluded.algorithm,updated_at=excluded.updated_at`).run(host,port,fingerprint,algorithm,t,t) }
  remove(id:number):void { this.db.prepare('DELETE FROM known_hosts WHERE id=?').run(id) }
  private map(r:any):KnownHost { return {id:r.id,host:r.host,port:r.port,fingerprint:r.fingerprint,algorithm:r.algorithm,createdAt:r.created_at,updatedAt:r.updated_at} }
}

export class SettingsRepository {
  constructor(private db: Database.Database) {}
  get(): AppSettings { const values:any={...defaultSettings}; for(const r of this.db.prepare('SELECT key,value FROM settings').all() as any[]) { if(r.key in values) try { values[r.key]=JSON.parse(r.value) } catch {} } return values }
  set(patch:Partial<AppSettings>):AppSettings { const stmt=this.db.prepare(`INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`); const tx=this.db.transaction(()=>Object.entries(patch).forEach(([k,v])=>stmt.run(k,JSON.stringify(v),now()))); tx(); return this.get() }
}

export class SnippetRepository {
  constructor(private db: Database.Database) {}
  list(search=''):CommandSnippet[] { const rows:any[]=search?this.db.prepare('SELECT * FROM command_snippets WHERE name LIKE ? OR command LIKE ? OR group_name LIKE ? ORDER BY group_name,name').all(`%${search}%`,`%${search}%`,`%${search}%`) as any[]:this.db.prepare('SELECT * FROM command_snippets ORDER BY group_name,name').all() as any[]; return rows.map(this.map) }
  save(d:CommandSnippetDraft):CommandSnippet { const t=now(); if(d.id)this.db.prepare('UPDATE command_snippets SET name=?,command=?,description=?,group_name=?,updated_at=? WHERE id=?').run(d.name,d.command,d.description,d.groupName,t,d.id); else d.id=Number(this.db.prepare('INSERT INTO command_snippets(name,command,description,group_name,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(d.name,d.command,d.description,d.groupName,t,t).lastInsertRowid); return this.map(this.db.prepare('SELECT * FROM command_snippets WHERE id=?').get(d.id)) }
  remove(id:number):void { this.db.prepare('DELETE FROM command_snippets WHERE id=?').run(id) }
  private map(r:any):CommandSnippet { return {id:r.id,name:r.name,command:r.command,description:r.description,groupName:r.group_name,createdAt:r.created_at,updatedAt:r.updated_at} }
}

export class ForwardRepository {
  constructor(private db:Database.Database){}
  list():PortForward[]{return (this.db.prepare('SELECT * FROM port_forwards ORDER BY name').all() as any[]).map(this.map)}
  get(id:number):PortForward|undefined{const r=this.db.prepare('SELECT * FROM port_forwards WHERE id=?').get(id);return r?this.map(r):undefined}
  save(d:PortForwardDraft):PortForward{const t=now();if(d.id)this.db.prepare('UPDATE port_forwards SET name=?,connection_id=?,local_host=?,local_port=?,remote_host=?,remote_port=?,auto_start=?,updated_at=? WHERE id=?').run(d.name,d.connectionId,d.localHost,d.localPort,d.remoteHost,d.remotePort,d.autoStart?1:0,t,d.id);else d.id=Number(this.db.prepare('INSERT INTO port_forwards(name,connection_id,local_host,local_port,remote_host,remote_port,auto_start,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(d.name,d.connectionId,d.localHost,d.localPort,d.remoteHost,d.remotePort,d.autoStart?1:0,t,t).lastInsertRowid);return this.get(d.id)!}
  remove(id:number):void{this.db.prepare('DELETE FROM port_forwards WHERE id=?').run(id)}
  private map(r:any):PortForward{return{id:r.id,name:r.name,connectionId:r.connection_id,localHost:r.local_host,localPort:r.local_port,remoteHost:r.remote_host,remotePort:r.remote_port,autoStart:bool(r.auto_start),createdAt:r.created_at,updatedAt:r.updated_at}}
}
