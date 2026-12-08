import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {"key": "axisA", "label": "偏振轴 测次 A", "type": "number", "unit": "°", "min": 0, "max": 180, "step": 0.1},
  {"key": "axisB", "label": "偏振轴 测次 B", "type": "number", "unit": "°", "min": 0, "max": 180, "step": 0.1},
  {"key": "glare", "label": "反光线性测值", "type": "number", "unit": "相对量", "min": 0, "max": 500, "step": 0.1},
  {"key": "diffuse", "label": "漫反射线性测值", "type": "number", "unit": "相对量", "min": 0.1, "max": 500, "step": 0.1},
  {"key": "leak", "label": "交叉漏光底", "type": "number", "unit": "%", "min": 0, "max": 100, "step": 0.01},
  {"key": "pass", "label": "漫反射镜片通过率", "type": "number", "unit": "%", "min": 0.1, "max": 100, "step": 0.1},
]

export const seedRecords: Item[] = [
  {"id": "PX01", "name": "鸟纹釉片", "group": "釉面", "values": {"axisA": 0, "axisB": 2, "glare": 72, "diffuse": 40, "leak": 1.1, "pass": 46}, "note": "低角度入光的反光测项。"},
  {"id": "PX02", "name": "漆盒小样", "group": "漆面", "values": {"axisA": 2, "axisB": 14, "glare": 88, "diffuse": 51, "leak": 1.3, "pass": 48}, "note": "夹具旋角只小幅偏离参考轴。"},
  {"id": "PX03", "name": "净白碑片", "group": "石样", "values": {"axisA": 3, "axisB": 177, "glare": 14, "diffuse": 69, "leak": 2, "pass": 43}, "note": "两读数跨 0° 接口，须按无向轴合并。"},
  {"id": "PX04", "name": "刷纹铜饰", "group": "铜样", "values": {"axisA": 7, "axisB": 47, "glare": 70, "diffuse": 62, "leak": 1, "pass": 40}, "note": "两测次超出夹具容差，待复核裁决。"},
  {"id": "PX05", "name": "深色釉杯封底", "group": "釉面", "values": {"axisA": 178, "axisB": 176, "glare": 94, "diffuse": 34, "leak": 1.6, "pass": 45}, "note": "交叉光仍有少量漏出。"},
  {"id": "PX06", "name": "手工清漆样条", "group": "漆面", "values": {"axisA": 5, "axisB": 9, "glare": 53, "diffuse": 48, "leak": 0.8, "pass": 50}, "note": "与漆盒比对重拍。"},
]
