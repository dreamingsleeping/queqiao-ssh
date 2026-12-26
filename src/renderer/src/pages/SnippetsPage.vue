<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useMessage } from 'naive-ui'
import type { CommandSnippet, CommandSnippetDraft } from '@shared/types'
import { useTerminalStore } from '../stores/terminals'
import { toIpcPayload } from '../utils/ipc-payload'

const terminals = useTerminalStore()
const message = useMessage()
const items = ref<CommandSnippet[]>([])
const search = ref('')
const editing = ref(false)
const form = reactive<CommandSnippetDraft>({ name: '', command: '', description: null, groupName: null })

async function load() { items.value = await window.queqiao.snippets.list(search.value) }
function edit(item?: CommandSnippet) {
  Object.assign(form, item ?? { id: undefined, name: '', command: '', description: null, groupName: null })
  editing.value = true
}
async function save() { await window.queqiao.snippets.save(toIpcPayload(form)); editing.value = false; await load() }
async function remove(id: number) { await window.queqiao.snippets.remove(id); await load() }
function expand(command: string) {
  return command.replaceAll('{{host}}', terminals.activeTab?.title ?? '').replaceAll('{{username}}', '').replaceAll('{{date}}', new Date().toISOString().slice(0, 10))
}
function send(item: CommandSnippet, run = false) {
  if (!terminals.activeTab) return message.warning('请先选择活动终端')
  terminals.sendToActive(expand(item.command) + (run ? '\r' : ''))
  message.success(run ? '命令已执行' : '命令已发送')
}
async function copy(command: string) { await navigator.clipboard.writeText(command); message.success('已复制') }
onMounted(load)
</script>

<template>
  <section class="page">
    <header class="page-head">
      <div><h1>命令片段</h1><p class="muted">支持 host、username、date 变量占位符</p></div>
      <button class="button primary" @click="edit()">＋ 新建</button>
    </header>
    <div class="toolbar">
      <input v-model="search" class="search" placeholder="搜索命令" @input="load">
      <span class="muted">发送目标：{{ terminals.activeTab?.title ?? '无活动终端' }}</span>
    </div>
    <div class="snippet-grid">
      <article v-for="item in items" :key="item.id" class="panel snippet">
        <small>{{ item.groupName || '未分类' }}</small><h3>{{ item.name }}</h3><pre>{{ item.command }}</pre><p>{{ item.description }}</p>
        <div class="toolbar">
          <button class="button primary" @click="send(item, true)">执行</button><button class="button" @click="send(item)">发送</button><button class="button" @click="copy(item.command)">复制</button><button class="button" @click="edit(item)">编辑</button><button class="button danger" @click="remove(item.id)">删除</button>
        </div>
      </article>
    </div>
    <div v-if="editing" class="modal"><div class="panel modal-card">
      <h2>{{ form.id ? '编辑' : '新建' }}命令</h2>
      <div class="grid"><div class="field"><label>名称</label><input v-model="form.name"></div><div class="field"><label>分类</label><input v-model="form.groupName"></div><div class="field"><label>命令</label><textarea v-model="form.command" rows="7"></textarea></div><div class="field"><label>说明</label><textarea v-model="form.description"></textarea></div></div>
      <div class="toolbar"><button class="button primary" @click="save">保存</button><button class="button" @click="editing = false">取消</button></div>
    </div></div>
  </section>
</template>

<style scoped>.snippet-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:12px;margin-top:15px}.snippet{padding:15px}.snippet h3{margin:4px 0}.snippet pre{white-space:pre-wrap;background:#0f1820;color:#cce3dd;padding:10px;border-radius:7px;min-height:60px}.modal{position:fixed;inset:0;background:#0008;display:grid;place-items:center;z-index:20}.modal-card{width:520px;padding:20px}.modal-card .toolbar{margin-top:15px}</style>
