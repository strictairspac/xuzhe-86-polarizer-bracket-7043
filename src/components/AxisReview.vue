<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AxisEntry, AxisPick, Item } from '../core/types'
import { buildEntry, defaultTolerance, formatAngle } from '../domain/axes'
import { useWorkspace, workspace } from '../store'

const props = defineProps<{ items: Item[]; tolerance?: number }>()
const app = useWorkspace()
const picks = ref<Record<string, AxisPick>>({})
const notes = ref<Record<string, string>>({})
const errors = ref<Record<string, string>>({})

const limit = computed(() => props.tolerance ?? defaultTolerance)
const statusLabels: Record<AxisEntry['status'], string> = {
  auto: '容差内', picked: '已采信', held: '已暂缓', unresolved: '待裁决', invalid: '读数无效',
}
const rows = computed(() => props.items.map(item => {
  const entry = buildEntry(item, limit.value)
  return {
    item, entry, label: statusLabels[entry.status],
    decidable: entry.status === 'unresolved' || entry.status === 'picked' || entry.status === 'held',
    invalid: entry.status === 'invalid',
  }
}))
function pickOf(item: Item): AxisPick {
  return picks.value[item.id] ?? (item.decision?.pick ?? 'a')
}
function noteOf(item: Item) {
  return notes.value[item.id] ?? ''
}
function submit(item: Item) {
  errors.value[item.id] = workspace.decide(item.id, pickOf(item), noteOf(item), limit.value)
}
function undo(item: Item) { errors.value[item.id] = workspace.clearDecision(item.id) }
</script>

<template>
  <section class="panel axis-review">
    <h2>两次轴读数与工作轴</h2>
    <p>每件样件保留两次原始读数。相距不超过 {{ formatAngle(limit) }} 时按无向轴圆周均值合并；超出容差须由复核员采信一次读数或暂缓该样件。暂缓样件不参与共同取档，裁决随原始读数一并保存并进入导出凭证。</p>
    <p v-if="app.state.role !== 'reviewer'" class="muted">切换到复核员后可裁决超容差读数。</p>
    <div class="table-scroll"><table aria-label="样件两次轴读数与工作轴">
      <thead><tr><th scope="col">样件</th><th scope="col">测次 A</th><th scope="col">测次 B</th><th scope="col">无向轴距</th>
        <th scope="col">工作轴</th><th scope="col">状态</th><th scope="col">裁决</th><th scope="col">依据说明</th><th scope="col">操作</th></tr></thead>
      <tbody><tr v-for="row in rows" :key="row.item.id" :data-entry="row.item.id">
        <th scope="row">{{ row.item.name }}</th>
        <td>{{ formatAngle(row.entry.axisA) }}</td><td>{{ formatAngle(row.entry.axisB) }}</td>
        <td>{{ formatAngle(row.entry.difference) }}</td>
        <td>{{ row.entry.workingAxis === null ? '未定' : formatAngle(row.entry.workingAxis) }}</td>
        <td>{{ row.label }}</td>
        <template v-if="!row.decidable">
          <td colspan="2" class="muted">{{ row.invalid ? '读数需修订' : '容差内自动合并，无需裁决' }}</td>
        </template>
        <template v-else>
          <td><select :value="pickOf(row.item)" :name="'pick-' + row.item.id" :disabled="app.state.role !== 'reviewer'" @change="picks[row.item.id] = ($event.target as HTMLSelectElement).value as AxisPick">
            <option value="a">采测次 A</option><option value="b">采测次 B</option><option value="hold">暂缓样件</option>
          </select></td>
          <td><input :value="noteOf(row.item)" :name="'note-' + row.item.id" placeholder="采信依据" :disabled="app.state.role !== 'reviewer'" @input="notes[row.item.id] = ($event.target as HTMLInputElement).value" /></td>
        </template>
        <td class="axis-actions">
          <template v-if="row.decidable">
            <AppButton class="small-button" :disabled="app.state.role !== 'reviewer'" @click="submit(row.item)">保存裁决</AppButton>
            <AppButton v-if="row.item.decision" class="small-button" :disabled="app.state.role !== 'reviewer'" @click="undo(row.item)">撤销</AppButton>
          </template>
          <small v-if="errors[row.item.id]" class="feedback" role="alert">{{ errors[row.item.id] }}</small>
        </td>
      </tr></tbody>
    </table></div>
    <ul class="basis-list">
      <li v-for="row in rows" :key="'basis-' + row.item.id"><strong>{{ row.item.name }}</strong>：{{ row.entry.basis }}</li>
    </ul>
  </section>
</template>
