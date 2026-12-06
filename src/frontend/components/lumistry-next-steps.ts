import {renderLoveMeter} from './lumistry-love.js';
import { connectionHistory } from '../../domain/lumistry-connection-tools.js';
import { nearbyEncounterPossible } from '../../domain/lumistry-location.js';
import { rememberedClaims, voiceObservations, settledMessage } from '../../domain/lumistry-experience-tools.js';
import type { PhoneState } from '../../types.js';
import { activeDatingMatch, needsStarter, openingStarters, dateActivities, invitationText, agreedDates, type DateInvitationDraft } from '../../domain/lumistry-discovery-view.js';
import { snapshotActivityClock } from '../../domain/activity-clock.js';
import { el, button } from '../shared.js';
export interface DatingNextSteps {
    toolsOpen?:boolean;
    note?: {
        messageId: string;
        quote: string;
        kind: string;
        field: string;
        value: string;
        baseline: string;
        dirty: boolean;
        open?: boolean;
        parentOpen?: boolean;
        lifeOpen?: boolean;
    };
    scope?: string;
    planner?: DateInvitationDraft;
    pending?: string;
}
export interface NextStepsHost {
    visible?:boolean;
    state: PhoneState;
    owner: string;
    conversationId: string;
    ui: DatingNextSteps;
    action?(action: string, payload?: Record<string, unknown>): void;
    valid(): boolean;
    draft(): string;
    stage(value: string): void;
    render(): void;
    openTimeline(id: string): void;
}
const action = (label: string, run: () => void) => { const b = button(label, 'lp-button'); b.type = 'button'; b.addEventListener('click', run); return b; };
/** Closed by default, with lazy content so hidden panels consume no chat area or change animation receipts. */
export function renderDatingNextSteps(h:NextStepsHost):HTMLElement {
 const root=el('div','lumistry-chat-tools'),m=activeDatingMatch(h.state,h.owner,h.conversationId);
 if(!m||!h.valid()){h.ui.toolsOpen=false;return root;}
 const scope=JSON.stringify([h.state.chatId,h.state.characterId,h.owner,h.conversationId]);
 if(h.ui.scope!==scope){h.ui.scope=scope;h.ui.toolsOpen=false;h.ui.planner=undefined;h.ui.pending=undefined;h.ui.note=undefined;}
 const toggle=action(h.ui.toolsOpen?'관계 도구 닫기':'관계 도구',()=>{if(!h.valid()||h.ui.scope!==scope)return;h.ui.toolsOpen=!h.ui.toolsOpen;h.render();});toggle.classList.add('lumistry-chat-tools-toggle');toggle.setAttribute('aria-expanded',String(!!h.ui.toolsOpen));root.append(toggle);
 if(h.ui.toolsOpen){const panel=el('section','lumistry-chat-tools-panel');panel.setAttribute('aria-label','관계 도구');panel.append(renderLoveMeter(h.state,m.p.id,h.action,false,h.visible!==false),renderDatingToolsContent(h));root.append(panel);}
 return root;
}
function renderDatingToolsContent(h: NextStepsHost): HTMLElement {
    const box = el('div', 'lumistry-next-steps');
    const m = activeDatingMatch(h.state, h.owner, h.conversationId);
    if (!m || !h.valid()) {
        h.ui.scope = undefined;
        h.ui.planner = undefined;
        h.ui.pending = undefined;
        h.ui.note = undefined;
        return box;
    }
    const scope = JSON.stringify([h.state.chatId, h.state.characterId, h.owner, h.conversationId]);
    if (h.ui.scope !== scope) {
        h.ui.scope = scope;
        h.ui.planner = undefined;
        h.ui.pending = undefined;
        h.ui.note = undefined;
    }
    const stage = (text: string) => {
        if (!h.valid())
            return;
        if (h.draft().trim()) {
            h.ui.pending = text;
            h.render();
        }
        else {
            h.stage(text);
            h.ui.pending = undefined;
            h.ui.planner = undefined;
            h.render();
        }
    };
    if (h.ui.pending) {
        const pending = h.ui.pending;
        const review = el('section', 'lumistry-stage-review');
        review.setAttribute('aria-label', '초안 변경사항 검토');
        review.append(el('p', '', '입력창에 이미 작성 중인 텍스트가 있습니다.'), el('p', '', h.ui.pending));
        const actionLabels: Record<string, string> = { '초안에 추가': '작성 중인 내용에 추가', '초안 덮어쓰기': '내용 대체', '취소': '취소' };
        for (const label of ['초안에 추가', '초안 덮어쓰기', '취소'])
            review.append(action(actionLabels[label] || label, () => {
                if (!h.valid() || h.ui.pending !== pending)
                    return;
                if (label !== '취소')
                    h.stage(label === '초안에 추가' ? h.draft() + '\n\n' + pending : pending);
                h.ui.pending = undefined;
                if (label !== '취소')
                    h.ui.planner = undefined;
                h.render();
            }));
        box.append(review);
        return box;
    }
    if (h.ui.planner) {
        const v = h.ui.planner;
        const editor = el('section', 'lumistry-date-editor');
        editor.setAttribute('aria-label', '데이트 계획하기');
        editor.append(el('strong', '', '데이트 계획하기'), el('p', '', '초대장을 준비합니다. 채팅에서 양쪽 모두 동의해야 데이트가 성사됩니다.'));
        const use = action('초대장 사용', () => {
            if (h.ui.planner === v && v.activity.trim())
                stage(invitationText(v));
        });
        use.disabled = !v.activity.trim();
        for (const [key, label] of [['activity', '활동 내용'], ['place', '장소 (선택)'], ['when', '시간 (스토리 시각)']] as const) {
            const wrap = el('label', 'lp-field'), input = el('input');
            input.value = v[key];
            input.type = 'text';
            if (key === 'activity') {
                input.required = true;
                input.setAttribute('aria-required', 'true');
            }
            input.addEventListener('input', () => {
                v[key] = input.value;
                if (key === 'activity')
                    use.disabled = !input.value.trim();
            });
            wrap.append(document.createTextNode(label), input);
            editor.append(wrap);
        }
        const choices = el('div', 'lumistry-actions');
        for (const idea of dateActivities(m.d, m.p))
            choices.append(action(idea, () => {
                if (!h.valid() || h.ui.planner !== v)
                    return;
                v.activity = idea;
                h.render();
            }));
        editor.append(choices);
        const clock = snapshotActivityClock(h.state);
        editor.append(el('p', 'lp-copy', clock.storyAt ? `Story clock: ${clock.storyAt}` : clock.storyTimeLabel ? `Story time: ${clock.storyTimeLabel}` : '스토리 달력 정보가 없습니다. 원하는 시간대를 직접 적어주세요.'));
        editor.append(use, action('취소', () => {
            if (!h.valid() || h.ui.planner !== v)
                return;
            h.ui.planner = undefined;
            h.render();
        }));
        box.append(editor);
        return box;
    }
    const more = el('details', 'lumistry-chat-next');
    more.append(el('summary', '', '대화 주제 추천'));
    if (needsStarter(h.state, h.owner, h.conversationId)) {
        more.append(el('p', '', '상대의 공개 프로필에 있는 내용으로 가볍게 시작해 보세요.'));
        for (const text of openingStarters(m.p, m.d.populationWorld))
            more.append(action(text, () => stage(text)));
    }
    const recent = m.c.messages.filter(m=>settledMessage(m,h.state)).slice(-4);
    if (recent.length) {
        const recap = el('details');
        recap.append(el('summary', '', '마지막 대화 지점'));
        for (const message of recent)
            recap.append(el('p', '', (message.sender === 'persona' ? 'You: ' : m.p.alias + ': ') + (message.text || message.datingPhoto?.description || '사진 첨부')));
        more.append(recap);
    }
    const connection = connectionHistory(h.state, h.owner, h.conversationId);
    if (connection) {
        const history = el('details');
        history.append(el('summary', '', '현재 대화'), el('p', '', connection.rhythm));
        if (connection.pause)
            history.append(el('p', '', 'Pocket이 이 대화를 일시정지 상태로 기록했습니다. 답장이 없다고 해서 거절을 의미하지는 않습니다.'));
        if (connection.matchedStoryAt || connection.matchedStoryLabel)
            history.append(el('p', '', `Recorded story time at matching: ${connection.matchedStoryAt || connection.matchedStoryLabel}`));
        if (connection.daysSinceMatch !== undefined)
            history.append(el('p', '', `${connection.daysSinceMatch} story days since the recorded match. No inactivity penalty applies.`));
        for (const e of connection.completed)
            history.append(el('p', '', `Established completed event: ${e.title}${e.whenText ? ' — ' + e.whenText : ''}`));
        if (connection.canReflect)
            history.append(action('다녀온 데이트에 대해 이야기하기', () => stage('I have been thinking about our time together. What did you think of it?')));
        more.append(history);
    }
    const relationship = el('details');
    relationship.append(el('summary', '', '우리 관계에 대해 이야기하기'));
    for (const [label, text] of [['천천히 알아가기', 'Would you be interested in taking this slowly and getting to know each other first?'], ['가벼운 만남에 대해 묻기', 'Would casual dating be something you would want, or are you looking for something different?'], ['진지한 관계에 대한 생각 묻기', 'What would you want from a longer-term connection, if we get there?'], ['서로에게만 집중할지 묻기', 'How do you feel about exclusivity and seeing other people? You can keep anything private that you do not want to share.'], ['마무리 인사 작성하기', 'I do not want to continue this dating connection. I wanted to say that clearly rather than leave you guessing.']] as const)
        relationship.append(action(label, () => stage(text)));
    relationship.append(el('p', '', '수정 가능한 추천 질문이거나 직접 작성하는 메시지입니다. 자동으로 관계를 확정하거나, 경쟁자를 드러내거나, 스스로 전송되거나 매치를 종료하지 않습니다.'));
    if (h.action) {
        if (nearbyEncounterPossible(m.p, m.d))
            relationship.append(action('우연한 마주침 허용하기', () => {
                if (h.valid())
                    h.action!('encounter', { profileId: m.p.id });
            }));
        const end = el('details');
        end.append(el('summary', '', '이 매치 종료하기'), el('p', '', '이 데이팅 대화를 보관하고 답장을 중단합니다. 대화 기록은 유지되며, 변경된 약속은 타임라인에서 직접 확인할 수 있습니다.'), action('매치 종료 확인', () => {
            if (h.valid())
                h.action!('unmatch', { profileId: m.p.id });
        }));
        relationship.append(end);
    }
    more.append(relationship);
    const photos = el('details');
    photos.append(el('summary', '', '사진 및 순간 공유'));
    for (const [label, text] of [['지금 뭐 하는지 사진 묻기', 'Would you like to share a photo of what you are up to? Only if you feel like it.'], ['특별한 순간의 사진 요청하기', 'Would you like to send a photo from an occasion you choose? No pressure.'], ['받은 사진에 대해 물어보기', "What's the story behind the photo you sent?"]] as const) {
        if (label === '받은 사진에 대해 물어보기' && !m.c.messages.some(x => settledMessage(x,h.state) && x.sender !== 'persona' && x.datingPhoto))
            continue;
        photos.append(action(label, () => stage(text)));
    }
    more.append(photos);
    if (h.action) {
        const shared = el('details');
        shared.append(el('summary', '', '상대가 해준 말 기억하기'), el('p', '', '상대가 한 말을 대화 메모로 정확히 저장합니다. 이는 상대의 발언 기록이며 새로운 직업·위치·만남·관계의 확정 증거는 아닙니다.'));
        const select = el('select', 'lp-select');
        select.setAttribute('aria-label', '상대의 발언');
        const messages = m.c.messages.filter(x => settledMessage(x,h.state) && (x.senderActorId || x.senderContactId) === m.p.contactId && x.text).slice(-8);
        const note = h.ui.note ||= { messageId: messages[0]?.id || '', quote: messages[0] && messages[0].text.length <= 800 ? messages[0].text : '', kind: 'life', field: 'work', value: '', baseline: '', dirty: false };
        shared.open = note.open ?? note.dirty;
        more.open = note.parentOpen ?? (more.open || note.dirty);
        shared.querySelector('summary')!.addEventListener('click', () => { note.open = !shared.open; });
        more.querySelector('summary')!.addEventListener('click', () => { note.parentOpen = !more.open; });
        for (const msg of messages) {
            const option = el('option', '', msg.text.length > 100 ? msg.text.slice(0, 100) + '…' : msg.text);
            option.value = msg.id;
            select.append(option);
        }
        if (note.messageId && !messages.some(x => x.id === note.messageId)) {
            const missing = el('option', '', '선택한 발언을 더 이상 사용할 수 없습니다');
            missing.value = note.messageId;
            select.append(missing);
        }
        select.value = note.messageId;
        const quote = el('textarea', 'lp-textarea');
        quote.setAttribute('aria-label', '정확한 인용문');
        quote.maxLength = 800;
        quote.value = note.quote;
        quote.addEventListener('input', () => { note.quote = quote.value; note.dirty = true; updateNoteControls(); });
        select.addEventListener('change', () => { const msg = messages.find(x => x.id === select.value); note.messageId = select.value; quote.value = note.quote = msg && msg.text.length <= 800 ? msg.text : ''; note.dirty = true; note.value = ''; value.value = ''; note.baseline = ''; updateNoteControls(); });
        const kind = el('select', 'lp-select');
        kind.setAttribute('aria-label', '메모 카테고리');
        for (const value of ['life', 'place', 'routine', 'companion', 'style']) {
            const option = el('option', '', value);
            option.value = value;
            kind.append(option);
        }
        kind.value = note.kind;
        kind.addEventListener('change', () => { note.kind = kind.value; note.dirty = true; });
        const save = action('이 발언 기억하기', () => {
            if (h.valid())
                h.action!('tools_note', { conversationId: h.conversationId, messageId: select.value, kind: kind.value, quote: quote.value });
        });
        save.disabled = !messages.some(x => x.id === note.messageId);
        shared.append(select, quote, kind, save);
        for (const n of rememberedClaims(h.state, h.owner, h.conversationId))
            shared.append(el('p', '', n.kind + ': ' + n.quote));
        const life = el('details');
        life.append(el('summary', '', '현재 생활 변화 검토'), el('p', '', 'For a Lumistry-created person, explicitly accept a current work, home, routine or pressure value they have already stated. Creation provenance, identity, public profile and relationship stay intact. Established Bank characters use their native editor.'));
        const field = el('select', 'lp-select');
        field.setAttribute('aria-label', '현재 생활 항목');
        for (const key of ['work', 'residence', 'routine', 'pressure']) {
            const o = el('option', '', key);
            o.value = key;
            field.append(o);
        }
        field.value = note.field;
        field.addEventListener('change', () => { note.field = field.value; note.dirty = true; });
        const value = el('input', 'lp-input');
        value.setAttribute('aria-label', '인용문에서 추출한 새 내용');
        value.maxLength = 800;
        value.value = note.value;
        value.addEventListener('input', () => { note.value = value.value; note.dirty = true; note.baseline ||= JSON.stringify([m.p.privateFields, m.p.development?.revision]); updateNoteControls(); });
        life.open = note.lifeOpen ?? !!note.value;
        life.querySelector('summary')!.addEventListener('click', () => { note.lifeOpen = !life.open; });
        const accept = action('언급된 현재 생활 정보 수락', () => {
            if (h.valid())
                h.action!('tools_life_update', { profileId: m.p.id, conversationId: h.conversationId, messageId: select.value, quote: quote.value, field: field.value, value: value.value, baseline: note.baseline, confirm: true });
        });
        accept.disabled = !m.p.id.startsWith('dating_npc_') || !m.p.development || !messages.some(x => x.id === note.messageId) || !note.value.trim();
        const stale = el('p', '', '이 양식이 열려 있는 동안 저장된 캐릭터 정보가 변경되었습니다. 작성 중인 내용은 유지되며, 수락하기 전에 양식을 비우고 새 기준을 확인하세요.');
        const updateNoteControls = () => { const source = messages.find(x => x.id === note.messageId); const valid = !!source && !!note.quote.trim() && source.text.includes(note.quote); save.disabled = !valid; const changed = !!note.baseline && note.baseline !== JSON.stringify([m.p.privateFields, m.p.development?.revision]); stale.hidden = !changed; accept.disabled = !valid || !m.p.id.startsWith('dating_npc_') || !m.p.development || !note.value.trim() || !note.quote.includes(note.value) || changed || !note.baseline; };
        life.append(field, value, stale, accept);
        updateNoteControls();
        shared.append(life, action('저장 안 된 양식 지우기', () => {
            if (!h.valid())
                return;
            h.ui.note = undefined;
            h.render();
        }));
        more.append(shared);
        const voice = el('details');
        voice.append(el('summary', '', '목소리 및 대화 연습'), el('pre', '', JSON.stringify(voiceObservations(h.state, h.owner, h.conversationId), null, 2)));
        if (m.d.generationSettings.experience?.voiceLab && m.p.development)
            voice.append(action('대화 연습 · 모델 1회 요청, 공식 스토리 미반영', () => {
                if (h.valid())
                    h.action!('voice_lab', { profileId: m.p.id });
            }));
        if (m.p.development?.voiceLab)
            voice.append(el('p', '', '비공개 연습 전용입니다. 이 대사들은 실제로 전송되지 않았으며 어떤 사건도 발생시키지 않습니다.'), el('pre', '', m.p.development.voiceLab.text));
        more.append(voice);
    }
    more.append(action('데이트 계획하기', () => {
        if (!h.valid())
            return;
        h.ui.planner = { activity: '', place: '', when: '' };
        h.render();
    }));
    more.append(renderAgreedDateSummaries(h.state, h.owner, h.conversationId, id => {
        if (h.valid())
            h.openTimeline(id);
    }));
    box.append(more);
    return box;
}
export function renderAgreedDateSummaries(state: PhoneState, owner: string, id: string, open: (id: string) => void): HTMLElement {
    const box = el('div', 'lumistry-agreed-plans');
    for (const row of agreedDates(state, owner, id)) {
        const summary = el('div', 'lumistry-agreed-plan');
        summary.append(el('p', '', `Agreed plan: ${row.event.title}${row.event.whenText ? ' — ' + row.event.whenText : ''}. Attendance is not established.`));
        if (row.timeline)
            summary.append(action('일정 열기', () => {
                const current = agreedDates(state, owner, id).find(x => x.event.id === row.event.id);
                if (current?.timeline)
                    open(current.timeline.id);
            }));
        box.append(summary);
    }
    return box;
}
