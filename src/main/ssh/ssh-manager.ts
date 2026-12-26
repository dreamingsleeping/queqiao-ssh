import ssh2, { type ClientChannel, type ConnectConfig, type SFTPWrapper } from 'ssh2'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { EventEmitter } from 'node:events'
import type { Connection, HostKeyPrompt } from '@shared/types'
import type { ConnectionRepository, KnownHostRepository } from '../database/repositories'
import type { SecretStore } from '../security/secret-store'

interface Session { id:string; connectionId:number; client:Client; stream?:ClientChannel; closed:boolean }
type HostKeyDecision = 'trust'|'replace'|'reject'
export type HostKeyConfirmer = (prompt:Omit<HostKeyPrompt,'requestId'>)=>Promise<HostKeyDecision>

const { Client, utils } = ssh2
type Client = InstanceType<typeof Client>

export class SSHManager extends EventEmitter {
  private sessions=new Map<string,Session>()
  constructor(private connections:ConnectionRepository,private knownHosts:KnownHostRepository,private secrets:SecretStore,private confirmHostKey:HostKeyConfirmer){super()}

  async connect(connectionId:number):Promise<string>{
    const connection=this.connections.get(connectionId);if(!connection)throw new Error('连接不存在')
    const id=randomUUID();const client=new Client();const session:Session={id,connectionId,client,closed:false};this.sessions.set(id,session)
    const config=await this.makeConfig(connection)
    return new Promise<string>((resolve,reject)=>{let settled=false
      const fail=(error:Error):void=>{this.emit('state',{sessionId:id,status:'error',error:error.message});if(!settled){settled=true;this.sessions.delete(id);reject(error)}}
      client.once('ready',()=>{settled=true;this.connections.touch(connectionId);this.emit('state',{sessionId:id,status:'connected'});resolve(id)})
      client.on('error',fail)
      client.on('close',()=>{session.closed=true;this.sessions.delete(id);this.emit('state',{sessionId:id,status:'disconnected'});this.emit('closed',id)})
      client.connect({...config,hostVerifier:(key:Buffer,callback:(valid:boolean)=>void)=>{this.verifyHost(connection,key).then(callback).catch(()=>callback(false))}})
    })
  }

  async openShell(sessionId:string,cols:number,rows:number,term='xterm-256color'):Promise<void>{
    const s=this.require(sessionId)
    await new Promise<void>((resolve,reject)=>s.client.shell({term,cols,rows},(error,stream)=>{if(error)return reject(error);s.stream=stream;stream.on('data',(data:Buffer)=>this.emit('data',sessionId,data.toString('utf8')));stream.stderr.on('data',(data:Buffer)=>this.emit('data',sessionId,data.toString('utf8')));stream.once('close',()=>{s.stream=undefined});resolve()}))
  }
  write(sessionId:string,data:string):void{const s=this.require(sessionId);if(!s.stream)throw new Error('Shell 尚未打开');s.stream.write(data)}
  resize(sessionId:string,cols:number,rows:number):void{const s=this.require(sessionId);s.stream?.setWindow(rows,cols,0,0)}
  disconnect(sessionId:string):void{const s=this.sessions.get(sessionId);if(!s)return;s.stream?.close();s.client.end()}
  disconnectAll():void{for(const id of [...this.sessions.keys()])this.disconnect(id)}
  getClient(sessionId:string):Client{return this.require(sessionId).client}
  getConnectionId(sessionId:string):number{return this.require(sessionId).connectionId}
  async getSftp(sessionId:string):Promise<SFTPWrapper>{const client=this.getClient(sessionId);return new Promise((resolve,reject)=>client.sftp((e,sftp)=>e?reject(e):resolve(sftp)))}
  async exec(sessionId:string,command:string,timeoutMs=15000):Promise<{stdout:string;stderr:string;code:number|null}>{
    const client=this.getClient(sessionId)
    return new Promise((resolve,reject)=>{let stdout='',stderr='',done=false;const timer=setTimeout(()=>{if(!done){done=true;reject(new Error('命令执行超时'))}},timeoutMs)
      client.exec(command,(error,stream)=>{if(error){clearTimeout(timer);return reject(error)}stream.on('data',(d:Buffer)=>stdout+=d.toString());stream.stderr.on('data',(d:Buffer)=>stderr+=d.toString());stream.on('close',(code:number|null)=>{if(done)return;done=true;clearTimeout(timer);resolve({stdout,stderr,code})})})
    })
  }
  private require(id:string):Session{const s=this.sessions.get(id);if(!s||s.closed)throw new Error('SSH 会话不存在或已断开');return s}
  private async makeConfig(c:Connection):Promise<ConnectConfig>{
    const base:ConnectConfig={host:c.host,port:c.port,username:c.username,readyTimeout:c.connectTimeout,keepaliveInterval:c.keepaliveInterval,keepaliveCountMax:3}
    if(c.authType==='password'){if(!c.passwordSecretKey)throw new Error('未保存密码');const password=await this.secrets.getSecret(c.passwordSecretKey);if(!password)throw new Error('密码凭据不可用');return{...base,password}}
    if(!c.privateKeyPath)throw new Error('未配置私钥路径');const privateKey=await readFile(c.privateKeyPath);const passphrase=c.privateKeyPassphraseSecretKey?await this.secrets.getSecret(c.privateKeyPassphraseSecretKey):null;return{...base,privateKey,passphrase:passphrase??undefined}
  }
  private async verifyHost(c:Connection,key:Buffer):Promise<boolean>{
    const fingerprint=`SHA256:${createHash('sha256').update(key).digest('base64').replace(/=+$/,'')}`
    const parsed=utils.parseKey(key);const algorithm=!Array.isArray(parsed)&&!(parsed instanceof Error)?parsed.type:'unknown'
    const existing=this.knownHosts.find(c.host,c.port)
    if(existing?.fingerprint===fingerprint)return true
    const changed=Boolean(existing);const decision=await this.confirmHostKey({host:c.host,port:c.port,fingerprint,algorithm,changed,previousFingerprint:existing?.fingerprint})
    if(decision==='trust'&&!changed){this.knownHosts.trust(c.host,c.port,fingerprint,algorithm);return true}
    if(decision==='replace'&&changed){this.knownHosts.trust(c.host,c.port,fingerprint,algorithm);return true}
    return false
  }
}
