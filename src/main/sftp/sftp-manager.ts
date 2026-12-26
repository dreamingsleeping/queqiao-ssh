import { dialog } from 'electron'
import { basename, posix } from 'node:path'
import type { Stats } from 'ssh2'
import type { SftpEntry, SftpPage } from '@shared/types'
import type { SSHManager } from '../ssh/ssh-manager'

const call=<T>(fn:(cb:(error:Error|null|undefined,result:T)=>void)=>void)=>new Promise<T>((resolve,reject)=>fn((e,r)=>e?reject(e):resolve(r)))
const voidCall=(fn:(cb:(error?:Error|null)=>void)=>void)=>new Promise<void>((resolve,reject)=>fn(e=>e?reject(e):resolve()))
const modeString=(attrs:Stats):string=>(attrs.mode??0).toString(8).slice(-4).padStart(4,'0')

export class SftpManager{
  constructor(private ssh:SSHManager){}
  async list(sessionId:string,path:string,offset=0,limit=500):Promise<SftpPage>{const sftp=await this.ssh.getSftp(sessionId);try{const rows:any[]=await call(cb=>sftp.readdir(path,cb));const entries:SftpEntry[]=rows.filter(r=>r.filename!=='.'&&r.filename!=='..').map(r=>{const a:Stats=r.attrs;const type:SftpEntry['type']=a.isDirectory()?'directory':a.isFile()?'file':a.isSymbolicLink()?'symlink':'other';return{name:r.filename,path:posix.join(path,r.filename),size:a.size,type,permissions:modeString(a),modifiedAt:new Date(a.mtime*1000).toISOString()}}).sort((a,b)=>a.type===b.type?a.name.localeCompare(b.name):a.type==='directory'?-1:1);return{path,entries:entries.slice(offset,offset+Math.min(limit,1000)),total:entries.length,offset,limit}}finally{sftp.end()}}
  async mkdir(sessionId:string,path:string):Promise<void>{const s=await this.ssh.getSftp(sessionId);try{await voidCall(cb=>s.mkdir(path,cb))}finally{s.end()}}
  async remove(sessionId:string,path:string,directory:boolean):Promise<void>{const s=await this.ssh.getSftp(sessionId);try{await voidCall(cb=>directory?s.rmdir(path,cb):s.unlink(path,cb))}finally{s.end()}}
  async rename(sessionId:string,from:string,to:string):Promise<void>{const s=await this.ssh.getSftp(sessionId);try{await voidCall(cb=>s.rename(from,to,cb))}finally{s.end()}}
  async upload(sessionId:string,remoteDirectory:string):Promise<boolean>{const chosen=await dialog.showOpenDialog({properties:['openFile']});if(chosen.canceled||!chosen.filePaths[0])return false;const local=chosen.filePaths[0],s=await this.ssh.getSftp(sessionId);try{await voidCall(cb=>s.fastPut(local,posix.join(remoteDirectory,basename(local)),cb));return true}finally{s.end()}}
  async download(sessionId:string,remotePath:string,suggestedName:string):Promise<boolean>{const chosen=await dialog.showSaveDialog({defaultPath:suggestedName});if(chosen.canceled||!chosen.filePath)return false;const s=await this.ssh.getSftp(sessionId);try{await voidCall(cb=>s.fastGet(remotePath,chosen.filePath!,cb));return true}finally{s.end()}}
}
