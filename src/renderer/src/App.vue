<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { NConfigProvider, NDialogProvider, NMessageProvider, darkTheme, useDialog, useMessage } from 'naive-ui'
import type { HostKeyPrompt } from '@shared/types'
import { useConnectionsStore } from './stores/connections'
import { useTerminalStore } from './stores/terminals'
import ConnectionsPage from './pages/ConnectionsPage.vue'
import TerminalPage from './pages/TerminalPage.vue'
import SftpPage from './pages/SftpPage.vue'
import SnippetsPage from './pages/SnippetsPage.vue'
import ForwardsPage from './pages/ForwardsPage.vue'
import MonitorPage from './pages/MonitorPage.vue'
import BatchPage from './pages/BatchPage.vue'
import SettingsPage from './pages/SettingsPage.vue'

const page=ref('connections'),theme=ref<'light'|'dark'|'system'>('system'),systemDark=matchMedia('(prefers-color-scheme: dark)').matches
const naiveTheme=computed(()=>theme.value==='dark'||(theme.value==='system'&&systemDark)?darkTheme:null)
const nav=[['connections','连接'],['terminal','终端'],['sftp','SFTP'],['snippets','命令'],['forwards','转发'],['monitor','监控'],['batch','批量'],['settings','设置']]
const connections=useConnectionsStore(),terminals=useTerminalStore()
let offState=()=>{},offHostKey=()=>{}
onMounted(async()=>{await connections.load();theme.value=(await window.queqiao.settings.get()).theme;offState=window.queqiao.ssh.onState(terminals.applyState)})
onBeforeUnmount(()=>{offState();offHostKey()})
function openTerminal(id:number,title:string){page.value='terminal';void terminals.open(id,title)}

function EventBridge(){const dialog=useDialog(),message=useMessage();offHostKey=window.queqiao.ssh.onHostKey((p:HostKeyPrompt)=>{const severity=p.changed?'严重警告：服务器指纹已变化':'首次连接：确认服务器身份';dialog.warning({title:severity,content:()=>`${p.host}:${p.port}\n算法：${p.algorithm}\n指纹：${p.fingerprint}${p.previousFingerprint?`\n原指纹：${p.previousFingerprint}`:''}\n请通过可信渠道核对指纹。`,positiveText:p.changed?'更新并信任':'信任',negativeText:'拒绝',onPositiveClick:()=>{if(p.changed)dialog.error({title:'二次确认',content:'指纹变化可能意味着中间人攻击。确定要替换已保存的指纹吗？',positiveText:'我已核验，替换',negativeText:'取消',onPositiveClick:()=>window.queqiao.ssh.answerHostKey(p.requestId,true,true),onNegativeClick:()=>window.queqiao.ssh.answerHostKey(p.requestId,false,false)});else window.queqiao.ssh.answerHostKey(p.requestId,true,false)},onNegativeClick:()=>window.queqiao.ssh.answerHostKey(p.requestId,false,false),onClose:()=>window.queqiao.ssh.answerHostKey(p.requestId,false,false)});message.info('正在核验服务器身份')});return null as any}
</script>
<template><n-config-provider :theme="naiveTheme"><n-dialog-provider><n-message-provider><EventBridge/><div class="app-shell">
  <aside class="sidebar"><div class="brand"><span class="brand-mark">Q</span><div><strong>QueQiao</strong><small>SSH Workbench</small></div></div><nav><button v-for="n in nav" :key="n[0]" :class="{active:page===n[0]}" @click="page=n[0]"><span class="nav-dot">{{ n[1].slice(0,1) }}</span>{{ n[1] }}</button></nav><div class="sidebar-foot">v0.1.1 · local first</div></aside>
  <main class="main-content"><ConnectionsPage v-if="page==='connections'" @open-terminal="openTerminal"/><TerminalPage v-else-if="page==='terminal'"/><SftpPage v-else-if="page==='sftp'"/><SnippetsPage v-else-if="page==='snippets'"/><ForwardsPage v-else-if="page==='forwards'"/><MonitorPage v-else-if="page==='monitor'"/><BatchPage v-else-if="page==='batch'"/><SettingsPage v-else @theme-change="v=>theme=v"/></main>
</div></n-message-provider></n-dialog-provider></n-config-provider></template>
