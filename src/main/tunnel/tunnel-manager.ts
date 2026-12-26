import { createServer, type Server } from 'node:net'
import { EventEmitter } from 'node:events'
import type { ConnectionRepository, ForwardRepository } from '../database/repositories'
import type { SSHManager } from '../ssh/ssh-manager'

interface RunningForward{server:Server;sessionId:string}
export class TunnelManager extends EventEmitter{
  private running=new Map<number,RunningForward>()
  constructor(private forwards:ForwardRepository,private connections:ConnectionRepository,private ssh:SSHManager){super();ssh.on('closed',(sessionId:string)=>{for(const [id,item] of this.running)if(item.sessionId===sessionId)this.stop(id)})}
  async start(id:number):Promise<void>{if(this.running.has(id))return;const f=this.forwards.get(id);if(!f)throw new Error('转发配置不存在');if(!this.connections.get(f.connectionId))throw new Error('连接不存在');this.emitStatus(id,'starting');let sessionId='';try{sessionId=await this.ssh.connect(f.connectionId);const client=this.ssh.getClient(sessionId);const server=createServer(socket=>client.forwardOut(socket.localAddress??f.localHost,socket.localPort??0,f.remoteHost,f.remotePort,(error,stream)=>{if(error){socket.destroy(error);return}socket.pipe(stream).pipe(socket)}));await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(f.localPort,f.localHost,()=>{server.removeListener('error',reject);resolve()})});server.on('error',e=>this.emitStatus(id,'error',e.message));this.running.set(id,{server,sessionId});this.emitStatus(id,'running')}catch(e){if(sessionId)this.ssh.disconnect(sessionId);this.emitStatus(id,'error',(e as Error).message);throw e}}
  stop(id:number):void{const item=this.running.get(id);if(!item)return;item.server.close();this.ssh.disconnect(item.sessionId);this.running.delete(id);this.emitStatus(id,'stopped')}
  stopAll():void{for(const id of [...this.running.keys()])this.stop(id)}
  private emitStatus(forwardId:number,status:'stopped'|'starting'|'running'|'error',error?:string):void{this.emit('status',{forwardId,status,error})}
}
