import type { DevicePreferences } from '../types.js'

export const POCKET_REASONING_OPTIONS = [
  ['off', '끔 · 문자 대화에 권장'],
  ['inherit', '연결 기본값'],
  ['minimal', '최소'],
  ['low', '낮음'],
  ['medium', '보통'],
  ['high', '높음'],
  ['xhigh', '매우 높음'],
  ['max', '최대'],
] as const

export function normalizeReasoningEffort(value: unknown): NonNullable<DevicePreferences['reasoningEffort']> {
  return POCKET_REASONING_OPTIONS.some(([key]) => key === value) ? value as NonNullable<DevicePreferences['reasoningEffort']> : 'off'
}

export function pocketReasoning(value: unknown) {
  const effort = normalizeReasoningEffort(value)
  return effort === 'off' || effort === 'inherit'
    ? { source: effort }
    : { source: 'custom' as const, apiReasoning: true, effort }
}
