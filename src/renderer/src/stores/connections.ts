import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Connection, ConnectionDraft, ConnectionGroup } from '@shared/types'
import { toIpcPayload } from '../utils/ipc-payload'

export const useConnectionsStore=defineStore('connections',()=>{
  const items=ref<Connection[]>([]),groups=ref<ConnectionGroup[]>([]),loading=ref(false),search=ref(''),groupId=ref<number|null|undefined>(undefined)
  async function load():Promise<void>{loading.value=true;try{[items.value,groups.value]=await Promise.all([window.queqiao.connections.list(search.value,groupId.value),window.queqiao.connections.groups()])}finally{loading.value=false}}
  async function save(d:ConnectionDraft):Promise<Connection>{const c=await window.queqiao.connections.save(toIpcPayload(d));await load();return c}
  async function remove(id:number):Promise<void>{await window.queqiao.connections.remove(id);await load()}
  async function duplicate(id:number):Promise<void>{await window.queqiao.connections.duplicate(id);await load()}
  return{items,groups,loading,search,groupId,load,save,remove,duplicate}
})
