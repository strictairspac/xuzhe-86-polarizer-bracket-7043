import type { AxisDecision, AxisEntry, Item } from '../core/types'

const epsilon = 1e-9
export const defaultTolerance = 20

export function wrapAxis(value: number) {
  return ((value % 180) + 180) % 180
}

/** 两片偏振轴按无向轴处理：3° 与 177° 的距离是 6°，不是 174°。 */
export function axisDistance(a: number, b: number) {
  const spread = Math.abs(wrapAxis(a) - wrapAxis(b))
  return Math.min(spread, 180 - spread)
}

/** 无向轴的圆周均值：3° 与 177° 得 0°，而非算术均值 90°。 */
export function circularMean(a: number, b: number) {
  const first = 2 * a * Math.PI / 180
  const second = 2 * b * Math.PI / 180
  const angle = 0.5 * Math.atan2(Math.sin(first) + Math.sin(second), Math.cos(first) + Math.cos(second)) * 180 / Math.PI
  return wrapAxis(angle)
}

export function formatAngle(value: number) {
  if (!Number.isFinite(value)) return '—'
  const rounded = Math.round(value * 10) / 10
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}°`
}

function axisNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 180 ? value : null
}

function decisionFits(decision: AxisDecision | undefined, a: number, b: number) {
  return !!decision && Math.abs(decision.axisA - a) < epsilon && Math.abs(decision.axisB - b) < epsilon
    && ['a', 'b', 'hold'].includes(decision.pick)
}

/**
 * 把一条记录整理成一个可解释的工作轴：
 * 容差内取无向轴圆周均值；超出容差必须由复核员采测次 A、采测次 B 或暂缓。
 */
export function buildEntry(item: Item, tolerance: number): AxisEntry {
  const limit = Number.isFinite(tolerance) && tolerance > 0 ? tolerance : defaultTolerance
  const rawA = item.values.axisA
  const rawB = item.values.axisB
  const a = axisNumber(rawA)
  const b = axisNumber(rawB)
  const base: AxisEntry = {
    id: item.id, name: item.name, group: item.group, values: { ...item.values },
    axisA: a ?? Number(rawA), axisB: b ?? Number(rawB), rawDifference: NaN, difference: NaN,
    tolerance: limit, workingAxis: null, status: 'invalid', basis: '',
  }

  if (a === null || b === null) {
    return { ...base, basis: '两次偏振轴读数须为 0–180° 的数值，请先修订记录。' }
  }

  const rawDifference = Math.abs(a - b)
  const difference = Math.min(rawDifference, 180 - rawDifference)
  const common = { ...base, axisA: a, axisB: b, rawDifference, difference }
  const readings = `测次 A ${formatAngle(a)}、测次 B ${formatAngle(b)}，无向轴距 ${formatAngle(difference)}（原始跨度 ${formatAngle(rawDifference)}）`

  if (difference <= limit + epsilon) {
    const workingAxis = circularMean(a, b)
    return {
      ...common, workingAxis, status: 'auto',
      basis: `${readings}，在 ${formatAngle(limit)} 夹具容差内，取无向轴圆周均值 ${formatAngle(workingAxis)}。`,
    }
  }

  const decision = decisionFits(item.decision, a, b) ? item.decision : undefined
  if (!decision) {
    return {
      ...common, status: 'unresolved',
      basis: `${readings}，超出 ${formatAngle(limit)} 夹具容差，须复核员裁决采 A、采 B 或暂缓。`,
    }
  }

  const audit = decision.note ? `裁决说明：${decision.note}` : ''
  if (decision.pick === 'hold') {
    return {
      ...common, status: 'held', decision,
      basis: `${readings}，超出 ${formatAngle(limit)} 夹具容差，复核员暂缓本件。${audit}`,
    }
  }

  const workingAxis = wrapAxis(decision.pick === 'a' ? a : b)
  const picked = decision.pick === 'a' ? 'A' : 'B'
  return {
    ...common, workingAxis, status: 'picked', decision,
    basis: `${readings}，超出 ${formatAngle(limit)} 夹具容差，复核员采测次 ${picked} ${formatAngle(workingAxis)}。${audit}`,
  }
}

export function isAxisBlocker(entry: AxisEntry) {
  return entry.status === 'unresolved' || entry.status === 'invalid'
}
