import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { SessionEvent, TerminalTab } from '@shared/types'

export const useTerminalStore=defineStore('terminals',()=>{
  const tabs=ref<TerminalTab[]>([]),activeTabId=ref<string|null>(null)
  const activeTab=computed(()=>tabs.value.find(t=>t.tabId===activeTabId.value)??null)
  async function open(connectionId:number,title:string):Promise<void>{const tabId=crypto.randomUUID();const tab:TerminalTab={tabId,sessionId:'',title,connectionId,status:'connecting'};tabs.value.push(tab);activeTabId.value=tabId;try{tab.sessionId=await window.queqiao.ssh.connect({connectionId,cols:100,rows:30});tab.status='connected'}catch(e){tab.status='error';tab.error=(e as Error).message}}
  async function close(tabId:string):Promise<void>{const index=tabs.value.findIndex(t=>t.tabId===tabId);if(index<0)return;const tab=tabs.value[index];if(tab.sessionId)await window.queqiao.ssh.disconnect(tab.sessionId).catch(()=>{});tabs.value.splice(index,1);if(activeTabId.value===tabId)activeTabId.value=tabs.value[Math.max(0,index-1)]?.tabId??null}
  function applyState(e:SessionEvent):void{const tab=tabs.value.find(t=>t.sessionId===e.sessionId);if(tab){tab.status=e.status;tab.error=e.error}}
  function sendToActive(data:string):void{if(activeTab.value?.status==='connected')window.queqiao.ssh.write(activeTab.value.sessionId,data)}
  return{tabs,activeTabId,activeTab,open,close,applyState,sendToActive}
})
