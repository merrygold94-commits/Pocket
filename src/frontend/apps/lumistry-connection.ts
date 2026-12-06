import {normalizeAuthoringPolicy} from '../../domain/authoring-policy.js';
import {button,el} from '../shared.js';
import type {DatingHost} from './lumistry.js';

function persist(h:DatingHost,patch:Partial<ReturnType<typeof normalizeAuthoringPolicy>>):void {
 const settings={...normalizeAuthoringPolicy(h.connectionSettings),...patch};
 h.connectionSettings=settings;h.saveConnectionSettings?.(settings);
}

export function connectionOverrideControls(h:DatingHost):HTMLElement {
 const box=el('section','lp-card lp-stack'),label=el('label','lp-row'),input=el('input');
 const settings=normalizeAuthoringPolicy(h.connectionSettings);
 input.type='checkbox';input.checked=settings.overrideConnection;input.disabled=!h.saveConnectionSettings;
 input.addEventListener('change',()=>{persist(h,{overrideConnection:input.checked});});
 label.append(input,el('span','','앱 전용 연결 설정 사용'));
 const open=button('연결 설정','lp-button');open.addEventListener('click',()=>{h.ui.settingsPage='connection';h.ui.tab='settings';h.render();});
 box.append(label,el('p','lp-copy','Lumistry의 텍스트 생성과 채팅에 적용됩니다. 끄면 Pocket의 연결과 모델을 따르며, 앱 전용 설정은 그대로 저장됩니다. 이미지 생성은 Pocket의 이미지 설정을 사용합니다. 변경 사항은 즉시 저장됩니다.'),open);
 return box;
}

export function renderLumistryConnection(h:DatingHost):HTMLElement {
 const box=el('section','lp-stack');box.append(el('h1','lp-title','연결'));
 const controls=connectionOverrideControls(h);controls.querySelector('button')?.remove();box.append(controls);
 let settings=normalizeAuthoringPolicy(h.connectionSettings);
 const save=(patch:Partial<typeof settings>)=>{persist(h,patch);settings=normalizeAuthoringPolicy(h.connectionSettings);};
 const fields=el('fieldset','lp-card lp-stack');fields.append(el('legend','','앱 연결'));
 fields.disabled=!settings.overrideConnection||!h.saveConnectionSettings;
 const connection=el('select','lp-select');connection.append(new Option('연결을 선택하세요',''));
 for(const entry of h.connections||[])connection.append(new Option(`${entry.name} · ${entry.model||entry.provider}`,entry.id));
 if(settings.connectionId&&!(h.connections||[]).some(c=>c.id===settings.connectionId))connection.append(new Option('저장된 연결 (사용할 수 없음)',settings.connectionId));
 connection.value=settings.connectionId;
 const connectionLabel=el('label','lp-label','연결 프로필');connectionLabel.append(connection);
 const model=el('input','lp-input');model.value=settings.model;model.placeholder='연결의 모델 사용';
 const modelLabel=el('label','lp-label','모델 지정');modelLabel.append(model);
 connection.addEventListener('change',()=>{model.value='';save({connectionId:connection.value,model:''});});
 model.addEventListener('change',()=>save({model:model.value.trim()}));
 fields.append(connectionLabel,modelLabel,el('p','lp-copy','모델을 비워 두면 선택한 연결의 모델을 사용합니다. 사용할 수 없는 연결은 다른 제공자로 바꾸지 않고 오류를 표시합니다.'));
 const toggle=controls.querySelector('input')!;
 toggle.addEventListener('change',()=>{settings.overrideConnection=toggle.checked;fields.disabled=!toggle.checked||!h.saveConnectionSettings;});
 box.append(fields);
 const authoring=el('section','lp-card lp-stack');authoring.append(el('h2','lp-title','프로필 작성'),el('p','lp-copy','이 설정은 연결 전환과 별개로 프로필 작성과 이미지 분석에 적용됩니다. 채팅은 Pocket의 추론 및 출력 설정을 그대로 사용합니다.'));
 for(const [key,title,options] of [
  ['reasoning','추론 강도',[['inherit','연결 설정 따르기'],['off','끔'],['low','낮음']]],
  ['transport','응답 방식',[['response','전체 응답'],['stream','스트리밍 응답']]],
 ] as const){
  const label=el('label','lp-label',title),select=el('select','lp-select');for(const [value,name] of options)select.append(new Option(name,value));select.value=settings[key];select.disabled=!h.saveConnectionSettings;
  select.addEventListener('change',()=>save({[key]:select.value}));label.append(select);authoring.append(label);
 }
 for(const [key,title,min,max] of [['outputTokens','출력 토큰 제한 (0이면 연결 설정 따름)',0,32768],['timeoutSeconds','요청 제한 시간(초)',15,900]] as const){
  const label=el('label','lp-label',title),input=el('input','lp-input');input.type='number';input.min=String(min);input.max=String(max);input.step='1';input.value=String(settings[key]);input.disabled=!h.saveConnectionSettings;
  input.addEventListener('change',()=>{if(input.value!==''&&input.checkValidity())save({[key]:Number(input.value)});});label.append(input);authoring.append(label);
 }
 box.append(authoring);return box;
}
