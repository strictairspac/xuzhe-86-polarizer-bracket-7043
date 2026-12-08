import type { AxisEntry, Finding, Item, Parameters, PlotBlock, PlotPath, Result } from '../core/types'
import { axisDistance, buildEntry, defaultTolerance, formatAngle, isAxisBlocker } from './axes'

type Sample = { item: Item; entry: AxisEntry; axis: number; glare: number; diffuse: number; leak: number; pass: number }
type Frame = { angle: number; glareWorst: number; exposure: number; passed: boolean; rows: { sample: Sample; ratio: number; ev: number }[] }
const epsilon = 1e-8

function model(samples: Sample[], angle: number, glareLimit: number, evLimit: number): Frame {
  const rows = samples.map(sample => {
    const alignment = Math.cos(axisDistance(angle, sample.axis) * Math.PI / 180) ** 2
    const reflection = sample.glare * (sample.leak + (1 - sample.leak) * alignment)
    return { sample, ratio: 100 * reflection / (sample.diffuse * sample.pass), ev: -Math.log2(sample.pass) }
  })
  const glareWorst = rows.length ? Math.max(...rows.map(row => row.ratio)) : 0
  const exposure = rows.length ? Math.max(...rows.map(row => row.ev)) : 0
  const passed = rows.length > 0 && glareWorst <= glareLimit + epsilon && exposure <= evLimit + epsilon
  return { angle, glareWorst, exposure, passed, rows }
}

function responseChart(samples: Sample[], chosen: Frame, glareLimit: number): Result['plot']['layout'] {
  const series = Array.from({ length: 181 }, (_, index) => model(samples, index, glareLimit, Infinity).glareWorst)
  const max = Math.max(1, glareLimit, ...series)
  const y = (value: number) => 100 - 88 * value / max
  const path: PlotPath = { points: series.map((value, angle) => [angle, y(value)]), tone: 'good' }
  const blocks: PlotBlock[] = [{ x: Math.min(179, chosen.angle), y: 0, width: 1, height: 100, tone: chosen.passed ? 'good' : 'warn' }]
  return { width: 180, height: 100, blocks, paths: [path, { points: [[0, y(glareLimit)], [180, y(glareLimit)]], tone: 'warn' }] }
}

function axisFinding(entry: AxisEntry): Finding {
  const tone = entry.status === 'unresolved' || entry.status === 'invalid' ? 'warn' : entry.status === 'held' ? 'neutral' : 'good'
  return {
    id: 'axis:' + entry.id, title: entry.name + ' 偏振轴',
    value: `${formatAngle(entry.axisA)} / ${formatAngle(entry.axisB)}`,
    detail: [entry.basis, entry.workingAxis === null ? '工作轴：未确定。' : `工作轴：${formatAngle(entry.workingAxis)}。`].join(' '),
    tone,
  }
}

export function evaluate(items: Item[], p: Parameters): Result {
  const start = Number(p.start)
  const end = Number(p.end)
  const step = Number(p.step)
  const glareLimit = Number(p.glareLimit)
  const evLimit = Number(p.evLimit)
  const tolerance = defaultTolerance
  const plot: Result['plot'] = { title: '扫描角与最差样件的残余反光', unit: '%', variant: 'line', marks: [] }
  const empty = (entries: AxisEntry[] = []): Result => ({ headline: '请核对选档范围', summary: '扫描角介于 0–180°、步长至少为 1°，反光门槛为正且曝光预算非负。', metrics: [], findings: [], plot, entries, axisTolerance: tolerance })

  if (!(Number.isFinite(start + end + step + glareLimit + evLimit) && start >= 0 && start <= end && end <= 180
    && step > 0 && step >= 1 && glareLimit > 0 && evLimit >= 0)) return empty()

  const entries = items.map(item => buildEntry(item, tolerance))
  const issues: Finding[] = []
  const samples: Sample[] = []
  for (const entry of entries) {
    if (entry.workingAxis === null) continue
    const sample = {
      item: { id: entry.id, name: entry.name, group: entry.group, values: entry.values, note: '' }, entry,
      axis: entry.workingAxis, glare: Number(entry.values.glare), diffuse: Number(entry.values.diffuse),
      leak: Number(entry.values.leak) / 100, pass: Number(entry.values.pass) / 100,
    }
    if (!(Number.isFinite(sample.axis + sample.glare + sample.diffuse + sample.leak + sample.pass)
      && sample.glare >= 0 && sample.diffuse > 0 && sample.leak >= 0 && sample.leak <= 1 && sample.pass > 0 && sample.pass <= 1)) {
      issues.push({ id: entry.id, title: entry.name, detail: '反光可为零，漫反射须为正，漏光底和滤镜通过率需有效。', value: '测项待复核', tone: 'warn' })
    } else samples.push(sample)
  }

  const blocked = entries.filter(isAxisBlocker)
  const held = entries.filter(entry => entry.status === 'held')
  const axisIssues = entries.filter(entry => isAxisBlocker(entry) || entry.status === 'held').map(axisFinding)
  if (!samples.length) {
    return {
      headline: blocked.length ? '仍有样件待轴裁决' : '等待有效样件',
      summary: blocked.length ? '先由复核员裁决超容差的两次轴读数，再进行共同取档。' : '填写两次偏振轴、两种线性反射测值与滤镜通过率。',
      metrics: [], findings: [...axisIssues, ...issues], plot, entries, axisTolerance: tolerance,
    }
  }

  const angles = []
  for (let angle = start; angle <= end + epsilon; angle += step) angles.push(angle)
  if (Math.abs((angles.at(-1) ?? start) - end) > epsilon) angles.push(end)
  const candidates = angles.map(angle => model(samples, angle, glareLimit, evLimit))
  const ordered = [...candidates].sort((a, b) => Number(b.passed) - Number(a.passed) || a.glareWorst - b.glareWorst || a.angle - b.angle)
  const winner = ordered[0]
  if (!winner) return { ...empty(entries), headline: '当前没有候选角', summary: '请回查扫描范围。', findings: [...axisIssues, ...issues] }

  const headline = blocked.length
    ? '仍有样件待轴裁决，暂不能签发'
    : !winner.passed
      ? '当前候选角无法全部通过'
      : held.length
        ? '共同档位已选，暂缓样件待补拍'
        : `共同取档 ${winner.angle}°`
  return {
    headline,
    summary: `本轮检查 ${candidates.length} 个角度，以 ${winner.angle}° 的各样件结果交接。每件样件只使用一条可解释工作轴；光线强度按模型估计，横轴为 0–180°；曲线表示最差样件的反光占比，警示线为门槛。`,
    metrics: [
      { label: '采用角', value: `${winner.angle}°`, detail: winner.passed ? '两个门槛都满足' : '反光占比最低的备选' },
      { label: '最大残余反光', value: `${winner.glareWorst.toFixed(2)}%`, detail: `允许至多 ${glareLimit}%` },
      { label: '最大曝光补偿', value: `${winner.exposure.toFixed(2)} EV`, detail: `预算 ${evLimit} EV` },
      { label: '工作轴样件', value: `${samples.length} 件`, detail: `${entries.length} 件中 ${held.length} 件暂缓、${blocked.length} 件待裁决` },
    ],
    findings: [...axisIssues, ...winner.rows.map(({ sample, ratio, ev }): Finding => ({
      id: sample.item.id, title: sample.item.name, value: `${ratio.toFixed(2)}%`,
      detail: `工作轴 ${formatAngle(sample.axis)}；灰卡通过率 ${(sample.pass * 100).toFixed(1)}%，预计 +${ev.toFixed(2)} EV。${ratio > glareLimit ? '反光超门槛。' : ''}${ev > evLimit ? '曝光超预算。' : ''}`,
      tone: ratio <= glareLimit + epsilon && ev <= evLimit + epsilon ? 'good' : 'warn',
    })), ...issues],
    plot: { ...plot, marks: candidates.map(frame => ({ label: frame.angle + '°', value: frame.glareWorst, limit: glareLimit })), layout: responseChart(samples, winner, glareLimit) },
    entries, axisTolerance: tolerance,
  }
}
