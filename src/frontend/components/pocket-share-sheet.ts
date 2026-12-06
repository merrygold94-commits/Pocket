import type { PhoneState } from '../../types.js'
import { pocketShareSources, createPocketCapture, type PocketCaptureRequest } from '../../domain/pocket-sharing.js'
import { renderLumistryCapture } from './lumistry-capture.js'
import { button,el } from '../shared.js'
import { fieldBlock } from './ui.js'
import { conversationVisibleOnDevice } from '../../domain/device.js'

export function pocketShareSheet(state:PhoneState,send:(conversationId:string,request:PocketCaptureRequest)=>void,selectedTarget='',draft={sourceId:'',target:'',ids:[] as string[],caption:''},attach?:(request:PocketCaptureRequest)=>void):HTMLDivElement {
  const root=el('div','lp-pocket-share'),sources=pocketShareSources(state),source=el('select','lp-select'),target=el('select','lp-select')
  const hero=el('div','lp-clippings-hero'),intro=el('div'),art=el('div','lp-clippings-art')
  intro.append(el('span','lp-share-eyebrow','POCKET 스크랩'),el('h2','','혼자만 보기엔 아까운 순간들.'),el('p','','소중한 순간들을 모아 하나의 카드로 보내보세요.'))
  art.setAttribute('aria-hidden','true');art.append(el('span','lp-clipping-back','♡'),el('span','lp-clipping-front','이것 봐,\n여기 ↗'))
  hero.append(intro,art);root.append(hero)
  for(const s of sources)source.append(new Option(s.title,s.id))
  target.append(new Option('대화를 선택하세요',''))
  for(const c of state.conversations)if(!c.archived&&conversationVisibleOnDevice(state,c,state.pocketPersonaActorId))target.append(new Option(`${c.channel==='dating'?'Lumistry · ':''}${c.title}`,c.id))
  target.value=selectedTarget||draft.target
  if(sources.some(s=>s.id===draft.sourceId))source.value=draft.sourceId
  const choices=el('fieldset','lp-pocket-share-choices'),legend=el('legend','','최대 6개 항목 선택'),list=el('div','lp-clipping-list'),preview=el('div','lp-pocket-share-preview'),caption=el('textarea','lp-textarea'),status=el('p','lp-copy'),submit=button('선택한 발췌문 보내기','lp-button lp-button-primary')
  const reference=button('다음 RP 턴에 첨부','lp-button lp-button-primary');reference.hidden=!attach
  reference.onclick=()=>{if(reference.disabled)return;reference.disabled=true;attach?.({sourceId:source.value,ids:[...selected],caption:caption.value})}
  const count=el('span','lp-selection-count'),clear=button('지우기','lp-share-clear'),toolbar=el('div','lp-clipping-toolbar')
  toolbar.append(count,clear);choices.append(legend,toolbar,list)
  caption.rows=2;caption.maxLength=500;caption.value=draft.caption;caption.placeholder='함께 남길 짧은 메모…';status.setAttribute('role','status');let selected=new Set<string>(draft.ids)
  const update=()=>{
    draft.sourceId=source.value;draft.target=target.value;draft.ids=[...selected];draft.caption=caption.value
    count.textContent=`${selected.size} / 6개 선택됨`;clear.disabled=!selected.size
    for(const check of list.querySelectorAll<HTMLInputElement>('input'))check.disabled=!check.checked&&selected.size>=6
    preview.replaceChildren(el('span','lp-share-eyebrow','발췌문 미리보기'));submit.disabled=true;reference.disabled=true;status.textContent=''
    if(!selected.size){const empty=el('div','lp-clipping-empty');empty.append(el('span','','✂'),el('strong','','작은 스크랩 컬렉션을 시작해 보세요'),el('p','','위에서 메시지, 메모, 순간들을 몇 개 골라보세요.'));preview.append(empty);return}
    try{preview.append(renderLumistryCapture(createPocketCapture(state,{sourceId:source.value,ids:[...selected],caption:caption.value})));submit.disabled=!target.value;reference.disabled=false}catch(error){status.textContent=error instanceof Error?error.message:'선택 항목을 미리 볼 수 없습니다.'}
  }
  const populate=()=>{
    list.replaceChildren()
    for(const item of sources.find(s=>s.id===source.value)?.items.slice(-100)||[]){
      const label=el('label','lp-clipping-choice'),check=el('input'),copy=el('span','lp-clipping-copy'),avatar=el('span','lp-clipping-avatar',Array.from(item.speaker||'?')[0])
      avatar.setAttribute('aria-hidden','true');check.type='checkbox';check.checked=selected.has(item.id)
      copy.append(el('strong','',item.speaker),el('span','',item.text||item.photoDescription));label.append(check,avatar,copy)
      check.onchange=()=>{if(check.checked)selected.add(item.id);else selected.delete(item.id);update()};list.append(label)
    }
    if(!list.childElementCount)list.append(el('p','lp-copy','아직 스크랩할 내용이 없습니다. 다른 출처를 확인해 보세요.'))
    update()
  }
  clear.onclick=()=>{selected.clear();populate()}
  source.onchange=()=>{selected=new Set();populate()};target.onchange=update;caption.oninput=update
  submit.onclick=()=>{if(!target.value||submit.disabled)return;submit.disabled=true;send(target.value,{sourceId:source.value,ids:[...selected],caption:caption.value})}
  const pickers=el('div','lp-clipping-pickers');pickers.append(fieldBlock('출처 앱 또는 대화',source),fieldBlock('받는 사람',target))
  const footer=el('div','lp-share-send');footer.append(status,reference,submit,el('p','lp-share-disclaimer','화면 캡처 이미지가 아닌 읽기 쉬운 발췌문 카드 형태입니다.'))
  root.append(pickers,choices,fieldBlock('메모',caption),preview,footer)
  populate();if(!sources.length){status.textContent='공유하기 전에 메모, 메시지, 게시물, 이벤트를 먼저 만들어 보세요.';source.disabled=true}
  return root
}
