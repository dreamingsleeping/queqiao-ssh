<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import type { TerminalTab } from '@shared/types'

const props = defineProps<{ tab: TerminalTab }>()
const root = ref<HTMLElement | null>(null)
let terminal: Terminal | undefined
let fit: FitAddon | undefined
let observer: ResizeObserver | undefined
let off = () => {}
let inputDispose: { dispose(): void } | undefined
let selectionDispose: { dispose(): void } | undefined
let resizeTimer: number | undefined
let contextMenuHandler: ((event: MouseEvent) => void) | undefined

onMounted(async () => {
  const settings = await window.queqiao.settings.get()
  terminal = new Terminal({
    cursorBlink: true,
    cursorStyle: settings.cursorStyle,
    convertEol: false,
    fontFamily: settings.terminalFont,
    fontSize: settings.terminalFontSize,
    lineHeight: settings.terminalLineHeight,
    theme: { background: '#0b1117', foreground: '#d8e2ea', cursor: '#45d2ba', selectionBackground: '#285f67' }
  })
  fit = new FitAddon()
  terminal.loadAddon(fit)
  terminal.open(root.value!)
  fit.fit()
  terminal.focus()
  inputDispose = terminal.onData(data => window.queqiao.ssh.write(props.tab.sessionId, data))
  if (settings.selectionCopy) selectionDispose = terminal.onSelectionChange(() => { const text = terminal?.getSelection(); if (text) void navigator.clipboard.writeText(text) })
  if (settings.rightClickPaste) {
    contextMenuHandler = event => { event.preventDefault(); void navigator.clipboard.readText().then(text => { if (text) window.queqiao.ssh.write(props.tab.sessionId, text) }) }
    root.value!.addEventListener('contextmenu', contextMenuHandler)
  }
  off = window.queqiao.ssh.onData((id, data) => { if (id === props.tab.sessionId) terminal?.write(data) })
  observer = new ResizeObserver(() => {
    clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => { fit?.fit(); if (terminal) window.queqiao.ssh.resize(props.tab.sessionId, terminal.cols, terminal.rows) }, 80)
  })
  observer.observe(root.value!)
})

onBeforeUnmount(() => {
  clearTimeout(resizeTimer); observer?.disconnect(); off(); inputDispose?.dispose(); selectionDispose?.dispose()
  if (contextMenuHandler && root.value) root.value.removeEventListener('contextmenu', contextMenuHandler)
  terminal?.dispose()
})
</script>

<template><div ref="root" class="terminal-host" @click="terminal?.focus()" /></template>
<style scoped>.terminal-host{width:100%;height:100%;background:#0b1117;padding:8px}.terminal-host :deep(.xterm){height:100%}</style>
