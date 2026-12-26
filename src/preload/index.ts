import { contextBridge, ipcRenderer } from 'electron'
import type { QueQiaoApi } from '@shared/types'
import { channels } from '@shared/types'

const subscribe=(channel:string,callback:(...args:any[])=>void):(()=>void)=>{const listener=(_event:Electron.IpcRendererEvent,...args:any[])=>callback(...args);ipcRenderer.on(channel,listener);return()=>ipcRenderer.removeListener(channel,listener)}
const api:QueQiaoApi={
  connections:{list:(s,g)=>ipcRenderer.invoke('connections:list',s,g),save:d=>ipcRenderer.invoke('connections:save',d),remove:id=>ipcRenderer.invoke('connections:remove',id),duplicate:id=>ipcRenderer.invoke('connections:duplicate',id),groups:()=>ipcRenderer.invoke('connections:groups'),saveGroup:i=>ipcRenderer.invoke('connections:save-group',i)},
  ssh:{connect:r=>ipcRenderer.invoke('ssh:connect',r),disconnect:id=>ipcRenderer.invoke('ssh:disconnect',id),write:(id,d)=>ipcRenderer.send('ssh:write',id,d),resize:(id,c,r)=>ipcRenderer.send('ssh:resize',id,c,r),onData:c=>subscribe(channels.terminalData,c),onState:c=>subscribe(channels.sessionState,c),onHostKey:c=>subscribe(channels.hostKeyPrompt,c),answerHostKey:(id,t,r)=>ipcRenderer.send('ssh:host-key-answer',id,t,r)},
  sftp:{list:(id,p,o,l)=>ipcRenderer.invoke('sftp:list',id,p,o,l),mkdir:(id,p)=>ipcRenderer.invoke('sftp:mkdir',id,p),remove:(id,p,d)=>ipcRenderer.invoke('sftp:remove',id,p,d),rename:(id,f,t)=>ipcRenderer.invoke('sftp:rename',id,f,t),upload:(id,p)=>ipcRenderer.invoke('sftp:upload',id,p),download:(id,p,n)=>ipcRenderer.invoke('sftp:download',id,p,n)},
  snippets:{list:s=>ipcRenderer.invoke('snippets:list',s),save:d=>ipcRenderer.invoke('snippets:save',d),remove:id=>ipcRenderer.invoke('snippets:remove',id)},
  forwards:{list:()=>ipcRenderer.invoke('forwards:list'),save:d=>ipcRenderer.invoke('forwards:save',d),remove:id=>ipcRenderer.invoke('forwards:remove',id),start:id=>ipcRenderer.invoke('forwards:start',id),stop:id=>ipcRenderer.invoke('forwards:stop',id),onStatus:c=>subscribe(channels.forwardStatus,c)},
  monitor:{start:id=>ipcRenderer.invoke('monitor:start',id),stop:id=>ipcRenderer.invoke('monitor:stop',id),onData:c=>subscribe(channels.monitorData,c)},
  batch:{start:r=>ipcRenderer.invoke('batch:start',r),cancel:id=>ipcRenderer.invoke('batch:cancel',id),onResult:c=>subscribe(channels.batchResult,c)},
  settings:{get:()=>ipcRenderer.invoke('settings:get'),set:s=>ipcRenderer.invoke('settings:set',s),clearSecrets:()=>ipcRenderer.invoke('settings:clear-secrets')},knownHosts:{list:()=>ipcRenderer.invoke('known-hosts:list'),remove:id=>ipcRenderer.invoke('known-hosts:remove',id)},system:{choosePrivateKey:()=>ipcRenderer.invoke('system:choose-private-key'),platform:()=>ipcRenderer.invoke('system:platform')}
}
contextBridge.exposeInMainWorld('queqiao',api)
