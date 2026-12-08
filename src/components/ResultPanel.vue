<script setup lang="ts">
import type { Result } from '../core/types'
import { formatAngle } from '../domain/axes'
import PlotPanel from './PlotPanel.vue'
import MetricsStrip from './MetricsStrip.vue'
defineProps<{ result: Result }>()
</script>

<template>
  <div class="result-stack" data-testid="result">
    <section class="panel"><h2>{{ result.headline }}</h2><p>{{ result.summary }}</p><MetricsStrip :metrics="result.metrics" /></section>
    <section class="panel"><PlotPanel :plot="result.plot" />
      <ul class="findings"><li v-for="finding in result.findings" :key="finding.id">
        <div><h3>{{ finding.title }}</h3><p>{{ finding.detail }}</p></div><StatusPill :tone="finding.tone">{{ finding.value }}</StatusPill>
      </li></ul>
    </section>
    <section v-if="result.entries.length" class="panel">
      <h2>本次采用的工作轴</h2>
      <p>每件样件只取一条工作轴；两次原始读数与依据共同保留，导出凭证时随记录一并输出。</p>
      <div class="table-scroll"><table aria-label="工作轴与原始读数">
        <thead><tr><th scope="col">样件</th><th scope="col">测次 A</th><th scope="col">测次 B</th><th scope="col">无向轴距</th>
          <th scope="col">工作轴</th><th scope="col">状态</th><th scope="col">依据</th></tr></thead>
        <tbody><tr v-for="entry in result.entries" :key="entry.id">
          <th scope="row">{{ entry.name }}</th>
          <td>{{ formatAngle(entry.axisA) }}</td><td>{{ formatAngle(entry.axisB) }}</td>
          <td>{{ formatAngle(entry.difference) }}</td>
          <td>{{ entry.workingAxis === null ? '未定' : formatAngle(entry.workingAxis) }}</td>
          <td>{{ { auto: '容差内', picked: '已采信', held: '已暂缓', unresolved: '待裁决', invalid: '读数无效' }[entry.status] }}</td>
          <td class="basis-cell">{{ entry.basis }}</td>
        </tr></tbody>
      </table></div>
    </section>
  </div>
</template>
