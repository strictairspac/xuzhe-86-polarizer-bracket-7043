<script setup lang="ts">
import { computed } from 'vue'
import type { AxisEntry, Item } from '../core/types'
import { buildEntry, defaultTolerance, formatAngle } from '../domain/axes'
import { fields } from '../domain/records'

const props = defineProps<{ items: Item[]; editable?: boolean }>()
defineEmits<{ edit: [item: Item] }>()

const statusLabels: Record<AxisEntry['status'], string> = {
  auto: '容差内合并', picked: '复核采信单次', held: '复核暂缓', unresolved: '待裁决', invalid: '读数无效',
}
const statusTones: Record<AxisEntry['status'], 'good' | 'warn' | 'neutral'> = {
  auto: 'good', picked: 'good', held: 'neutral', unresolved: 'warn', invalid: 'warn',
}

const rows = computed(() => props.items.map(item => {
  const entry = buildEntry(item, defaultTolerance)
  return { item, entry, label: statusLabels[entry.status], tone: statusTones[entry.status] }
}))

function fieldLabel(key: string) { return fields.find(field => field.key === key)?.label ?? key }
</script>

<template>
  <div v-if="!rows.length" class="empty">没有符合条件的记录。请调整搜索或分组。</div>
  <div v-else class="table-scroll"><table aria-label="样件两次轴读数">
    <thead><tr><th scope="col">记录名称</th><th scope="col">分组</th>
      <th scope="col">{{ fieldLabel('axisA') }} <small>°</small></th>
      <th scope="col">{{ fieldLabel('axisB') }} <small>°</small></th>
      <th scope="col">无向轴距 <small>°</small></th>
      <th scope="col">工作轴 <small>°</small></th>
      <th scope="col">状态</th><th scope="col">依据</th><th scope="col">备注</th>
      <th v-if="editable" scope="col">操作</th>
    </tr></thead>
    <tbody><tr v-for="row in rows" :key="row.item.id"><th scope="row">{{ row.item.name }}</th><td>{{ row.item.group }}</td>
      <td>{{ formatAngle(row.entry.axisA) }}</td><td>{{ formatAngle(row.entry.axisB) }}</td>
      <td>{{ formatAngle(row.entry.difference) }}</td>
      <td>{{ row.entry.workingAxis === null ? '未定' : formatAngle(row.entry.workingAxis) }}</td>
      <td><StatusPill :tone="row.tone">{{ row.label }}</StatusPill></td>
      <td class="basis-cell">{{ row.entry.basis }}</td>
      <td>{{ row.item.note || '—' }}</td>
      <td v-if="editable"><AppButton class="small-button" :aria-label="'编辑 ' + row.item.name" @click="$emit('edit', row.item)">编辑</AppButton></td>
    </tr></tbody>
  </table></div>
</template>
