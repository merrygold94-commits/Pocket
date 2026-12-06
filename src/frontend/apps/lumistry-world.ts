import {worldPreferenceVocabulary} from './lumistry-adult-preferences.js';
import {el,button} from '../shared.js';
import {SPECIES_CATALOG,speciesDiscovery,emptyWorldGuide,presetWorld,WORLD_PRESETS,WORLD_PRESENTATION_KEYS,normalizeWorldGuide,speciesCompatible} from '../../domain/lumistry-world-catalog.js';
import {applyWorldReview,type WorldReview} from '../../domain/lumistry-world-reading.js';
import type {DatingHost} from './lumistry.js';
import {WORLD_CAPABILITIES,type PopulationWorld} from '../../domain/lumistry-world-core.js';
const input=(label:string,value:string,change:(v:string)=>void,textarea=false)=>{const row=el('label','lp-label',label),field=el(textarea?'textarea':'input','lp-input') as HTMLInputElement;field.value=value;field.addEventListener('input',()=>change(field.value));row.append(field);return row;};
const action=(label:string,fn:()=>void)=>{const b=button(label,'lp-button');b.addEventListener('click',fn);return b;};
const toggle=(label:string,checked:boolean,change:(v:boolean)=>void)=>{const row=el('label','lp-row'),box=el('input');box.type='checkbox';box.checked=checked;box.addEventListener('change',()=>change(box.checked));row.append(box,el('span','',label));return row;};
export function worldGuideEditor(h:DatingHost,world:PopulationWorld):HTMLElement {
 const d=h.state.lumistry![h.state.pocketPersonaActorId],guide=h.ui.worldGuideDraft||=normalizeWorldGuide(d.worldGuide)||emptyWorldGuide(),box=el('section','lp-stack lumistry-world-guide');
 const summary=el('details');summary.dataset.lumistryDetail='world-summary';summary.append(el('summary','','세계관 요약'),input('승인된 세계관 요약',h.ui.worldContextDraft??d.worldContext,v=>h.ui.worldContextDraft=v,true));box.append(summary);
 const select=el('select','lp-select');select.setAttribute('aria-label','배경 프리셋');select.append(el('option','','배경 프리셋 선택'));for(const p of WORLD_PRESETS){const option=el('option','',p.label);option.value=p.id;select.append(option);}
 const presets=el('details');presets.dataset.lumistryDetail='world-presets';presets.append(el('summary','','배경 프리셋으로 시작'));presets.append(select,action('프리셋을 초안에 적용',()=>{const p=presetWorld(select.value);if(!p)return;h.ui.populationWorldDraft=p.world;h.ui.worldGuideDraft=p.guide;h.ui.worldContextDraft||=p.world.kind+' 배경: '+WORLD_PRESETS.find(v=>v.id===select.value)!.label;h.render();}),el('p','lp-copy','프리셋은 수정할 수 있는 선택지일 뿐, 스토리에서 추론한 사실이 아닙니다. 이 설정 초안만 바뀌며, 적용하려면 ‘세계관 및 인물 저장’을 누르세요.'));box.append(presets);
 const modes=el('select','lp-select'),discovery=speciesDiscovery(guide);modes.setAttribute('aria-label','종족 탐색 모드');
 for(const [value,label] of [['strict_reviewed','엄격 · 검토된 목록만'],['lore_adaptive','설정 적응형 · 출처가 있는 추가분 검토'],['creative_discovery_opt_in','창의적 탐색 · 새로 만든 후보는 승인 필요']]){const option=el('option','',label);option.value=value;option.selected=discovery.mode===value;modes.append(option);}
 modes.addEventListener('change',()=>{guide.discovery={...discovery,mode:modes.value as typeof discovery.mode};h.render();});
 const species=el('details','lumistry-species-palette');species.dataset.lumistryDetail='species-palette';species.append(el('summary','',`종족 목록 · ${guide.species.length}개 선택됨`),el('p','lp-copy','이곳에 사는 성인 지성 종족을 고르세요. 신체 구조와 피부, 털, 비늘 설정은 새 캐릭터와 사진의 기준이 됩니다. 저장된 인물의 정체성은 유지됩니다.'));
 const generation=el('details');generation.dataset.lumistryDetail='species-generation';generation.append(el('summary','','새 종족을 고르는 방식'),el('label','lp-label','종족 탐색'),modes,el('p','lp-copy','설정 적응형은 검토된 스토리 근거를 사용합니다. 엄격 모드는 선택한 목록만 사용합니다. 창의적 탐색은 승인을 받아 새로운 종족을 제안할 수 있습니다. ‘더 찾기’를 누르기 전에는 아무것도 시작되지 않습니다.'));
 if(discovery.mode==='creative_discovery_opt_in')generation.append(input('창의적 후보 비율(%)',String(discovery.creativePercent),v=>guide.discovery={...speciesDiscovery(guide),creativePercent:Number(v)}),input('이 세계관의 창의적 종족 제약',discovery.constraints,v=>guide.discovery={...speciesDiscovery(guide),constraints:v},true));
 const library=el('div','lp-stack'),search=el('input','lp-input'),family=el('select','lp-select'),selectedOnly=el('input');search.type='search';search.placeholder='종족 검색';search.setAttribute('aria-label','종족 템플릿 검색');family.setAttribute('aria-label','종족 템플릿 그룹');const allGroups=el('option','','모든 그룹');allGroups.value='';family.append(allGroups);for(const name of [...new Set([...guide.species,...SPECIES_CATALOG].map(s=>s.group||s.family))]){const o=el('option','',name);o.value=name;family.append(o);}selectedOnly.type='checkbox';selectedOnly.checked=true;const selectedLabel=el('label','lp-row');selectedLabel.append(selectedOnly,el('span','','선택된 항목만 보기'));const count=el('p','lp-copy'),results=el('div','lp-stack lumistry-catalog-results'),more=action('종족 더 보기',()=>{limit+=24;refresh();}),browse=action('종족 라이브러리 둘러보기',()=>{selectedOnly.checked=false;search.value='';family.value='';limit=24;refresh();});let limit=24;
 const refresh=()=>{
  results.replaceChildren();
  // Include reviewed custom species alongside catalog entries, without duplicate IDs.
  const entries=[...guide.species,...SPECIES_CATALOG.filter(s=>!guide.species.some(v=>v.id===s.id))];
  const query=search.value.toLowerCase(),filtered=entries.filter(s=>(!family.value||(s.group||s.family)===family.value)&&(!selectedOnly.checked||guide.species.some(v=>v.id===s.id))&&[s.label,s.id,s.appearance].some(v=>v.toLowerCase().includes(query)));
  count.textContent=`${guide.species.length}개 사용 중 · 일치하는 템플릿 ${filtered.length}개. 세계관당 최대 80개.`;
  if(!filtered.length)results.append(el('p','lp-copy',selectedOnly.checked?'일치하는 선택된 종족이 없습니다. 검색하거나 라이브러리를 둘러보며 추가하세요.':'검색과 일치하는 종족이 없습니다.'));
  for(const s of filtered.slice(0,limit)){
   const accepted=guide.species.find(v=>v.id===s.id),row=el('div','lp-stack lumistry-catalog-record');
   row.append(toggle(s.label,!!accepted,on=>{if(on&&guide.species.length>=80)return;guide.species=guide.species.filter(v=>v.id!==s.id);if(on)guide.species.push({...s});refresh();}));
   const checkbox=row.querySelector('input')!;checkbox.disabled=!accepted&&guide.species.length>=80;row.title=s.appearance;
   if(accepted){
    const anatomy=el('details');anatomy.dataset.lumistryDetail='species-anatomy-'+s.id;anatomy.append(el('summary','','신체 구조 수정 · '+s.label));
    anatomy.append(input(s.label+' 신체 구조',accepted.appearance,v=>accepted.appearance=v,true),input(s.label+' 성인 최소 나이 (검토된 설정에서만)',String(accepted.minAdultAge||18),v=>accepted.minAdultAge=Number(v)),input(s.label+' 필요 요소 키 (쉼표로 구분, 선택)',(accepted.requiredCapabilities||[]).join(', '),v=>{accepted.requiredCapabilities=v.split(',').map(s=>s.trim()).filter(Boolean) as typeof WORLD_CAPABILITIES[number][];}));
    row.append(anatomy);
    if(!speciesCompatible(accepted,world))row.append(el('p','lp-copy',s.label+'에 필요한 요소가 이 세계관에서 켜져 있지 않습니다.'));
   }
   results.append(row);
  }
  more.hidden=filtered.length<=limit;browse.hidden=!selectedOnly.checked;species.querySelector('summary')!.textContent=`종족 목록 · ${guide.species.length}개 선택됨`;
 };
 search.addEventListener('input',()=>{limit=24;if(search.value.trim())selectedOnly.checked=false;refresh();});family.addEventListener('change',()=>{limit=24;if(family.value)selectedOnly.checked=false;refresh();});selectedOnly.addEventListener('change',()=>{limit=24;refresh();});library.append(search,family,selectedLabel,count,results,more,browse);species.append(library,generation);let speciesReady=false;const materializeSpecies=()=>{if(species.open&&!speciesReady){speciesReady=true;refresh();}};species.addEventListener('toggle',materializeSpecies);species.addEventListener('lumistry:materialize',materializeSpecies);
 const custom=el('details');custom.dataset.lumistryDetail='custom-species';custom.append(el('summary','','사용자 지정 종족 추가'));
 let customName='',customAnatomy='';custom.append(input('사용자 지정 종족 이름','',v=>customName=v),input('사용자 지정 성인 지성 종족의 신체 구조','',v=>customAnatomy=v,true),action('사용자 지정 종족 추가',()=>{if(!customName.trim()||!customAnatomy.trim()||guide.species.length>=80)return;let hash=2166136261;for(const char of customName)hash=Math.imul(hash^char.charCodeAt(0),16777619);const id='custom_'+(customName.toLowerCase().replace(/[^a-z0-9]+/g,'_').slice(0,25)||'species')+'_'+(hash>>>0).toString(16);if(guide.species.some(s=>s.id===id))return;guide.species.push({id,label:customName.trim(),family:'custom',appearance:customAnatomy.trim()});h.render();}));
 for(const profile of d.profiles){const c=profile.creationPlan?.creativeSpecies;if(c?.status==='accepted'&&c.definition&&!guide.species.some(s=>s.id===c.definition!.id))custom.append(action(profile.alias+'의 '+c.definition.label+' 종족을 이 세계관 초안에 추가',()=>{if(guide.species.length>=80)return;guide.species.push(structuredClone(c.definition!));refresh();}),el('p','lp-copy','이 별도 선택은 ‘세계관 및 인물 저장’ 후에야 이후 인구 선택에 반영됩니다.'));}
 species.append(custom);box.append(species);
 const presentation=el('details');presentation.append(el('summary','','복장, 주변 환경 및 이미지 매체'));
 const presentationLabels:Record<string,string>={attire:'복장',architecture:'건축',technology:'기술',magic:'마법',languages:'언어',medium:'이미지 매체'};
 for(const key of WORLD_PRESENTATION_KEYS)presentation.append(input(presentationLabels[key]||key,guide[key],v=>guide[key]=v,true));presentation.append(el('p','lp-copy','승인된 이 세부 사항은 새 인물 자료, 사진 설명, 최종 렌더링의 기준이 됩니다. 이미지를 사진, 초상화, 마법 형상 중 무엇으로 할지 고르세요. 이 앱이 현대 기술을 전제하지는 않습니다.'));box.append(presentation);
 const vocabulary=el('details');vocabulary.dataset.lumistryDetail='world-vocabulary';vocabulary.append(el('summary','','호환되는 성인 주제 용어'));let vocabularyBuilt=false;const materializeVocabulary=()=>{if(!vocabulary.open||vocabularyBuilt)return;vocabularyBuilt=true;vocabulary.append(worldPreferenceVocabulary(world,guide.intimacyIds,ids=>guide.intimacyIds=ids,{mode:guide.vocabulary||'custom',change:v=>guide.vocabulary=v}));};vocabulary.addEventListener('toggle',materializeVocabulary);vocabulary.addEventListener('lumistry:materialize',materializeVocabulary);box.append(vocabulary);
 const fields=el('details');fields.append(el('summary','','사용자 지정 배경 카테고리'));
 h.ui.worldFieldsDraft||=structuredClone(d.worldFields);
 for(const field of h.ui.worldFieldsDraft){fields.append(input('카테고리 키',field.key,v=>field.key=v),input('카테고리 이름',field.label,v=>field.label=v),input('옵션 (쉼표로 구분)',field.options.join(', '),v=>field.options=v.split(',').map(v=>v.trim()).filter(Boolean)),action(field.label+' 카테고리 삭제',()=>{h.ui.worldFieldsDraft=h.ui.worldFieldsDraft!.filter(v=>v!==field);h.render();}));}
 fields.append(action('배경 카테고리 추가',()=>{h.ui.worldFieldsDraft!.push({key:'',label:'',options:[]});h.render();}));box.append(fields);
 return box;
}
export function worldReviewEditor(h:DatingHost,review:WorldReview):HTMLElement {
 const box=el('section','lp-card lp-stack lumistry-world-review');box.append(el('h2','lp-title','배경 제안 검토'),el('p','lp-copy','근거가 있는 제안은 승인된 선택과 충돌하지 않는 한 기본으로 선택됩니다. 근거가 없거나 불확실한 제안은 직접 선택해야 합니다. 수락하기 전에는 아무것도 적용되지 않습니다.'));
 for(const warning of review.warnings)box.append(el('p','lp-copy',warning));
 const coverage=el('details');coverage.append(el('summary','','읽은 내용'));
 for(const s of review.coverage)coverage.append(el('p','lp-copy',s.label+' · '+s.includedCharacters+' / '+s.originalCharacters+'자 읽음'+(s.truncated?' · 잘림':'')));box.append(coverage);
 for(const p of review.proposals){const card=el('details');card.append(el('summary','',`${p.supported?'근거 있음':'불확실 / 근거 없음'} · ${p.kind} · ${p.label||p.key||p.value.slice(0,90)}`),toggle('이 제안 사용',p.selected,v=>p.selected=v));if(p.kind==='context'||p.kind==='presentation')card.append(input('제안 내용',p.value,v=>p.value=v,true));else card.append(el('p','lp-copy',(p.value||p.options.join(', '))+(p.minAdultAge?' · 성인 최소 나이: '+p.minAdultAge:'')));for(const e of p.evidence)card.append(el('blockquote','lp-copy',(review.coverage.find(s=>s.id===e.sourceId)?.label||e.sourceId)+': “'+e.quote+'”'));box.append(card);}
 const accept=action('선택한 제안 수락',()=>{try{if(!review.proposals.some(p=>p.selected)){h.ui.status='선택된 제안이 없습니다. 승인된 설정은 그대로 유지되었습니다.';h.render();return;}const d=h.state.lumistry![h.state.pocketPersonaActorId],next=applyWorldReview(d,review);h.action('world_accept',{...next,baseline:review.baseline});}catch(error){h.ui.error=error instanceof Error?error.message:String(error);h.render();}});accept.disabled=h.ui.busy||!!h.ui.profileBusy;box.append(accept,action('모델로 다시 분석',()=>h.action('world',{forceRefresh:true,extraEvidence:h.ui.worldEvidenceDraft})),action('제안 버리기',()=>{h.ui.worldReview=undefined;h.ui.world=undefined;h.render();}));return box;
}
