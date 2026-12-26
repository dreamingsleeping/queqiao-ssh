import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'
import type { BatchRequest, BatchTargetResult } from '@shared/types'
import type { ConnectionRepository } from '../database/repositories'
import type { SSHManager } from '../ssh/ssh-manager'

export class BatchManager extends EventEmitter{
  private cancelled=new Set<string>();private activeSessions=new Map<string,Set<string>>();constructor(private connections:ConnectionRepository,private ssh:SSHManager) {super()}
  start(request:BatchRequest):string{const jobId=randomUUID();this.activeSessions.set(jobId,new Set());void this.run(jobId,request);return jobId}cancel(id:string):void{this.cancelled.add(id);for(const sessionId of this.activeSessions.get(id)??[])this.ssh.disconnect(sessionId)}
  private async run(jobId:string,r:BatchRequest):Promise<void>{const queue=[...r.connectionIds];const workers=Array.from({length:Math.max(1,Math.min(r.concurrency,10,queue.length))},async()=>{while(queue.length){const connectionId=queue.shift()!;const c=this.connections.get(connectionId);if(!c)continue;if(this.cancelled.has(jobId)){this.emitResult(jobId,{connectionId,name:c.name,status:'cancelled',stdout:'',stderr:''});continue}this.emitResult(jobId,{connectionId,name:c.name,status:'running',stdout:'',stderr:''});let sessionId='';try{sessionId=await this.ssh.connect(connectionId);this.activeSessions.get(jobId)?.add(sessionId);if(this.cancelled.has(jobId))throw new Error('任务已取消');const out=await this.ssh.exec(sessionId,r.command,r.timeoutMs);this.emitResult(jobId,{connectionId,name:c.name,status:out.code===0?'success':'error',stdout:out.stdout,stderr:out.stderr,error:out.code===0?undefined:`退出码 ${out.code}`})}catch(e){this.emitResult(jobId,{connectionId,name:c.name,status:this.cancelled.has(jobId)?'cancelled':'error',stdout:'',stderr:'',error:(e as Error).message})}finally{if(sessionId){this.activeSessions.get(jobId)?.delete(sessionId);this.ssh.disconnect(sessionId)}}}});await Promise.all(workers);this.cancelled.delete(jobId);this.activeSessions.delete(jobId)}
  private emitResult(jobId:string,result:BatchTargetResult):void{this.emit('result',jobId,result)}
}
