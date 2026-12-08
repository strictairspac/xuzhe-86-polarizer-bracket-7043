import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { axisDistance, buildEntry, isAxisBlocker } from '../domain/axes'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import type { AxisPick, Item, Parameters, Role, Snapshot, State } from './types'

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator' }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      const existing = current.items.find(row => row.id === item.id)
      const readingsChanged = existing && (existing.values.axisA !== item.values.axisA || existing.values.axisB !== item.values.axisB)
      const saved = readingsChanged ? { ...item, decision: undefined } : item
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(row => row.id === item.id ? saved : row) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    decide(id: string, pick: AxisPick, note: string, tolerance: number) {
      if (current.role !== 'reviewer') return '请切换到复核员裁决轴读数。'
      const item = current.items.find(row => row.id === id)
      if (!item) return '这条记录已经不存在。'
      const entry = buildEntry(item, tolerance)
      if (entry.status === 'invalid') return '两次偏振轴读数无效，请先由录入员修订记录。'
      if (entry.difference <= entry.tolerance) return '两次读数在夹具容差内，无需裁决。'
      if (pick !== 'hold' && !note.trim()) return '采信单次读数时请填写裁决依据。'
      const decision = {
        pick, note: note.trim(), by: '复核员', at: new Date().toISOString(),
        axisA: entry.axisA, axisB: entry.axisB,
      }
      return commit({ ...current, items: current.items.map(row => row.id === id ? { ...row, decision } : row) })
    },
    clearDecision(id: string) {
      if (current.role !== 'reviewer') return '请切换到复核员撤销裁决。'
      const item = current.items.find(row => row.id === id)
      if (!item) return '这条记录已经不存在。'
      if (!item.decision) return ''
      return commit({ ...current, items: current.items.map(row => row.id === id ? { ...row, decision: undefined } : row) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const blockers = run.result.entries.filter(isAxisBlocker)
      if (blockers.length) {
        const names = blockers.map(entry => `${entry.name}（${entry.axisA}° / ${entry.axisB}°，相距 ${axisDistance(entry.axisA, entry.axisB)}°）`).join('、')
        return `以下样件两次轴读数超出容差且尚未裁决：${names}。请先由复核员采信一次读数或暂缓样件，重新演算后再签发。`
      }
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
