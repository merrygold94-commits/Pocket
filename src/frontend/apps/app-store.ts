import { LAUNCHER_APPS, POCKET_SYSTEM_APPS, pocketAppInstalled } from '../../domain/launcher.js'
import type { LauncherApp, LauncherLayout } from '../../domain/launcher.js'
import { launcherIcon } from '../components/launcher-icons.js'
import { storeBanner } from '../components/store-banners.js'
import { button, el, requestId } from '../shared.js'

export interface AppStoreSession { query?: string; filter?: 'all' | 'installed' | 'available'; pending?: boolean; error?: string; focusApp?: LauncherApp; actionFocus?: string; scrollTop?: number; rails?: Record<string, number>; retainedApps?: LauncherApp[] }
interface AppStoreHost {
  layout: LauncherLayout
  ui: AppStoreSession
  page(): { page: HTMLDivElement; content: HTMLDivElement }
  open(app: LauncherApp): void
  install(app: LauncherApp, installed: boolean, focusKey?: string): void
  onCleanup?(cleanup: () => void): void
}
const POCKET_APP_DESCRIPTIONS: Record<Exclude<LauncherApp, 'appstore'>, [string, string]> = {
  bank:['소소한 일상 지출을 위해','통화, 거래 내역, 대출, 청구서 기능이 있는 가상 지갑입니다.'],
  birthdays:['축하할 작은 이유','생일을 기록하고 연락처 소개글에서 날짜를 찾아 타임라인에 축하 일정을 추가하세요.'],
  browser:['세상을 보는 창','장면에 맞게 생성된 가상 웹페이지, 탭, 북마크, 재미있는 퀴즈를 즐겨보세요.'],
  maps:['새롭게 떠나는 곳','가상의 장소를 발견하고 즐겨찾기에 저장하며 방문 계획을 세워보세요.'],
  twitch:['인터넷 속 나만의 공간','가상 스트리밍을 시청하거나 직접 방송을 켜고, 채팅과 포켓 지갑 선물도 보낼 수 있습니다.'],
  stickers:['스티커로 전하는 마음','스티커를 업로드, 생성, 수집하여 포켓 대화에서 전송해 보세요.'],
  dating:['작은 설렘을 찾아서','새로운 인연을 찾고, 프로필과 관계를 쌓으며 가상 세상 속 약속을 잡아보세요.'],
  spotify:['노래 선물하기','SpotifyControls를 통해 현재 재생 중인 곡과 가사를 공유하세요.'],
  sharing:['이야기의 맥락 보여주기','선택한 포켓 발췌문과 사진 설명을 대화창에 미리 보고 공유하세요.'],
  twitter: ['세상의 작은 소식들', '세상 곳곳의 빠른 게시물, 답글, 인용, 다양한 목소리를 만나보세요.'],
  discord: ['내 사람들을 찾아서', '나만의 서버, 채널, 그리고 커뮤니티와의 대화를 나눠보세요.'],
  instagram: ['공유되는 작은 순간들', '캐릭터들과 주변 사람들의 사진, 캡션, 댓글을 확인하세요.'],
  tumblr: ['오롯이 나만의 공간', '글, 태그, 예술, 리블로그 릴레이까지. 마음껏 표현해 보세요.'],
  messages: ['언제나 가까이', '1:1 메시지, 그룹 채팅, 음성 메시지를 주고받으세요.'],
  contacts: ['소중한 인연들', '인물들의 연락처와 상세 정보를 가까이 두고 확인하세요.'],
  camera: ['순간을 포착하다', '스토리 속 한 장면을 사진으로 남겨보세요.'],
  gallery: ['작은 추억들', '사진, 캐릭터 이미지, 배경화면을 모아보세요.'],
  notes: ['작은 메모 남기기', '비밀 일기나 이야기와 나눌 소중한 기억들을 적어두세요.'],
  weather: ['창밖의 세상', '이야기가 펼쳐지는 곳의 현재 날씨를 확인하세요.'],
  calendar: ['일정 계획하기', '스토리 속 시간, 초대장, 앞으로 일어날 일들을 확인하세요.'],
  trackers: ['변화를 지켜보다', '체력, 관계, 카운트다운, 나만의 맞춤 트래커를 확인하세요.'],
  settings: ['나답게 꾸미기', '테마, 배경화면, 연결, 포켓 환경설정을 조정하세요.'],
}

const storeViewUpdates = new WeakMap<HTMLDivElement, (layout: LauncherLayout) => void>()
/** Installation updates patch the mounted Store instead of replacing its scroll containers. */
export function updateAppStore(page: HTMLDivElement, layout: LauncherLayout): boolean {
  const update = storeViewUpdates.get(page)
  if (!update) return false
  update(layout); return true
}

export function renderAppStore(host: AppStoreHost): HTMLDivElement {
  const { page, content } = host.page(), { ui } = host
  let layout = host.layout
  const installControls: Array<() => void> = []
  content.classList.add('lp-store')
  const searchLabel = el('label', 'lp-store-search'), search = el('input', 'lp-input')
  const searchIcon = el('span', 'lp-store-search-icon'); searchIcon.setAttribute('aria-hidden', 'true')
  searchIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>'
  searchLabel.append(el('span', 'lp-sr-only', 'Pocket 앱 검색'), searchIcon, search)
  search.type = 'search'; search.placeholder = 'Pocket 앱 검색'; search.value = ui.query || ''; search.dataset.storeFocus = 'search'; search.disabled = Boolean(ui.pending)
  content.append(searchLabel)
  const error = el('p', 'lp-store-error'); error.setAttribute('role', 'alert'); error.hidden = !ui.error; content.append(error)
  const filters = el('div', 'lp-store-filters'); filters.setAttribute('role', 'group'); filters.setAttribute('aria-label', 'Pocket 앱 필터')
  content.append(filters)
  const discovery = el('div', 'lp-store-discovery')
  const intro = el('header', 'lp-store-intro'); intro.append(el('span', 'lp-store-eyebrow', '발견'), el('h2', '', '당신의 주머니를 위해 만들어졌어요.'))
  discovery.append(intro)
  const rails: Array<{ node: HTMLDivElement; key: string; update(): void }> = []
  let scrollRestored = false
  const collection = (title: string, key: string) => {
    const section = el('section', 'lp-store-collection'), heading = el('div', 'lp-store-section-heading'), label = el('h2', '', title), controls = el('div', 'lp-store-rail-controls')
    const rail = el('div', `lp-store-rail lp-store-rail-${key}`), id = requestId('store_rail')
    label.id = id + '_label'; section.setAttribute('aria-labelledby', label.id)
    rail.id = id; rail.tabIndex = 0; rail.setAttribute('role', 'region'); rail.setAttribute('aria-label', `${title} app cards`); rail.dataset.storeFocus = `rail:${key}`
    const previous = button('‹', 'lp-store-rail-control'), next = button('›', 'lp-store-rail-control')
    for (const [control, direction] of [[previous, 'Previous'], [next, 'Next']] as const) { control.setAttribute('aria-label', `${direction} ${title.toLowerCase()} apps`); control.setAttribute('aria-controls', id); control.dataset.storeFocus = `${key}:${direction}`; control.disabled = Boolean(ui.pending) }
    previous.disabled = true
    const update = () => { previous.disabled = Boolean(ui.pending) || rail.scrollLeft < 1; next.disabled = Boolean(ui.pending) || (rail.clientWidth > 0 && rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1) }
    const move = (amount: number) => {
      const reduce = rail.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (rail.scrollBy) rail.scrollBy({ left: amount, behavior: reduce ? 'instant' : 'smooth' }); else rail.scrollLeft += amount
    }
    previous.onclick = () => move(-rail.clientWidth * .9); next.onclick = () => move(rail.clientWidth * .9)
    rail.onscroll = () => { if (!rail.isConnected || !scrollRestored) return; ui.rails ||= {}; ui.rails[key] = rail.scrollLeft; update() }
    rail.onkeydown = event => {
      if (event.target !== rail || ui.pending) return
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); move(rail.clientWidth * (event.key === 'ArrowRight' ? .9 : -.9)) }
      else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); rail.scrollLeft = event.key === 'Home' ? 0 : rail.scrollWidth }
    }
    controls.append(previous, next); heading.append(label, controls); section.append(heading, rail); rails.push({ node: rail, key, update }); discovery.append(section)
    return rail
  }
  const rememberScroll = () => {
    if (!scrollRestored) return
    ui.scrollTop = page.scrollTop; ui.rails ||= {}
    for (const rail of rails) ui.rails[rail.key] = rail.node.scrollLeft
  }
  host.onCleanup?.(() => { if (content.isConnected) rememberScroll() })
  const primaryAction = (app: Exclude<LauncherApp, 'appstore'>, context = '', focusKey = `app:${app}`) => {
    const meta = LAUNCHER_APPS.find(meta => meta.app === app)!
    const action = button('', 'lp-store-get'); action.dataset.storeFocus = focusKey
    const update = () => { const verb = pocketAppInstalled(layout, app) ? 'Open' : 'Get'; action.textContent = verb; action.setAttribute('aria-label', `${verb} ${meta.label}${context ? ` from ${context}` : ''}`); action.disabled = Boolean(ui.pending) }
    installControls.push(update); update()
    action.onclick = () => { rememberScroll(); if (pocketAppInstalled(layout, app)) host.open(app); else { if (ui.filter && ui.filter !== 'all') ui.retainedApps = [...new Set([...(ui.retainedApps || []), app])]; host.install(app, true, focusKey) } }
    return action
  }
  const spotlight = collection('추천 앱', 'spotlight')
  for (const [app, kicker, title] of [['camera', '추억 만들기', '초점이 맞춰진 이야기.'], ['weather', '창문 밖 세상', '날씨가 살아있는 세계.'], ['trackers', '이야기 따라가기', '모든 작은 변화들.']] as const) {
    const card = el('article', 'lp-store-feature'), art = storeBanner(app), headline = el('div', 'lp-store-feature-headline')
    art.dataset.bannerApp = app; headline.append(el('span', 'lp-store-eyebrow', kicker), el('h3', '', title)); art.append(headline)
    const caption = el('div', 'lp-store-feature-caption'), icon = el('span', `lp-store-app-icon lp-icon-${app}`), copy = el('div')
    icon.append(launcherIcon(app)); copy.append(el('h3', '', LAUNCHER_APPS.find(meta => meta.app === app)!.label), el('span', '', POCKET_APP_DESCRIPTIONS[app][0]))
    caption.append(icon, copy, primaryAction(app, 'Spotlight', `spotlight:${app}`)); card.append(art, caption); spotlight.append(card)
  }
  const everyday = collection('매일 쓰는 인기 앱', 'everyday')
  for (const app of ['messages', 'notes', 'gallery'] as const) {
    const meta = LAUNCHER_APPS.find(meta => meta.app === app)!
    const tile = button('', 'lp-store-tile'), art = el('span', `lp-store-app-icon lp-icon-${meta.icon}`)
    tile.dataset.storeFocus = `everyday:${app}`
    const action = el('span', 'lp-store-tile-action')
    art.append(launcherIcon(app)); tile.append(art, el('strong', '', meta.label), el('span', 'lp-store-tile-tagline', POCKET_APP_DESCRIPTIONS[app][0]), action)
    const update = () => { const installed = pocketAppInstalled(layout, app); tile.setAttribute('aria-label', `${installed ? 'Open' : 'Get'} ${meta.label} from Everyday favorites`); action.textContent = installed ? 'Open ↗' : 'Get +'; tile.disabled = Boolean(ui.pending) }; installControls.push(update); update()
    tile.onclick = () => { rememberScroll(); if (pocketAppInstalled(layout, app)) host.open(app); else host.install(app, true, `everyday:${app}`) }; everyday.append(tile)
  }
  content.append(discovery)
  const list = el('div', 'lp-store-list'), empty = el('p', 'lp-copy', '일치하는 앱이 없습니다.')
  const catalogHeading = el('h2', 'lp-store-catalog-title', '모든 Pocket 앱')
  const filterButtons: Array<[string, HTMLButtonElement]> = []
  const entries = LAUNCHER_APPS.filter(meta => meta.app !== 'appstore').map(meta => {
    const system = POCKET_SYSTEM_APPS.includes(meta.app)
    const card = el('article', 'lp-store-app'), art = el('span', `lp-store-app-icon lp-icon-${meta.icon}`)
    art.append(launcherIcon(meta.app))
    const copy = el('div', 'lp-store-copy'), [tagline, description] = POCKET_APP_DESCRIPTIONS[meta.app]!
    copy.append(el('h3', '', meta.label), el('span', 'lp-store-tagline', tagline), el('p', '', description))
    const actions = el('div', 'lp-store-actions'), primary = primaryAction(meta.app)
    actions.append(primary)
    if (system) actions.append(el('span', 'lp-store-system', '기본 시스템 앱'))
    else {
      const remove = button('삭제', 'lp-store-remove'); remove.setAttribute('aria-label', `이 휴대폰에서 ${meta.label} 삭제`); remove.disabled = Boolean(ui.pending)
      remove.onclick = () => { rememberScroll(); if (ui.filter && ui.filter !== 'all') ui.retainedApps = [...new Set([...(ui.retainedApps || []), meta.app])]; host.install(meta.app, false) }; actions.append(remove)
      installControls.push(() => { const installed = pocketAppInstalled(layout, meta.app); remove.style.visibility = installed ? '' : 'hidden'; remove.disabled = Boolean(ui.pending) || !installed })
    }
    card.append(art, copy, actions)
    if (ui.focusApp === meta.app) card.dataset.highlighted = 'true'
    list.append(card)
    return { card, meta, text: `${meta.label} ${tagline} ${description}`.toLowerCase() }
  })
  const applyFilter = () => {
    for (const entry of entries) entry.card.hidden = !(entry.text.includes((ui.query || '').trim().toLowerCase()) && (ui.retainedApps?.includes(entry.meta.app) || (ui.filter === 'installed' ? pocketAppInstalled(layout, entry.meta.app) : ui.filter === 'available' ? !pocketAppInstalled(layout, entry.meta.app) : true)))
    for (const [value, control] of filterButtons) control.setAttribute('aria-pressed', String(value === (ui.filter || 'all')))
    empty.hidden = entries.some(entry => !entry.card.hidden)
    discovery.hidden = Boolean(ui.query?.trim() || (ui.filter && ui.filter !== 'all'))
    soon.hidden = discovery.hidden
    catalogHeading.textContent = ui.query?.trim() ? '검색 결과' : ui.filter === 'installed' ? '설치된 앱' : ui.filter === 'available' ? '설치 가능한 앱' : '모든 Pocket 앱'
  }
  for (const [value, name] of [['all', '모든 앱'], ['installed', '설치된 앱'], ['available', '설치 가능']] as const) {
    const filter = button(name, 'lp-store-filter'); filter.dataset.storeFocus = `filter:${value}`; filter.disabled = Boolean(ui.pending); filter.onclick = () => { ui.filter = value; ui.retainedApps = []; applyFilter(); page.scrollTop = 0 }; filters.append(filter); filterButtons.push([value, filter])
  }
  search.oninput = () => { ui.query = search.value; ui.retainedApps = []; applyFilter(); page.scrollTop = 0 }
  content.append(catalogHeading, list, empty)
  const soon = el('section', 'lp-store-soon'); soon.setAttribute('aria-label', '주머니 속 소셜 미디어')
  soon.append(storeBanner('social'), el('span', 'lp-store-eyebrow', '조금 더 넓어진 세상'), el('strong', '', '소셜 앱이 찾아왔어요.'), el('p', '', '나의 인물들, 커뮤니티, 그리고 아직 만나지 못한 사람들까지.'))
  for (const app of ['twitter', 'discord', 'instagram', 'tumblr'] as const) {
    const row = el('div', 'lp-store-feature-caption'), art = el('span', `lp-store-app-icon lp-icon-${app}`), copy = el('div')
    art.append(launcherIcon(app)); copy.append(el('h3', '', LAUNCHER_APPS.find(meta => meta.app === app)!.label), el('span', '', POCKET_APP_DESCRIPTIONS[app][0]))
    row.append(art, copy, primaryAction(app, 'Socials', `socials:${app}`)); soon.append(row)
  }
  discovery.insertBefore(soon, everyday.parentElement)
  const note = el('p', 'lp-store-note', '앱을 삭제하면 이 폰 화면에서만 숨겨집니다. 저장된 데이터와 레이아웃은 안전하게 유지됩니다.')
  content.append(note)
  const update = (next: LauncherLayout) => {
    const top = page.scrollTop
    layout = next
    error.textContent = ui.error || ''; error.hidden = !ui.error
    search.disabled = Boolean(ui.pending)
    if (search.value !== (ui.query || '')) search.value = ui.query || ''
    for (const [, control] of filterButtons) control.disabled = Boolean(ui.pending)
    for (const updateControl of installControls) updateControl()
    for (const rail of rails) rail.update()
    applyFilter()
    page.scrollTop = top
  }
  storeViewUpdates.set(page, update); update(layout)
  page.onscroll = () => { if (content.isConnected && scrollRestored) ui.scrollTop = page.scrollTop }
  content.ownerDocument.defaultView?.requestAnimationFrame?.(() => {
    if (!page.isConnected) return
    page.scrollTop = ui.scrollTop || 0
    for (const rail of rails) { rail.node.scrollLeft = ui.rails?.[rail.key] || 0; rail.update() }
    scrollRestored = true
  })
  return page
}
