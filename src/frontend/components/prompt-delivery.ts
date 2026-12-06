import { normalizePromptPlacement, type PromptPlacement } from '../../domain/prompt-delivery.js'
import { button, el } from '../shared.js'
import { fieldBlock } from './ui.js'
import type { PhoneState } from '../../types.js'

export function promptPlacementControls(value: PromptPlacement, change: (next: PromptPlacement) => void) {
  const root = el('div', 'lp-settings-section')
  const role = el('select', 'lp-select')
  const roleNames: Record<string, string> = { system: '시스템', assistant: '어시스턴트', user: '사용자' };
  for (const name of ['system', 'assistant', 'user']) { const option = el('option', '', roleNames[name] || name); option.value = name; role.append(option) }
  role.value = value.role
  const position = el('select', 'lp-select')
  for (const [key, label] of [['prompt_end', '프롬프트 뒤 (Pocket 기본값)'], ['pre_history', '대화 기록 앞'], ['post_history', '대화 기록 뒤'], ['in_history', '지정된 깊이']]) {
    const option = el('option', '', label); option.value = key; position.append(option)
  }
  position.value = value.position
  const depth = el('input', 'lp-input'); depth.type = 'number'; depth.min = '0'; depth.max = '10000'; depth.step = '1'; depth.value = String(value.depth)
  const depthField = fieldBlock('삽입 깊이', depth, '0은 가장 최근 대화 턴 바로 뒤, 1은 그 앞입니다. 프리셋 및 삽입 블록을 제외한 실제 대화 턴 수 기준입니다. 대화 기록 범위를 넘어가면 가장 오래된 턴 앞에 배치됩니다.')
  const sync = () => { depthField.hidden = position.value !== 'in_history' }
  const update = () => { const next = normalizePromptPlacement({ role: role.value, position: position.value, depth: depth.value }); depth.value = String(next.depth); sync(); change(next) }
  role.onchange = position.onchange = depth.onchange = update
  depth.oninput = () => change(normalizePromptPlacement({ role: role.value, position: position.value, depth: depth.value }))
  root.append(fieldBlock('메시지 역할', role), fieldBlock('삽입 위치', position, '대화 기록 배치는 Lumiverse의 태그된 대화 턴을 따릅니다. 프롬프트 뒤 배치는 모든 프리셋 콘텐츠 뒤라는 Pocket 기본 위치를 유지합니다.'), depthField)
  sync()
  return root
}

export function trackerMacroLibrary(state: PhoneState) {
  const section = el('section', 'lp-card lp-tracker-macros')
  section.append(el('h3', 'lp-eyebrow', 'RP 프리셋 매크로'), el('p', 'lp-copy', '이 매크로들을 RP 프리셋에 붙여넣으세요. 현재 채팅의 트래커 매크로 모드에서만 동작합니다. 숨겨진 트래커는 제외됩니다.'))
  const add = (macro: string, help: string) => {
    const row = el('div', 'lp-settings-section'), copy = button('매크로 복사', 'lp-button lp-button-quiet')
    copy.setAttribute('aria-label', `${macro} 복사`)
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(macro); copy.textContent = '복사됨' }
      catch { copy.textContent = '복사할 매크로를 선택하세요'; code.focus() }
    }
    const code = el('code', '', macro); code.tabIndex = 0
    row.append(code, el('p', 'lp-copy', help), copy); section.append(row)
  }
  add('{{pocket_trackers}}', '컨텍스트 프롬프트, 권한, 모든 표시 가능한 트래커 결과.')
  add('{{pocket_tracker::stable_key}}', '단위를 포함한 현재 값 하나. stable_key를 트래커 키로 바꾸세요. 개별 값에는 업데이트 지침이 포함되지 않습니다.')
  for (const tracker of state.trackers.filter(entry => entry.visibleToModel)) add(`{{pocket_tracker::${tracker.key}}}`, tracker.label)
  return section
}
