import {el,button} from '../shared.js';
import {ADULT_PREFERENCES,ADULT_PREFERENCE_BY_ID,ADULT_PREFERENCE_CATEGORIES,ADULT_PREFERENCE_STATES,preferenceEligible,type AdultPreferenceState} from '../../domain/lumistry-adult-preferences.js';
import {SPECIES_CATALOG,speciesRequirements} from '../../domain/lumistry-species.js';
import {allPreferenceChanges,preferenceDraftDirty,setPreference,type PreferenceDraft,type PreferenceKind} from '../../domain/lumistry-preference-draft.js';
import type {PopulationWorld} from '../../domain/lumistry-world-core.js';
import type {WorldGuide} from '../../domain/lumistry-world-catalog.js';
interface Entry {id:string;label:string;group:string;note:string;search:string;}
const STEP=12;
const STATE_NAME=(id:string,name:string)=>id==='private_not_shared'?'캐릭터 내 비공개':name;
/** One screen for the private adult-interest and species-attraction libraries. Simple search-first surface over the same draft; advanced bulk tools remain optional. */
export function renderMyInterests(d:PreferenceDraft,world:PopulationWorld,guide:WorldGuide|undefined,save:()=>void,discard:()=>void,busy=false,advanced?:(kind:PreferenceKind)=>void):HTMLElement {
 const root=el('section','lp-stack lumistry-wl lumistry-interests');root.dataset.preferenceLibrary='interests';
 root.append(el('h2','lp-title','내 관심사'),el('p','lp-copy','페르소나의 비공개 취향과 경계이며, 모든 매칭에 요구되는 조건이 아닙니다. 정하지 않은 항목은 그대로 두세요. 이 선택은 공개 카드 문구나 탐색 필터가 되지 않습니다. 관심은 동의가 아닙니다.'));
 const privacy=el('details','lumistry-wl-item');privacy.append(el('summary','','저장하면 무엇이 바뀌나요?'),el('p','lp-copy','저장하면 이 채팅에서 이 페르소나의 비공개 관심사만 바뀌며, 필터, 세계관 사실, 다른 사람, 기록은 바뀌지 않습니다. 관련 항목은 모델/제공자 컨텍스트에 포함될 수 있습니다. “캐릭터 내 비공개”는 캐릭터 안에서 밝히지 말라는 뜻이며, 제공자에게는 여전히 전송됩니다.'));root.append(privacy);
 const bar=el('div','lumistry-save-bar'),status=el('span','lp-copy'),saveButton=button('저장','lp-button lp-button-primary'),discardButton=button('변경 사항 취소','lp-button');
 status.setAttribute('role','status');saveButton.type='button';discardButton.type='button';saveButton.addEventListener('click',()=>save());discardButton.addEventListener('click',()=>discard());const undo=button('마지막 변경 취소','lp-button');undo.type='button';undo.addEventListener('click',()=>{const previous=d.undo.pop();if(previous){d.value=previous;refreshers.forEach(fn=>fn());onChange();}});const refreshers:Array<()=>void>=[];bar.append(status,saveButton,discardButton,undo);
 const onChange=()=>{const n=allPreferenceChanges(d).length,dirty=preferenceDraftDirty(d);bar.hidden=!dirty;status.textContent=dirty?`저장되지 않은 변경 ${n}건`:'';saveButton.disabled=busy||!dirty;discardButton.disabled=busy;undo.disabled=busy||!d.undo.length;};
 const chip=(label:string,run:()=>void)=>{const b=button(label,'lp-button lumistry-wl-chip');b.type='button';b.setAttribute('aria-pressed','false');b.addEventListener('click',run);return b;};
 const entriesFor=(kind:PreferenceKind):Entry[]=>{
  const known=new Set<string>(),rows:Entry[]=[],enabled=new Set(guide?.species.map(s=>s.id)||[]);
  const add=(id:string,label:string,group:string,note:string,description='')=>{known.add(id);rows.push({id,label,group,note,search:[id,label,group,description].join(' ').toLowerCase()});};
  if(kind==='terms')for(const t of ADULT_PREFERENCES)add(t.id,t.label,ADULT_PREFERENCE_CATEGORIES[t.category as keyof typeof ADULT_PREFERENCE_CATEGORIES]?.name||t.category,preferenceEligible(t,world)?'':'세계관 요소 필요',t.description);
  else{for(const s of SPECIES_CATALOG){const required=speciesRequirements(s.id),compatible=!required.length||required.some(set=>set.every(c=>world.capabilities.includes(c)));add(s.id,s.label,s.group||s.family,enabled.has(s.id)?'':compatible?'검토된 인구에 없음':'세계관 요소 필요',s.appearance);}
   for(const s of guide?.species||[])if(!known.has(s.id))add(s.id,s.label,'사용자 지정 / 설정 종족','',s.appearance);
   rows.sort((a,b)=>Number(!enabled.has(a.id))-Number(!enabled.has(b.id)));}
  for(const id of Object.keys(d.value[kind]))if(!known.has(id))add(id,ADULT_PREFERENCE_BY_ID.get(id)?.label||id,'저장된 참조','저장된 참조, 그대로 유지됨');
  return rows;
 };
 const section=(kind:PreferenceKind,title:string,hint:string)=>{
  const rows=entriesFor(kind),byId=new Map(rows.map(r=>[r.id,r])),box=el('section','lumistry-wl-section');box.dataset.interestKind=kind;
  const picks=el('div','lumistry-wl-picked'),search=el('input','lp-input'),results=el('div','lumistry-wl-chips'),browseBox=el('div','lp-stack');
  search.type='search';search.placeholder=kind==='terms'?'성인 관심사 검색':'종족 검색';search.setAttribute('aria-label',title+' 검색');
  d.views||={};const view=d.views[kind]||={search:'',shown:0,category:''};search.value=view.search;let shown=view.shown,category=view.category;const taken=()=>new Set(Object.keys(d.value[kind]));
  const pick=(id:string)=>{setPreference(d,kind,id,'opt_in');paint();onChange();};
  const drawPicks=()=>{picks.replaceChildren();const q=search.value.trim().toLowerCase(),ids=Object.keys(d.value[kind]).filter(id=>!q||(byId.get(id)?.search||id).includes(q)).sort((a,b)=>(byId.get(a)?.label||a).localeCompare(byId.get(b)?.label||b));
   if(!ids.length)picks.append(el('p','lp-copy','아직 추가된 항목이 없습니다.'));
   for(const id of ids.slice(0,view.picked||STEP)){const e=byId.get(id),label=e?.label||id,row=el('div','lumistry-wl-picked-row');row.append(el('strong','',label));if(e?.note)row.append(el('small','lp-muted',e.note));
    const select=el('select','lp-select');select.setAttribute('aria-label',label+' 상태');for(const [v,name] of ADULT_PREFERENCE_STATES){const o=el('option','',STATE_NAME(v,name));o.value=v;select.append(o);}select.value=d.value[kind][id];select.addEventListener('change',()=>{setPreference(d,kind,id,select.value as AdultPreferenceState);onChange();});
    const remove=button('삭제','lp-button');remove.type='button';remove.setAttribute('aria-label',label+' 삭제');remove.addEventListener('click',()=>{setPreference(d,kind,id,'');paint();onChange();});row.append(select,remove);picks.append(row);}if(ids.length>(view.picked||STEP))picks.append(chip('저장된 항목 12개 더 보기',()=>{view.picked=(view.picked||STEP)+STEP;drawPicks();}));};
  const drawResults=()=>{results.replaceChildren();const q=search.value.trim().toLowerCase();if(!q)return;const t=taken(),starts=(r:Entry)=>r.label.toLowerCase().startsWith(q)?0:1,found=rows.filter(r=>!t.has(r.id)&&r.search.includes(q)).sort((a,b)=>starts(a)-starts(b)).slice(0,STEP);
   for(const r of found)results.append(chip('+ '+r.label,()=>{pick(r.id);search.focus();}));if(!found.length)results.append(el('span','lp-copy','일치하는 항목이 없습니다.'));if(rows.filter(r=>!t.has(r.id)&&r.search.includes(q)).length>STEP)results.append(el('p','lp-copy','처음 12개 결과만 표시합니다. 검색어를 좁히거나 전체 라이브러리에서 더 찾아보세요.'));};
  const drawBrowse=()=>{browseBox.replaceChildren();
   if(!shown){const open=button('추천 둘러보기','lp-button');open.type='button';open.addEventListener('click',()=>{shown=view.shown=STEP;drawBrowse();});browseBox.append(open);return;}
   if(kind==='terms'){const select=el('select','lp-select'),label=el('label','lp-label','카테고리');select.setAttribute('aria-label','카테고리');for(const [v,name] of [['','모든 카테고리'],...[...new Set(rows.map(r=>r.group))].map(g=>[g,g])]){const o=el('option','',name);o.value=v;select.append(o);}select.value=category;select.addEventListener('change',()=>{category=select.value;shown=view.shown=STEP;drawBrowse();});label.append(select);browseBox.append(label);}
   const t=taken(),pool=rows.filter(r=>!t.has(r.id)&&(!category||r.group===category)),list=el('div','lumistry-wl-chips');for(const r of pool.slice(0,shown))list.append(chip('+ '+r.label,()=>pick(r.id)));browseBox.append(list);
   if(pool.length>shown){const more=button('12개 더 보기','lp-button');more.type='button';more.addEventListener('click',()=>{shown+=STEP;view.shown=shown;drawBrowse();});browseBox.append(more);}};
  const paint=()=>{drawPicks();drawResults();drawBrowse();};
  refreshers.push(paint);search.addEventListener('input',()=>{view.search=search.value;view.picked=STEP;drawPicks();drawResults();});paint();box.append(el('h3','',title),el('p','lp-copy',hint),picks,search,results,browseBox);if(advanced){const tools=el('details');tools.append(el('summary','','도구 더 보기'),chip('전체 라이브러리 및 일괄 도구 열기',()=>advanced(kind)));box.append(tools);}return box;
 };
 root.append(section('terms','성인 관심사','중요한 것만 추가하세요. 각 항목은 관심사, 경계, 비공개 사실이 될 수 있으며 이 목록을 모두 채울 필요는 없습니다.'),section('species','종족','캐릭터가 끌리는 종족입니다. 탐색에서 보여 주는 상대와는 별개입니다.'),bar);
 onChange();
 if(busy)for(const control of root.querySelectorAll<HTMLInputElement>('input,select,button'))control.disabled=true;
 return root;
}
