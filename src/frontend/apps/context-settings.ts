import { normalizePromptDelivery, placementLabel } from '../../domain/prompt-delivery.js'
import { normalizeTrackerContextSettings } from '../../domain/tracker-context.js'
import { promptPlacementControls, trackerMacroLibrary } from '../components/prompt-delivery.js'
import { fieldBlock } from '../components/ui.js'
import { button, el } from '../shared.js'
import type { SettingsViewHost } from './settings.js'

export function contextCategories(host: SettingsViewHost) {
  const { page, content } = host.page('컨텍스트', '소스, 전달 방식, 프롬프트 검토')
  content.classList.add('lp-settings-list')
  for (const [id, title, help] of [
    ['context-sources', '소스 및 시나리오', '캐릭터 프로필, 로어북, 이 세션의 시나리오'],
    ['context-delivery', '롤플레이 전달 방식', '자동 삽입, 메시지 역할, 깊이, 매크로 모드'],
    ['prompt-review', '프롬프트 검토', '메인 롤플레이용으로 준비된 Pocket 블록 보기'],
    ['tracker-macros', '트래커 매크로', '롤플레이 프리셋에 쓸 실시간 트래커 매크로 복사'],
  ]) {
    const row = button('', 'lp-card lp-settings-category')
    const copy = el('span'); copy.append(el('strong', '', title), el('span', 'lp-copy', help))
    row.append(copy, el('span', 'lp-settings-chevron', '›')); row.onclick = () => host.navigate(id); content.append(row)
  }
  return page
}

export function roleplayDelivery(host: SettingsViewHost) {
  const { page, content } = host.page('롤플레이 전달 방식', '이 Pocket 채팅과 함께 저장됨')
  let draft = normalizePromptDelivery(host.promptDraft || host.state.promptSettings)
  const delivery = el('select', 'lp-select')
  for (const [value, label] of [['injection', '자동 삽입'], ['macros', 'RP 프리셋의 매크로']]) {
    const option = el('option', '', label); option.value = value; delivery.append(option)
  }
  delivery.value = draft.delivery
  const section = el('section', 'lp-card lp-settings-section')
  section.append(el('h3', 'lp-eyebrow', 'Pocket 메모리'), fieldBlock('Pocket 메모리 전달 방식', delivery, '휴대폰 안내, 작성 규칙, 현재 스냅샷, 휴대폰 기억 불러오기가 포함됩니다. 트래커 전달은 따로 설정합니다.'))
  const save = button(host.promptPending ? '저장 중…' : '전달 설정 저장')
  save.disabled = delivery.disabled = Boolean(host.promptPending)
  const changed = () => { host.updatePromptDraft?.(draft); save.textContent = '전달 설정 저장' }
  const placement = promptPlacementControls(draft.placement, next => { draft = { ...draft, placement: next }; changed() })
  for (const control of placement.querySelectorAll('input,select')) (control as HTMLInputElement).disabled = Boolean(host.promptPending)
  const macro = el('div', 'lp-settings-section')
  macro.append(el('code', '', '{{pocket_memory}}'), el('p', 'lp-copy', 'Pocket 메모리를 직접 배치하려면 RP 프리셋에 이 값을 붙여 넣으세요. 메모리 매크로 모드에서만 적용됩니다. 중복을 피하려면 한 번만 넣으세요. 역할과 위치는 프리셋에서 정합니다.'))
  const sync = () => { placement.hidden = draft.delivery === 'macros'; macro.hidden = draft.delivery !== 'macros' }
  delivery.onchange = () => { draft = { ...draft, delivery: delivery.value === 'macros' ? 'macros' : 'injection' }; changed(); sync() }
  save.onclick = () => host.savePromptDraft?.(draft)
  section.append(placement, macro, save); sync(); content.append(section)
  const trackers = normalizeTrackerContextSettings(host.state.trackerSettings)
  const trackerSection = el('section', 'lp-card lp-settings-section')
  const open = button('트래커 전달 설정', 'lp-button lp-button-quiet'); open.onclick = () => host.openTrackerSettings?.()
  trackerSection.append(el('h3', 'lp-eyebrow', '실시간 트래커'), el('p', 'lp-copy', trackers.delivery === 'macros' ? '트래커 매크로 모드가 켜져 있습니다.' : `자동 삽입 · ${placementLabel(normalizePromptDelivery({ placement: trackers.placement }).placement)}`), open)
  content.append(trackerSection, el('p', 'lp-copy', '연속성 릴레이와 일회성 참조는 자동 전달과 수신 확인을 그대로 유지합니다. 메모리 전달 방식을 바꿔도 휴대폰 도구는 꺼지지 않습니다.'))
  return page
}

export function promptReview(host: SettingsViewHost) {
  const { page, content } = host.page('프롬프트 검토', 'Pocket → 메인 롤플레이')
  const refresh = button(host.promptReviewPending ? '불러오는 중…' : '프롬프트 검토 새로고침', 'lp-button')
  refresh.disabled = Boolean(host.promptReviewPending); refresh.onclick = () => host.loadPromptReview?.()
  content.append(el('p', 'lp-copy', '저장된 Pocket 설정과 현재 실시간 데이터를 읽기 전용으로 미리 봅니다. 새로고침하기 전에 전달 설정이나 트래커 변경을 저장하세요. 여기에는 Pocket이 추가하는 부분만 표시되며, Lumiverse의 전체 프롬프트와 최종 제공자 형식은 Lumiverse의 프롬프트 분석에서 볼 수 있습니다.'), refresh)
  if (host.promptReviewPending) content.append(el('p', 'lp-copy', '저장된 Pocket 프롬프트를 불러오는 중…'))
  else if (host.promptReviewError) { const error = el('p', 'lp-warning', host.promptReviewError); error.setAttribute('role', 'alert'); content.append(error) }
  else if (!host.promptReview) content.append(el('p', 'lp-copy', '새로고침하면 현재 Pocket 블록을 불러옵니다.'))
  else {
    const review = host.promptReview
    content.append(el('p', 'lp-copy', `검토 시각 ${new Date(review.createdAt).toLocaleTimeString()}`))
    if (!review.enabled) content.append(el('p', 'lp-warning', 'Pocket이 꺼져 있거나 롤플레이 도구가 억제되어 있습니다. 이 블록은 전송되지 않습니다.'))
    for (const block of review.blocks) {
      const details = el('details', 'lp-card lp-settings-section'); details.open = true
      details.append(el('summary', 'lp-title', block.name), el('p', 'lp-copy', block.delivery === 'macros' ? `매크로 모드 · ${block.macro} · 역할과 위치는 프리셋에서 결정` : `${block.delivery === 'conditional' ? '조건부 삽입 · ' : ''}${placementLabel(block.placement)}`))
      const exact = el('pre', 'lp-prompt-review-text', block.content); exact.tabIndex = 0; exact.setAttribute('role', 'region'); exact.setAttribute('aria-label', `${block.name} 프롬프트`)
      details.append(exact); content.append(details)
    }
  }
  content.append(el('p', 'lp-copy', '연속성 릴레이는 일치하는 생성에만 선택되고, 준비된 참조는 조건에 맞는 사용자 주도 턴에만 첨부됩니다. 이 페이지를 검토해도 첨부는 소모되지 않습니다. 숨겨진 트래커는 제외됩니다.'))
  return page
}

export function trackerMacros(host: SettingsViewHost) {
  const { page, content } = host.page('트래커 매크로', 'RP 프리셋에서 쓰는 실시간 값')
  const active = normalizeTrackerContextSettings(host.state.trackerSettings).delivery === 'macros'
  content.append(el('p', active ? 'lp-copy' : 'lp-warning', active ? '이 Pocket은 트래커 매크로 모드입니다.' : '트래커 자동 삽입이 켜져 있습니다. 프리셋에서 사용하려면 먼저 트래커 전달 방식을 매크로 모드로 바꾸세요.'))
  const open = button('트래커 전달 설정', 'lp-button'); open.onclick = () => host.openTrackerSettings?.()
  content.append(open, trackerMacroLibrary(host.state))
  return page
}
