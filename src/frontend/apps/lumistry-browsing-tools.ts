import { datingVisualIdentityKey } from '../../domain/lumistry-visual.js';
import type { DatingHost } from './lumistry.js';
import type { DatingProfile, DatingState } from '../../domain/lumistry.js';
import { publicDatingProfile } from '../../domain/lumistry.js';
import { publicHighlight, publicPresentationQuotes, varietyProfile, publicProfileTips, publicEvidence, sharedConversationEvidence, localQualityReport, discoveryEstimate } from '../../domain/lumistry-experience-tools.js';
import { settingsSectionState } from '../../domain/lumistry-setup.js';
import { normalizeExperience, EXPERIENCE_PRESETS } from '../../domain/lumistry-experience.js';
import { el, button } from '../shared.js';
const act = (label: string, fn: () => void) => { const b = button(label, 'lp-button'); b.type = 'button'; b.addEventListener('click', fn); return b; };
export function browsingTools(h: DatingHost, d: DatingState, available: DatingProfile[]): HTMLElement {
    const box = el('details', 'lumistry-browsing-tools');
    box.append(el('summary', '', '더 다양하게 둘러보기'));
    const last = d.decisions.at(-1);
    if (last?.status === 'passed' && last.action === 'pass')
        box.append(act('마지막 넘기기 취소', () => h.action('tools_rewind', { profileId: last.profileId })));
    box.append(act('다른 사람 골라보기', () => { const current = available.find(p => p.id === h.ui.discoverPick) || available[0]; const others = available.filter(p => p.id !== current?.id); const p = varietyProfile(others, h.state.roleplayNow || h.state.roleplayClockLabel || h.owner); h.ui.discoverPick = p?.id; h.ui.discoverCollection = 'all'; h.render(); }), act(d.tools?.presentation === 'bio' ? '사진 먼저 보기' : '소개 먼저 보기', () => h.action('tools_presentation', { value: d.tools?.presentation === 'bio' ? 'photo' : 'bio' })), act(d.experiencePreferences?.paused ? '성인 주제 다시 켜기' : '성인 주제 일시 중지 · 글과 사진', () => h.action('tools_pause', { paused: !d.experiencePreferences?.paused })));
    const variety = [...box.querySelectorAll('button')].find(b => b.textContent === '다른 사람 골라보기');
    if (variety)
        variety.disabled = available.length < 2;
    const mood = el('details');
    mood.append(el('summary', '', '새 프로필의 톤'));
    const baseline = JSON.stringify(settingsSectionState(d, 'experience'));
    for (const tone of ['grounded', 'balanced', 'chaotic'] as const)
        mood.append(act(tone === 'grounded' ? '차분함' : tone === 'balanced' ? '균형' : '장난스러움', () => { h.ui.moodReview = { tone, baseline }; h.render(); }));
    if (h.ui.moodReview) {
        const draft = h.ui.moodReview;
        const review = el('section', 'lp-stack');
        review.append(el('p', '', `톤: ${d.generationSettings.experience?.tone || 'balanced'} → ${draft.tone}. 앞으로 작성되는 프로필에 적용됩니다. 저장된 범위가 대화 전용이면 이 검토에서 프로필과 대화로 함께 바뀝니다. 필터, 신원, 성인 수위, 기존 인물은 그대로 저장됩니다. ‘더 찾기’는 계속 직접 눌러야 시작됩니다.`), act('검토한 톤 적용', () => h.action('setup_direct', { group: 'experience', baseline: draft.baseline, value: { experience: { ...normalizeExperience(d.generationSettings.experience), tone: draft.tone, scope: normalizeExperience(d.generationSettings.experience).scope === 'B' ? 'C' : normalizeExperience(d.generationSettings.experience).scope, ...EXPERIENCE_PRESETS[draft.tone] } } })), act('복원할 때까지 임시 적용', () => h.action('tools_tone', { tone: draft.tone, baseline: JSON.stringify(normalizeExperience(d.generationSettings.experience)) })), act('톤 변경 취소', () => { h.ui.moodReview = undefined; h.render(); }));
        mood.append(review);
    }
    if (d.tools?.temporaryTone)
        mood.append(act('이전 톤으로 복원', () => h.action('tools_restore_tone')));
    box.append(mood);
    const work = el('details'), estimate = discoveryEstimate(d);
    work.append(el('summary', '', '‘더 찾기’가 하는 일'), el('p', '', `준비된 프로필 ${estimate.ready}개, ‘더 찾기’의 목표는 ${estimate.target}개입니다. ${estimate.deficit ? `${estimate.deficit}개를 더 추가하려면 새 프로필마다 보통 모델에 약 ${estimate.typicalCalls.join('–')}회 요청합니다.` : '이미 충분히 준비되어 있어 ‘더 찾기’로 새로 추가되는 사람은 없습니다.'} ${estimate.note}`));
    box.append(work);
    const activity = el('details');
    activity.append(el('summary', '', '활동 요약'), el('p', '', `저장된 사람 ${d.profiles.length}명 · 매치 ${d.decisions.filter(x => x.status === 'matched').length}건 · 확인이 필요한 저장 초안 ${d.discoveryJob?.slots.filter(s => s.status === 'failed').length || 0}개. 이 수치는 앱에 보관된 기록이며 온라인 접속 상태가 아닙니다.`));
    box.append(activity);
    const blocked = d.profiles.filter(p => d.tools?.blocked.includes(p.id));
    if (blocked.length) {
        const restore = el('details');
        restore.append(el('summary', '', `차단한 데이팅 프로필 · ${blocked.length}`), el('p', '', '차단을 해제해도 매치나 일반 접근 권한은 복구되지 않습니다.'));
        for (const p of blocked)
            restore.append(act(p.alias + ' 차단 해제', () => h.action('tools_unblock', { profileId: p.id })));
        box.append(restore);
    }
    return box;
}
export function profileEvidenceTools(h: DatingHost, d: DatingState, p: DatingProfile): HTMLElement {
    const box = el('details', 'lumistry-evidence-tools');
    box.append(el('summary', '', '이 카드에 대하여'));
    const highlight = publicHighlight(p, d.profiles, h.state.roleplayClockPrecision === 'exact' || h.state.roleplayClockSource === 'manual' ? (h.state.roleplayNow || '').slice(0, 10) : '');
    if (highlight)
        box.append(el('strong', '', '공개 프로필의 세부 정보'), el('p', '', highlight.text), el('small', '', 'Quoted from ' + highlight.source + '; not a live status update.'));
    const written = publicPresentationQuotes(p);
    for (const line of [...written.flags, ...written.style])
        box.append(el('p', '', `They wrote: “${line}”`));
    const added = d.tools?.published[p.id];
    if (added)
        box.append(el('p', '', `Added to your discovery pool: ${added}. This is app publication time, not an in-world signup date.`));
    const images = el('details');
    images.append(el('summary', '', '생성된 이미지 일관성 검토'), el('p', '', 'Inspect sends the selected image and relevant appearance guidance to your configured authoring model in one request. It must support vision. Cost depends on your provider. The report is advisory; it never rerenders or changes identity.'));
    p.photos.forEach((photo, index) => {
        if (photo.source.kind !== 'gallery')
            return;
        const imageId = photo.source.imageId;
        const run = act(`Inspect photo ${index + 1} · one model request`, () => h.action('image_check', { profileId: p.id, index, confirm: true }));
        run.disabled = !!h.ui.profileBusy || !h.generation;
        images.append(run);
        const report = d.tools?.imageReports?.find(r => r.profileId === p.id && r.imageId === imageId);
        if (report)
            images.append(el('p', '', report.identity === datingVisualIdentityKey(p) ? '참고용 이미지 점검이며 동일 인물임을 보장하지 않습니다.' : '이전 리포트: 점검 이후 외모가 변경되었습니다.'), el('pre', '', report.summary));
    });
    if (p.photos.length)
        box.append(images);
    const provenance = el('details');
    provenance.append(el('summary', '', '여기에는 무엇이 공개되나요?'), el('p', '', '공개 프로필과 실제로 보낸 메시지만 표시됩니다. 호감 매치가 비공개 정보 접근이나 동의를 의미하지는 않습니다.'));
    for (const fact of publicEvidence(p).slice(0, 8))
        provenance.append(el('strong', '', fact.source), el('p', '', fact.text));
    const shared = sharedConversationEvidence(h.state, h.owner, p.id);
    if (shared.length) {
        provenance.append(el('h3', '', '이 데이팅 대화에서 상대가 알려준 내용'));
        for (const m of shared)
            provenance.append(el('p', '', m.text));
    }
    const known = el('details');
    known.append(el('summary', '', '상대에게 공유되는 내 프로필 정보'), el('pre', '', JSON.stringify(d.self ? publicDatingProfile(d.self) : {}, null, 2)), el('p', '', '이 대화에서 보낸 메시지와 명시적으로 허용된 연속성 정보만 반영됩니다. 숨겨진 속마음이나 다른 대화는 노출되지 않습니다.'));
    provenance.append(known);
    box.append(provenance);
    if (p.id === 'self') {
        const tips = publicProfileTips(p);
        box.append(el('p', '', `Dating alias: ${p.alias}. Pocket Persona: ${h.state.pocketPersona.displayName || 'not supplied'}. These can intentionally differ; there is no automatic identity sync.`), el('strong', '', '프로필 작성 아이디어 (선택)'), el('p', '', tips.join(' ') || '자기소개, 질문, 사진 설명이 모두 입력되어 있습니다. 별도의 프로필 점수는 없습니다.'), act('페르소나를 읽어 검토 초안 만들기 · 모델 요청', () => {
            if (h.generation && !h.ui.profileBusy)
                h.action('self_generate');
        }), el('p', '', '페르소나 새로고침은 검토용 초안을 생성합니다. 데이팅 닉네임과 공개 범위는 의도적으로 다르게 설정할 수 있습니다.'));
    }
    else {
        const saved = !!d.tools?.shortlist.includes(p.id);
        box.append(act(saved ? '관심 목록에서 제거' : '나중에 보기 위해 저장', () => h.action('tools_shortlist', { profileId: p.id, selected: !saved })));
        const block = el('details');
        block.append(el('summary', '', '데이팅 연결 차단'), el('p', '', '이 데이팅 연결을 중단하고 대화를 보관합니다. 기존 기록을 삭제하거나 일반 Pocket 접근 및 확정된 이벤트를 지우지는 않습니다.'), act('차단 확인', () => h.action('tools_block', { profileId: p.id, confirm: true })));
        box.append(block);
    }
    return box;
}
export function qualityTools(d: DatingState): HTMLElement { const box = el('details'); box.append(el('summary', '', '주변 인물 관찰'), el('pre', '', JSON.stringify(localQualityReport(d), null, 2))); return box; }
export function sampleProfile(): HTMLElement { const box = el('details', 'lumistry-sample'); box.append(el('summary', '', '가상 예시 먼저 보기'), el('h3', '', 'Example only — Rowan, adult'), el('p', '', 'Usually found with a book, a small repair project, or a question I forgot to finish asking. Looking for someone who enjoys a little quiet company.'), el('p', '', 'Q: A good afternoon? A shared story and no rush.'), el('p', '', 'Photo description: An adult seated in a simple room, sleeves rolled up, looking toward the camera. This is an illustrative sample, not a saved person, match, world fact or image request.')); return box; }
