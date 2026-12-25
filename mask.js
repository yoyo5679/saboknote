/* 사복노트: 개인정보 가리기 (앱의 행정/회계 마스터 · /tools/privacy-mask.html 이 함께 쓴다)
   붙여 넣은 글에서 이름·번호·주소를 [이름A]·[전화1]처럼 바꾼다. 같은 값은 늘 같은 표시가 된다.
   글과 바꾼 목록은 화면(메모리)에만 있고 저장하거나 서버로 보내지 않는다. */
(function () {
    'use strict';
    var REGION = '서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청북|충청남|전라북|전라남|경상북|경상남';
    var UNIT = '(?!\\d)(?!\\s*(?:회|분|시|명|개|주|일|월|년|차|원|점|건|세|살|박|%|번(?!지|길)))';
    // 첫 묶음 (…)은 앞 글자라 그대로 두고, 둘째 묶음만 가린다
    var RULES = [
        ['이메일', /()([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g],
        ['주민번호', /(^|[^\d])(\d{6}\s*[-–]\s*[0-9][\d*]{6}|\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[1-8]\d{6})(?!\d)/g],
        ['카드번호', /(^|[^\d-])(\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4})(?!\d)/g],
        ['전화', /(^|[^\d-])(01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|\(?0(?:2|[3-6]\d|70|50\d)\)?[-.\s]\s?\d{3,4}[-.\s]\d{4})(?!\d)/g],
        ['계좌번호', /(^|[^\d-])(\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,6})?)(?![\d-])/g, function (v) { return v.replace(/\D/g, '').length >= 10; }],
        ['생년월일', /((?:생년월일|생일|출생일?)\s*[:：은는]?\s*)((?:19|20)?\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}\s*일?)/g],
        ['생년월일', /(^|[^\d])((?:19|20)\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}\s*일?)(?=\s*\.?\s*생)/g],
        // 시·도나 시·군·구로 시작하고 도로명·동·리 뒤에 번호가 있는 주소 (뒤의 건물 이름·동·호까지)
        ['주소', new RegExp('(^|[^가-힣])((?:(?:' + REGION + ')(?:특별시|광역시|특별자치시|특별자치도|도|시)?\\s+(?:[가-힣]{1,5}(?:시|군|구)\\s+){0,2}|(?:[가-힣]{1,5}(?:시|군|구)\\s+){1,2})(?:[가-힣]{1,6}(?:읍|면)\\s+)?[가-힣\\d]{1,12}(?:로|길|동|리|가)\\s*\\d{1,5}(?:-\\d{1,5})?' + UNIT + '(?:번지|번길\\s*\\d*(?:-\\d+)?)?(?:[\\s,]+[가-힣A-Za-z]{1,12}(?:아파트|빌라|맨션|오피스텔|빌딩|타운))?(?:[\\s,]*\\d{1,4}동)?(?:[\\s,]*\\d{1,4}호)?)', 'g')],
        ['주소', new RegExp('(^|[^\\d가-힣])((?:(?:(?:' + REGION + ')(?:특별시|광역시|특별자치시|특별자치도|도|시)?\\s+)?(?:[가-힣]{1,5}(?:시|군|구)\\s+){1,2}(?:[가-힣]{1,6}(?:읍|면|동)\\s+)?)?(?:[가-힣A-Za-z]{1,12}(?:아파트|빌라|맨션|오피스텔)\\s*)?\\d{1,4}동\\s*\\d{1,4}호)', 'g')]
    ];
    var SUR = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민나진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용';
    var TITLE = '(?:어르신|할머니|할아버지|님|씨|군|양|아동|학생|이용자|대상자|클라이언트|보호자)';
    var NOT_NAME = /^(?:이용자?|선생|보호자?|대상자?|담당자?|어르신|하나|지금|우리|사회|복지|가족|아드|따|고객|장애인?|노인|주민|상담|기관|원장|관장|국장|과장|팀장|부장|조장|반장|시설장|센터장|회장|이장|통장|강사|의사|간호사?|요양|남편|아내|부모|모친|부친|신입|동료|후원자?|봉사자?|참여자?|신청자?|수급자?|지원|공동|여자|남자|여학생?|남학생?|고모|이모|조카|손자|손녀|손주|한부모|조부모|독거|서로|모두|전체|중학|고등|방문|여러|각|본인|해당|현재|다른|모든|일반|이웃)$/;

    function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function html(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    // 결과: { text, parts: [문자열 | {tag, value}], count }
    function mask(input, names) {
        var tags = [], index = {}, seq = {};
        // 아직 가리지 않은 곳만 다시 보도록, 가린 자리는 사용자 정의 영역 글자로 잠깐 바꿔 둔다
        var hold = function (label, value, key) {
            var k = label + '|' + key;
            if (!(k in index)) {
                seq[label] = (seq[label] || 0) + 1;
                var n = seq[label];
                index[k] = tags.length;
                tags.push({ tag: '[' + label + (label === '이름' && n <= 26 ? String.fromCharCode(64 + n) : n) + ']', value: value });
            }
            return String.fromCharCode(0xE000 + index[k]);
        };
        var text = String(input || '').replace(/[\uE000-\uF8FF]/g, '');
        RULES.forEach(function (r) {
            text = text.replace(r[1], function (all, pre, v) {
                if (r[2] && !r[2](v)) return all;
                var key = r[0] === '주소' ? v.replace(/\s+/g, ' ') : r[0] === '이메일' ? v.toLowerCase() : v.replace(/\D/g, '');
                return pre + hold(r[0], v.trim(), key);
            });
        });
        (names || []).slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (name) {
            var swap = function () { return hold('이름', name, name); };
            text = text.replace(new RegExp(esc(name), 'g'), swap);
        });
        // 성을 뺀 이름("영희 씨")도 같은 사람으로 가린다. 앞뒤가 다른 낱말이면 두고, 이름이 겹치는 두 사람이면 건드리지 않는다
        var given = {};
        (names || []).forEach(function (n) { if (/^[가-힣]{3}$/.test(n)) (given[n.slice(1)] = given[n.slice(1)] || []).push(n); });
        Object.keys(given).forEach(function (g) {
            if (given[g].length > 1) return;
            text = text.replace(new RegExp('(^|[^가-힣])' + g + '(?=(?:이|가|는|은|를|을|의|와|과|도|네|에게|한테|이가|이는|이를|이의|야)?(?:[^가-힣]|$)|\\s?(?:씨|님|양|군))', 'g'), function (all, pre) {
                return pre + hold('이름', given[g][0], given[g][0]);
            });
        });
        var parts = [], buf = '', count = 0;
        for (var i = 0; i < text.length; i++) {
            var c = text.charCodeAt(i) - 0xE000;
            if (c >= 0 && c < tags.length) { if (buf) parts.push(buf); buf = ''; parts.push(tags[c]); count++; } else buf += text[i];
        }
        if (buf) parts.push(buf);
        return { parts: parts, count: count, tags: tags, text: parts.map(function (p) { return p.tag || p; }).join('') };
    }

    // "김영희 어르신", "성명: 김영희"처럼 이름으로 보이는 말을 찾아 제안한다 (자동으로 가리지는 않음)
    function suggest(input, names) {
        var out = [], m, text = String(input || '');
        var add = function (n) { if (!NOT_NAME.test(n) && !NOT_NAME.test(n + '자') && names.indexOf(n) < 0 && out.indexOf(n) < 0) out.push(n); };
        var a = new RegExp('(?:^|[^가-힣])([' + SUR + '][가-힣]{1,2})\\s?' + TITLE, 'g');
        while ((m = a.exec(text))) add(m[1]);
        var b = new RegExp('(?:성명|이름|이용자|대상자|클라이언트|보호자|담당자?)\\s*[:：]\\s*([' + SUR + '][가-힣]{1,2})(?![가-힣])', 'g');
        while ((m = b.exec(text))) add(m[1]);
        return out.slice(0, 12);
    }

    function restore(text, tags) {
        return tags.reduce(function (t, x) { return t.split(x.tag).join(x.value); }, String(text || ''));
    }

    var CSS = '.mk label{display:block;font-size:.9rem;font-weight:800;color:var(--text-2,#1e293b);margin:16px 0 6px}'
        + '.mk textarea,.mk input{width:100%;box-sizing:border-box;border:2px solid var(--border,#e2e8f0);border-radius:12px;padding:12px 14px;font:inherit;font-size:1rem;line-height:1.6;background:var(--surface,#fff);color:var(--text-1,#0f172a)}'
        + '.mk textarea:focus,.mk input:focus{outline:none;border-color:#2563eb}'
        + '.mk-out{min-height:90px;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:12px 14px;background:var(--surface-2,#f8fafc);color:var(--text-2,#1e293b);font-size:.95rem;line-height:1.7}'
        + '.mk-out mark{background:#fde68a;color:#78350f;border-radius:5px;padding:0 3px;font-weight:700}'
        + '.mk-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center;font-size:.82rem;color:var(--text-4,#475569)}'
        + '.mk-chips button{border:1px dashed #2563eb;background:#eff6ff;color:#1d4ed8;border-radius:999px;padding:7px 12px;font:inherit;font-weight:700;cursor:pointer}'
        + '.mk-go{width:100%;margin-top:12px;border:0;border-radius:14px;padding:15px;background:#2563eb;color:#fff;font:inherit;font-size:1rem;font-weight:800;cursor:pointer}'
        + '.mk-go[disabled]{opacity:.45}.mk-row{display:flex;gap:8px}.mk-sub{background:var(--surface-3,#f1f5f9);color:var(--text-3,#334155)}'
        + '.mk-note{font-size:.82rem;color:var(--text-4,#475569);line-height:1.6;margin:8px 0 0}'
        + '.mk-warn{margin-top:10px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:12px;padding:10px 12px;font-size:.84rem;line-height:1.6}'
        + '.mk details{margin-top:18px;border-top:1px solid var(--border,#e2e8f0);padding-top:14px}.mk summary{cursor:pointer;font-weight:800;font-size:.92rem;color:var(--text-2,#1e293b)}';

    var SAMPLE = '김영희 어르신(생년월일 1948.3.12, 010-1234-5678) 댁을 방문함.\n주소: 수원시 팔달구 행복로 12, 101동 1203호\n영희 어르신은 혼자 지내시며, 아들 김철수 씨와는 한 달에 2번 통화한다고 하심.';

    function copy(text, btn) {
        var label = btn.textContent;
        var ok = function () { btn.textContent = '✅ 복사했어요!'; setTimeout(function () { btn.textContent = label; }, 2200); };
        var old = function () {
            var t = document.createElement('textarea');
            t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
            document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
            var done = false; try { done = document.execCommand('copy'); } catch (e) { /* noop */ }
            t.remove();
            if (done) ok(); else alert('복사하지 못했어요. 결과를 길게 눌러 직접 복사해 주세요.');
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, old); else old();
    }

    function mount(root) {
        if (!document.getElementById('mk-css')) {
            var st = document.createElement('style'); st.id = 'mk-css'; st.textContent = CSS; document.head.appendChild(st);
        }
        root.innerHTML = '<div class="mk">'
            + '<label for="mk-in">① 상담 메모를 붙여 넣어요</label>'
            + '<textarea id="mk-in" rows="7" autocomplete="off" placeholder="여기에 붙여 넣기"></textarea>'
            + '<div class="mk-chips"><button type="button" id="mk-sample">✨ 예시 넣어 보기</button></div>'
            + '<label for="mk-names">② 가릴 이름을 적어요 (여러 명이면 쉼표로)</label>'
            + '<input id="mk-names" type="text" autocomplete="off" placeholder="예: 김영희, 김철수">'
            + '<div class="mk-chips" id="mk-sug"></div>'
            + '<label>③ 가린 글을 확인하고 복사해요</label>'
            + '<div class="mk-out" id="mk-out" aria-live="polite"></div>'
            + '<div class="mk-warn">⚠️ <b>다 못 가릴 수 있어요.</b> 적지 않은 이름, 학교·직장·병원 이름, 드문 병명은 그대로 남아요. 복사하기 전에 눈으로 한 번만 더 봐 주세요.</div>'
            + '<div class="mk-row"><button type="button" class="mk-go" id="mk-copy" disabled>📋 가린 글 복사하기</button></div>'
            + '<details><summary>↩️ AI 답에서 원래 이름으로 되돌리기</summary>'
            + '<p class="mk-note">AI 답에 있는 [이름A], [전화1] 표시를 원래대로 바꿔요. 이 화면을 닫으면 되돌릴 수 없어요.</p>'
            + '<label for="mk-ans">AI 답 붙여 넣기</label><textarea id="mk-ans" rows="5" autocomplete="off"></textarea>'
            + '<button type="button" class="mk-go mk-sub" id="mk-back">원래대로 바꿔서 복사하기</button></details>'
            + '</div>';
        var $ = function (id) { return root.querySelector('#' + id); };
        var last = mask('', []);
        var names = function () { return $('mk-names').value.split(/[,，、\n\/]+/).map(function (s) { return s.trim(); }).filter(function (s, i, a) { return s.length > 1 && a.indexOf(s) === i; }); };
        var draw = function () {
            var list = names();
            last = mask($('mk-in').value, list);
            $('mk-out').innerHTML = last.parts.length ? last.parts.map(function (p) { return p.tag ? '<mark>' + html(p.tag) + '</mark>' : html(p); }).join('') : '<span style="opacity:.6">가린 글이 여기에 나와요.</span>';
            $('mk-copy').disabled = !last.text.trim();
            var sug = suggest($('mk-in').value, list);
            $('mk-sug').innerHTML = sug.length ? '<span>이름 같아요, 누르면 가려요</span>' + sug.map(function (n) { return '<button type="button" data-n="' + html(n) + '">+ ' + html(n) + '</button>'; }).join('') : '';
        };
        $('mk-in').addEventListener('input', draw);
        $('mk-names').addEventListener('input', draw);
        $('mk-sug').addEventListener('click', function (e) {
            var n = e.target.getAttribute && e.target.getAttribute('data-n');
            if (n) { $('mk-names').value = names().concat(n).join(', '); draw(); }
        });
        $('mk-sample').addEventListener('click', function () {
            if ($('mk-in').value.trim() && !confirm('적은 글을 지우고 예시를 넣을까요?')) return;
            $('mk-in').value = SAMPLE; $('mk-names').value = ''; draw();
        });
        $('mk-copy').addEventListener('click', function () { copy(last.text, this); });
        $('mk-back').addEventListener('click', function () {
            var t = restore($('mk-ans').value, last.tags);
            if (!t.trim()) return;
            $('mk-ans').value = t; copy(t, this);
        });
        draw();
    }

    var api = { mask: mask, suggest: suggest, restore: restore, mount: mount };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.SabokMask = api;
})();
