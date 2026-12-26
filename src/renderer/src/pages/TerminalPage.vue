<script setup lang="ts">
import { useTerminalStore } from '../stores/terminals'
import TerminalPane from '../components/TerminalPane.vue'

const store = useTerminalStore()
</script>

<template>
  <section class="terminal-page">
    <div class="tabbar">
      <button
        v-for="tab in store.tabs"
        :key="tab.tabId"
        :class="{ active: store.activeTabId === tab.tabId }"
        @click="store.activeTabId = tab.tabId"
      >
        <span :class="['status', tab.status]" />
        {{ tab.title }}
        <em @click.stop="store.close(tab.tabId)">x</em>
      </button>
    </div>
    <div class="terminal-body">
      <template v-for="tab in store.tabs" :key="tab.tabId">
        <TerminalPane
          v-if="tab.sessionId && tab.status !== 'error'"
          v-show="store.activeTabId === tab.tabId"
          :tab="tab"
        />
        <div v-else-if="store.activeTabId === tab.tabId" class="empty">
          <div>
            <strong>{{ tab.status === 'connecting' ? 'Connecting securely...' : 'Connection failed' }}</strong>
            <p>{{ tab.error }}</p>
          </div>
        </div>
      </template>
      <div v-if="!store.tabs.length" class="empty">
        <div><strong>No open terminals</strong><p>Double-click a connection to begin.</p></div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.terminal-page{height:100%;display:flex;flex-direction:column;background:#0b1117}.tabbar{height:42px;background:#111b24;display:flex;align-items:end;padding:0 8px;overflow-x:auto}.tabbar button{height:35px;min-width:135px;max-width:220px;border:0;background:transparent;color:#91a3b2;border-radius:8px 8px 0 0;padding:0 10px;display:flex;align-items:center;gap:7px;cursor:pointer}.tabbar button.active{background:#0b1117;color:#e5edf3}.tabbar em{font-style:normal;margin-left:auto;font-size:17px}.terminal-body{flex:1;min-height:0;position:relative}.terminal-body>*{position:absolute;inset:0}.empty{color:#8393a2}
</style>
