import { dialog, ipcMain, type BrowserWindow, type IpcMainEvent } from 'electron'
import { randomUUID } from 'node:crypto'
import type { AppSettings, BatchRequest, ConnectionDraft, HostKeyPrompt, PortForwardDraft } from '@shared/types'
import { channels } from '@shared/types'
import { getDatabase } from '../database/database'
import { ConnectionRepository, ForwardRepository, GroupRepository, KnownHostRepository, SettingsRepository, SnippetRepository } from '../database/repositories'
import { SafeStorageSecretStore } from '../security/secret-store'
import { assertConnection, assertForward, assertId, assertRemotePath, assertSessionId } from '../security/validation'
import { SSHManager, type HostKeyConfirmer } from '../ssh/ssh-manager'
import { SftpManager } from '../sftp/sftp-manager'
import { TunnelManager } from '../tunnel/tunnel-manager'
import { MonitorManager } from '../monitor/monitor-manager'
import { BatchManager } from '../batch/batch-manager'

export interface MainServices{ssh:SSHManager;tunnels:TunnelManager;monitor:MonitorManager}

export function registerIpc(getWindow:()=>BrowserWindow|null):MainServices{
  const db=getDatabase(),connections=new ConnectionRepository(db),groups=new GroupRepository(db),knownHosts=new KnownHostRepository(db),settings=new SettingsRepository(db),snippets=new SnippetRepository(db),forwards=new ForwardRepository(db),secrets=new SafeStorageSecretStore()
  const pendingHostKeys=new Map<string,{resolve:(d:'trust'|'replace'|'reject')=>void;timer:NodeJS.Timeout}>()
  const confirmHostKey:HostKeyConfirmer=prompt=>new Promise(resolve=>{const window=getWindow();if(!window)return resolve('reject');const requestId=randomUUID();const timer=setTimeout(()=>{pendingHostKeys.delete(requestId);resolve('reject')},60000);pendingHostKeys.set(requestId,{resolve,timer});window.webContents.send(channels.hostKeyPrompt,{...prompt,requestId} satisfies HostKeyPrompt)})
  ipcMain.on('ssh:host-key-answer',(event:IpcMainEvent,requestId:unknown,trust:unknown,replace:unknown)=>{if(event.sender!==getWindow()?.webContents||typeof requestId!=='string')return;const pending=pendingHostKeys.get(requestId);if(!pending)return;clearTimeout(pending.timer);pendingHostKeys.delete(requestId);pending.resolve(trust===true?(replace===true?'replace':'trust'):'reject')})
  const ssh=new SSHManager(connections,knownHosts,secrets,confirmHostKey),sftp=new SftpManager(ssh),tunnels=new TunnelManager(forwards,connections,ssh),monitor=new MonitorManager(ssh),batch=new BatchManager(connections,ssh)
  const send=(channel:string,...args:unknown[])=>{const w=getWindow();if(w&&!w.isDestroyed())w.webContents.send(channel,...args)}
  ssh.on('data',(id,data)=>send(channels.terminalData,id,data));ssh.on('state',event=>send(channels.sessionState,event));tunnels.on('status',status=>send(channels.forwardStatus,status));monitor.on('data',(id,data)=>send(channels.monitorData,id,data));batch.on('result',(job,result)=>send(channels.batchResult,job,result))

  ipcMain.handle('connections:list',(_e,search?:unknown,groupId?:unknown)=>connections.list(typeof search==='string'?search:'',groupId===null?null:typeof groupId==='number'?groupId:undefined))
  ipcMain.handle('connections:groups',()=>groups.list())
  ipcMain.handle('connections:save-group',(_e,input:{id?:number;name:string;parentId?:number|null})=>{if(!input?.name?.trim())throw new Error('分组名称不能为空');if(input.id)assertId(input.id);return groups.save({id:input.id,name:input.name.trim(),parentId:input.parentId??null})})
  ipcMain.handle('connections:save',async(_e,draft:ConnectionDraft)=>{assertConnection(draft);const existing=draft.id?connections.get(draft.id):undefined;let passwordKey=existing?.passwordSecretKey??null,passphraseKey=existing?.privateKeyPassphraseSecretKey??null
    if(draft.password!==undefined){passwordKey=passwordKey??`connection:${draft.id??randomUUID()}:password`;await secrets.saveSecret(passwordKey,draft.password)}
    if(draft.privateKeyPassphrase!==undefined){passphraseKey=passphraseKey??`connection:${draft.id??randomUUID()}:passphrase`;await secrets.saveSecret(passphraseKey,draft.privateKeyPassphrase)}
    if(draft.authType==='password'){if(passphraseKey)await secrets.deleteSecret(passphraseKey);passphraseKey=null}else{if(passwordKey)await secrets.deleteSecret(passwordKey);passwordKey=null}
    return connections.save({...draft,name:draft.name.trim(),host:draft.host.trim(),username:draft.username.trim()},{password:passwordKey,passphrase:passphraseKey})})
  ipcMain.handle('connections:remove',async(_e,id:unknown)=>{assertId(id);const c=connections.get(id);if(c?.passwordSecretKey)await secrets.deleteSecret(c.passwordSecretKey);if(c?.privateKeyPassphraseSecretKey)await secrets.deleteSecret(c.privateKeyPassphraseSecretKey);connections.remove(id)})
  ipcMain.handle('connections:duplicate',async(_e,id:unknown)=>{assertId(id);const c=connections.get(id);if(!c)throw new Error('连接不存在');const password=c.passwordSecretKey?await secrets.getSecret(c.passwordSecretKey):undefined,privateKeyPassphrase=c.privateKeyPassphraseSecretKey?await secrets.getSecret(c.privateKeyPassphraseSecretKey):undefined;const draft:ConnectionDraft={name:`${c.name} 副本`,host:c.host,port:c.port,username:c.username,authType:c.authType,password:password??undefined,privateKeyPath:c.privateKeyPath,privateKeyPassphrase:privateKeyPassphrase??undefined,groupId:c.groupId,tags:[...c.tags],remark:c.remark,favorite:false,connectTimeout:c.connectTimeout,keepaliveInterval:c.keepaliveInterval};assertConnection(draft);let p:null|string=null,pp:null|string=null;if(password){p=`connection:${randomUUID()}:password`;await secrets.saveSecret(p,password)}if(privateKeyPassphrase){pp=`connection:${randomUUID()}:passphrase`;await secrets.saveSecret(pp,privateKeyPassphrase)}return connections.save(draft,{password:p,passphrase:pp})})

  ipcMain.handle('ssh:connect',async(_e,request:{connectionId:number;cols:number;rows:number})=>{assertId(request?.connectionId,'connectionId');const cols=Math.max(20,Math.min(500,Number(request.cols)||80)),rows=Math.max(5,Math.min(200,Number(request.rows)||24));const id=await ssh.connect(request.connectionId);try{await ssh.openShell(id,cols,rows,settings.get().terminalType);return id}catch(e){ssh.disconnect(id);throw e}})
  ipcMain.handle('ssh:disconnect',(_e,id:unknown)=>{assertSessionId(id);ssh.disconnect(id)})
  ipcMain.on('ssh:write',(_e,id:unknown,data:unknown)=>{try{assertSessionId(id);if(typeof data!=='string'||data.length>1024*1024)throw new Error('终端输入无效');ssh.write(id,data)}catch{}})
  ipcMain.on('ssh:resize',(_e,id:unknown,cols:unknown,rows:unknown)=>{try{assertSessionId(id);ssh.resize(id,Math.max(20,Math.min(500,Number(cols)||80)),Math.max(5,Math.min(200,Number(rows)||24)))}catch{}})

  ipcMain.handle('sftp:list',(_e,id:unknown,path:unknown,offset?:unknown,limit?:unknown)=>{assertSessionId(id);assertRemotePath(path);return sftp.list(id,path,Math.max(0,Number(offset)||0),Math.max(1,Math.min(1000,Number(limit)||500)))})
  ipcMain.handle('sftp:mkdir',(_e,id:unknown,path:unknown)=>{assertSessionId(id);assertRemotePath(path);return sftp.mkdir(id,path)})
  ipcMain.handle('sftp:remove',(_e,id:unknown,path:unknown,directory:unknown)=>{assertSessionId(id);assertRemotePath(path);return sftp.remove(id,path,directory===true)})
  ipcMain.handle('sftp:rename',(_e,id:unknown,from:unknown,to:unknown)=>{assertSessionId(id);assertRemotePath(from);assertRemotePath(to);return sftp.rename(id,from,to)})
  ipcMain.handle('sftp:upload',(_e,id:unknown,path:unknown)=>{assertSessionId(id);assertRemotePath(path);return sftp.upload(id,path)})
  ipcMain.handle('sftp:download',(_e,id:unknown,path:unknown,name:unknown)=>{assertSessionId(id);assertRemotePath(path);if(typeof name!=='string')throw new Error('文件名无效');return sftp.download(id,path,name)})

  ipcMain.handle('snippets:list',(_e,s?:unknown)=>snippets.list(typeof s==='string'?s:''));ipcMain.handle('snippets:save',(_e,d:any)=>{if(!d?.name?.trim()||!d?.command?.trim())throw new Error('名称和命令不能为空');if(d.id)assertId(d.id);return snippets.save({...d,name:d.name.trim(),command:d.command.trim()})});ipcMain.handle('snippets:remove',(_e,id:unknown)=>{assertId(id);snippets.remove(id)})
  ipcMain.handle('forwards:list',()=>forwards.list());ipcMain.handle('forwards:save',(_e,d:PortForwardDraft)=>{assertForward(d);return forwards.save(d)});ipcMain.handle('forwards:remove',(_e,id:unknown)=>{assertId(id);tunnels.stop(id);forwards.remove(id)});ipcMain.handle('forwards:start',(_e,id:unknown)=>{assertId(id);return tunnels.start(id)});ipcMain.handle('forwards:stop',(_e,id:unknown)=>{assertId(id);tunnels.stop(id)})
  ipcMain.handle('monitor:start',(_e,id:unknown)=>{assertSessionId(id);monitor.start(id)});ipcMain.handle('monitor:stop',(_e,id:unknown)=>{assertSessionId(id);monitor.stop(id)})
  ipcMain.handle('batch:start',(_e,r:BatchRequest)=>{if(!r?.command?.trim()||r.command.length>100000)throw new Error('命令无效');if(!Array.isArray(r.connectionIds)||!r.connectionIds.length||r.connectionIds.length>100)throw new Error('目标服务器数量无效');r.connectionIds.forEach(id=>assertId(id));r.timeoutMs=Math.max(1000,Math.min(600000,Number(r.timeoutMs)||30000));r.concurrency=Math.max(1,Math.min(10,Number(r.concurrency)||3));return batch.start(r)});ipcMain.handle('batch:cancel',(_e,id:unknown)=>{if(typeof id!=='string')throw new Error('任务 ID 无效');batch.cancel(id)})
  ipcMain.handle('settings:get',()=>settings.get());ipcMain.handle('settings:set',(_e,p:Partial<AppSettings>)=>settings.set(p));ipcMain.handle('settings:clear-secrets',()=>secrets.clear())
  ipcMain.handle('known-hosts:list',()=>knownHosts.list());ipcMain.handle('known-hosts:remove',(_e,id:unknown)=>{assertId(id);knownHosts.remove(id)})
  ipcMain.handle('system:choose-private-key',async()=>{const r=await dialog.showOpenDialog({properties:['openFile'],filters:[{name:'SSH 私钥',extensions:['pem','key','ppk','*']}]});return r.canceled?null:r.filePaths[0]});ipcMain.handle('system:platform',()=>process.platform)
  return{ssh,tunnels,monitor}
}
