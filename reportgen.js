/* 결과보고서 자동 작성 — 입력값 하나로 표·문장·요약을 모두 다시 만든다.
   model(S) → { blocks, checks, calc }  ·  hwpx(blocks) / docx(blocks) → Blob
   원칙: 숫자로 확인되는 사실만 자동으로 쓰고, 이유와 조치는 사용자가 고른 것만 쓴다. */
(function () {
    'use strict';
    var num = function (v) { if (v === null || v === undefined) return null; var s = String(v).replace(/[,\s원명회건가구점%]/g, ''); if (s === '' || isNaN(s)) return null; return Number(s); };
    var won = function (n) { return (Math.round(n * 100) / 100).toLocaleString('en-US'); };
    var r1 = function (n) { return Math.round((n + 1e-9) * 10) / 10; };
    var f1 = function (n) { return r1(n).toFixed(1); };
    var rate = function (a, b) { return (Math.round((a / b) * 1000 + 1e-7) / 10).toFixed(1) + '%'; };
    var day = function (d) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? m[1] + '. ' + (+m[2]) + '. ' + (+m[3]) + '.' : ''; };
    var jong = function (w) { var c = String(w).replace(/[)\]"'\s]+$/, '').slice(-1), k = c.charCodeAt(0); if (k >= 0xAC00 && k <= 0xD7A3) return (k - 0xAC00) % 28; return /[013678]/.test(c) ? 1 : 0; };
    var ig = function (w) { return w + (jong(w) ? '이' : '가'); };
    var eun = function (w) { return w + (jong(w) ? '은' : '는'); };
    var dot = function (s) { return String(s || '').trim().replace(/[.\s]+$/, ''); };

    // 목표에 못 미쳤을 때 고르는 이유. did는 '실제로 한 일'이라 자동으로 넣지 않는다.
    var WHY = {
        cnt: [
            { l: '🌡️ 폭염·한파·태풍', w: '기상특보로 {gap}회를 운영하지 못함', d: ['쉰 날 참여자에게 안부 전화를 함', '실내 활동으로 바꿔 일부 회차를 운영함'], n: ['기상특보에 대비해 예비일을 연초에 미리 정함', '혹서기·혹한기에는 실내 활동으로 계획함'] },
            { l: '👩‍🏫 강사 사정', w: '강사 일정 변경으로 {gap}회를 운영하지 못함', d: ['다른 날로 보충 회차를 운영함', '담당자가 대신 진행함'], n: ['대체 강사를 미리 정해 둠'] },
            { l: '🏗️ 장소 문제', w: '시설 공사 등으로 장소를 쓸 수 없어 {gap}회를 운영하지 못함', d: ['가까운 다른 장소에서 운영함'], n: ['계획 단계에서 시설 일정을 확인하고 대체 장소를 정함'] },
            { l: '😷 감염병', w: '감염병 확산으로 {gap}회를 운영하지 못함', d: ['집에서 할 수 있는 활동 꾸러미를 전달함'], n: ['비대면 진행 방법을 계획서에 함께 넣음'] },
            { l: '🔄 담당자 변경', w: '담당자 변경으로 일정이 비어 {gap}회를 운영하지 못함', d: ['남은 기간에 운영 횟수를 늘림'], n: ['인수인계 목록에 연간 일정표를 넣음'] }],
        sum: [
            { l: '🌡️ 더위·추위로 결석', w: '더위·추위로 결석이 늘어 목표보다 {gap}{u} 적음', d: ['시작 시간을 옮겨 운영함', '결석한 참여자에게 안부 전화를 함'], n: ['여름·겨울철 운영 시간을 계획 단계에서 조정함'] },
            { l: '📣 모집 부족', w: '모집 기간이 짧아 정원을 채우지 못해 목표보다 {gap}{u} 적음', d: ['운영 중 참여자를 추가로 모집함'], n: ['시작 6주 전부터 모집을 시작함', '이웃 기관과 함께 홍보함'] },
            { l: '🚪 중도 포기', w: '이사·입원·취업 등으로 중간에 그만둔 참여자가 있어 목표보다 {gap}{u} 적음', d: ['대기자를 새로 받음', '그만둔 참여자의 사유를 확인함'], n: ['시작할 때 대기 명단을 함께 만듦'] },
            { l: '📉 운영 횟수 감소', w: '운영 횟수가 줄어 목표보다 {gap}{u} 적음', d: ['보충 회차를 운영함'], n: ['예비일을 정해 계획한 횟수를 채움'] },
            { l: '🚌 오가기 불편', w: '장소까지 오가기 불편해 참여가 적어 목표보다 {gap}{u} 적음', d: ['이동을 지원함'], n: ['가까운 장소를 추가로 마련함'] }],
        etc: [
            { l: '🏥 입원·건강 악화', w: '대상자의 입원·건강 악화로 목표보다 {gap}{u} 적음', d: ['전화로 상황을 계속 확인함', '병원 사회복지사와 상황을 나눔'], n: ['입원 시 병원 방문으로 계획을 바꿈'] },
            { l: '🗓️ 일정 조율', w: '참여 기관의 일정을 맞추지 못해 목표보다 {gap}{u} 적음', d: ['급한 안건은 서면·전화로 의견을 모음'], n: ['날짜를 연초에 미리 정함'] },
            { l: '🙅 대상자 거부', w: '방문·참여를 원하지 않는 대상자가 있어 목표보다 {gap}{u} 적음', d: ['전화로 관계를 이어 감'], n: ['대상자가 편한 장소와 시간을 먼저 확인함'] },
            { l: '🔗 연계 자원 부족', w: '연계할 자원이 부족해 목표보다 {gap}{u} 적음', d: ['대신 이용할 수 있는 자원을 찾아 연결함'], n: ['자원 목록을 분기마다 새로 고침'] },
            { l: '📣 모집 부족', w: '모집 기간이 짧아 목표보다 {gap}{u} 적음', d: ['운영 중 추가로 모집함'], n: ['시작 6주 전부터 모집을 시작함'] }]
    };
    var kindOf = function (r) { return r.k === 'cnt' ? 'cnt' : r.k === 'sum' || r.k === 'uniq' ? 'sum' : 'etc'; };

    function calc(S) {
        var ses = (S.sessions || []).filter(function (x) { return num(x.n) !== null; }), prog = S.type !== 'case';
        if (!prog) ses = [];
        var c = { ses: ses, n: ses.length, sum: ses.reduce(function (a, x) { return a + num(x.n); }, 0), months: [] };
        c.avg = c.n ? c.sum / c.n : null;
        var mm = {}; ses.forEach(function (x) { if (!/^\d{4}-\d\d/.test(x.d || '')) return; var k = x.d.slice(0, 7); (mm[k] = mm[k] || { k: k, n: 0, sum: 0 }); mm[k].n++; mm[k].sum += num(x.n); });
        c.months = Object.keys(mm).sort().map(function (k) { return mm[k]; });
        var years = {}; c.months.forEach(function (m) { years[m.k.slice(0, 4)] = 1; m.label = (+m.k.slice(5)) + '월'; });
        if (Object.keys(years).length > 1) c.months.forEach(function (m) { m.label = m.k.slice(0, 4) + '. ' + (+m.k.slice(5)) + '.'; });
        var cntG = null; (S.rows || []).forEach(function (r) { if (r.k === 'cnt') cntG = num(r.g); });
        var cap = num(S.cap);
        c.rows = (S.rows || []).map(function (r) {
            var o = { id: r.id, k: r.k, name: (r.name || '').trim(), u: r.unit || '', g: num(r.g), r: num(r.r), ag: false, ar: false };
            if (prog && r.k === 'cnt' && c.n) { o.r = c.n; o.ar = true; }
            if (prog && r.k === 'sum' && c.n) { o.r = c.sum; o.ar = true; }
            if (prog && r.k === 'sum' && cap && cntG) { o.g = cap * cntG; o.ag = true; }
            o.ok = o.g > 0 && o.r !== null && !!o.name; o.p = o.ok ? rate(o.r, o.g) : ''; o.miss = o.ok && o.r < o.g; return o;
        });
        c.budget = (S.budget || []).map(function (b) { var o = { id: b.id, name: (b.name || '').trim(), b: num(b.b), s: num(b.s), m: b.m || '' }; o.ok = !!o.name && o.b !== null && o.s !== null; return o; });
        var bk = c.budget.filter(function (b) { return b.ok; });
        c.B = bk.reduce(function (a, x) { return a + x.b; }, 0); c.E = bk.reduce(function (a, x) { return a + x.s; }, 0);
        c.chg = (S.chg || []).map(function (x) { var o = { name: (x.name || '').trim(), u: x.unit || '', a: num(x.a), b: num(x.b) }; o.ok = !!o.name && o.a !== null && o.b !== null; if (o.ok) { o.d = Math.round((o.b - o.a) * 100) / 100; o.dt = (o.d > 0 ? '+' : o.d < 0 ? '-' : '') + won(Math.abs(o.d)) + o.u; } return o; }).filter(function (x) { return x.ok; });
        c.sat = (S.sat || []).map(function (x) { return { q: (x.q || '').trim(), v: num(x.v) }; }).filter(function (x) { return x.q && x.v !== null; });
        c.satA = c.sat.length ? r1(c.sat.reduce(function (a, x) { return a + x.v; }, 0) / c.sat.length) : null;
        c.goal = ['ga', 'gb', 'gc'].map(function (k) { return num(S[k]); }); c.goalT = c.goal.reduce(function (a, x) { return a + (x || 0); }, 0);
        return c;
    }
    function fill(t, r) { return t.replace('{gap}', won(r.g - r.r)).replace('{u}', r.u); }

    function model(S) {
        var c = calc(S), B = [], K = [], prog = S.type !== 'case';
        var warn = function (lv, t, go) { K.push({ lv: lv, t: t, go: go }); };
        // key가 있는 줄은 사용자가 고칠 수 있다. 고친 뒤 숫자가 바뀌면 stale로 알린다.
        var line = function (k, key, t, go) { var o = (S.over || {})[key], b = { k: k, key: key, t: t, go: go }; if (o) { b.t = o.text; b.auto = t; b.edited = true; b.stale = o.base !== t; if (b.stale) warn('red', '직접 고친 문장의 숫자가 바뀌었을 수 있어요: ' + o.text.slice(0, 22) + '…', { key: key }); } B.push(b); };
        var h = function (t, go, brk) { B.push({ k: 'h', key: 'h' + t, t: t, go: go, brk: brk }); };
        var s = function (t, go) { B.push({ k: 's', key: 's' + t, t: t, go: go }); };
        var tbl = function (key, w, rows, o) { B.push(Object.assign({ k: 'tbl', key: key, w: w, rows: rows }, o || {})); };
        var note = function (key, t, go) { B.push({ k: 'n', key: key, t: t, go: go }); };
        var need = function (v, label, go) { if (String(v || '').trim()) return String(v).trim(); warn('red', label + ' 칸이 비어 있어요', go); return '[' + label + ']'; };

        var name = need(S.name, '사업명', 'f-name'), target = need(S.target, '대상', 'f-target');
        var term = S.start && S.end ? day(S.start) + ' ~ ' + day(S.end) : '[사업 기간]'; if (!(S.start && S.end)) warn('red', '사업 기간을 골라 주세요', 'f-start'); else if (S.start > S.end) warn('red', '끝나는 날이 시작하는 날보다 빨라요', 'f-end');
        var year = (S.start || '').slice(0, 4), rows = c.rows.filter(function (r) { return r.ok; }), miss = rows.filter(function (r) { return r.miss; }), bk = c.budget.filter(function (b) { return b.ok; });

        if (S.sample) note('smp', '작성 예시입니다. 기관, 사람, 숫자는 모두 지어낸 것입니다.');
        B.push({ k: 'title', key: 'title', t: (year && name.indexOf(year) < 0 ? year + '년 ' : '') + name + ' 결과보고서', go: 'f-name' });
        var sg = String(S.sign || '').split(/[,，\/]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5); if (sg.length) B.push({ k: 'sign', key: 'sign', names: sg, go: 'f-sign' });

        // 미달 사유 (요약·총평에서도 쓰므로 먼저 계산)
        var imp = miss.map(function (r) {
            var m = (S.miss || {})[r.id] || {}, w = dot(m.why) ? (m.tpl && WHY[kindOf(r)].some(function (x) { return x.w === m.tpl; }) ? fill(m.tpl, r) : dot(m.why)) : '';
            if (!w) warn('red', eun(r.name) + ' 목표의 ' + r.p + '예요. 이유를 골라 주세요', 'miss-' + r.id);
            else { if (!dot(m.did)) warn('red', r.name + ': 그때 한 일을 골라 주세요', 'miss-' + r.id); if (!dot(m.next)) warn('red', r.name + ': 다음에 바꿀 점을 골라 주세요', 'miss-' + r.id); }
            var fact = '';
            if (r.k === 'sum' && c.months.length > 2) { var lo = c.months.reduce(function (a, x) { return x.sum / x.n < a.sum / a.n ? x : a; }); if (r1(lo.sum / lo.n) < r1(c.avg)) fact = lo.label + ' 회당 평균 ' + f1(lo.sum / lo.n) + '명(전체 ' + f1(c.avg) + '명)'; }
            return { r: r, w: w, did: dot(m.did), next: dot(m.next), fact: fact };
        });
        var nexts = []; imp.forEach(function (i) { if (i.next && nexts.indexOf(i.next) < 0) nexts.push(i.next); });

        // 1. 요약
        h('1. 사업 결과 요약');
        var act = prog && c.n ? c.n + '회 운영, 연인원 ' + won(c.sum) + '명 참여(회당 평균 ' + f1(c.avg) + '명)' : rows.slice(0, 4).map(function (r) { return r.name + ' ' + won(r.r) + r.u; }).join(', ');
        line('o', 'sum1', '추진: ' + target + ' 대상' + (act ? ', ' + act : ''), 'c-rows');
        if (rows.length) line('o', 'sum2', '실적: 목표 ' + rows.length + '개 항목 중 ' + (rows.length - miss.length) + '개 달성' + (miss.length ? ', 미달 ' + miss.map(function (r) { return r.name + '(' + r.p + ')'; }).join('·') : ''), 'c-rows');
        var ch = c.chg.slice(0, 2).map(function (x) { return x.name + ' ' + won(x.a) + x.u + '→' + won(x.b) + x.u + '(' + x.dt + ')'; }); if (c.goalT && !prog) ch.unshift('가구 목표 ' + c.goalT + '개 중 ' + (c.goal[0] || 0) + '개 달성(' + rate(c.goal[0] || 0, c.goalT) + ')'); if (c.satA !== null) ch.push('만족도 ' + c.satA.toFixed(1) + '점(5점 만점)');
        if (ch.length) line('o', 'sum3', '성과: ' + ch.join(', '), 'c-chg');
        var left = c.B - c.E, bt = bk.length && c.B > 0 ? won(c.B) + '원 중 ' + won(c.E) + '원 집행(집행률 ' + rate(c.E, c.B) + '), ' + (left < 0 ? '초과 ' + won(-left) + '원' : '잔액 ' + won(left) + '원') : '';
        if (bt) line('o', 'sum4', '예산: ' + bt, 'c-budget');
        if (nexts.length) line('o', 'sum5', '개선: ' + nexts.slice(0, 2).join(', '), 'c-miss');

        // 2. 개요
        h('2. 사업 개요');
        tbl('info', [16, 34, 16, 34], [['사업명', name, '사업 기간', term], ['대상', target, prog ? '장소' : '수행 인력', String(S.place || '').trim()], ['예산', bk.length ? won(c.B) + '원' : '', '담당', String(S.owner || '').trim()]], { lab: 'both', nohead: true, al: 'CLCL', go: 'c-info' });
        line('o', 'goal', '목적: ' + dot(need(S.goal, '사업 목적', 'f-goal')), 'f-goal');

        // 3. 실적
        h('3. 추진 실적');
        s('가. 목표 대비 실적', 'c-rows');
        if (rows.length) {
            tbl('perf', [28, 16, 16, 14, 26], [['항목', '목표', '실적', '달성률', '계산식']].concat(rows.map(function (r) { return [r.name, won(r.g) + r.u, won(r.r) + r.u, r.p, won(r.r) + ' ÷ ' + won(r.g) + ' × 100']; })), { al: 'LCCCC', go: 'c-rows' });
            var over = rows.filter(function (r) { return r.r > r.g; }), same = rows.filter(function (r) { return r.r === r.g; });
            if (over.length) line('o', 'pf1', '목표 초과: ' + over.map(function (r) { return r.name + '(' + r.p + ')'; }).join(', '), 'c-rows');
            if (same.length) line('o', 'pf2', '목표 달성: ' + same.map(function (r) { return r.name; }).join(', '), 'c-rows');
            if (miss.length) line('o', 'pf3', '목표 미달: ' + miss.map(function (r) { return r.name + '(' + r.p + ', ' + won(r.g - r.r) + r.u + ' 부족)'; }).join(', ') + ' ※ 사유는 6번에 정리', 'c-rows');
        } else warn('red', '목표와 실적을 한 줄 이상 채워 주세요', 'c-rows');
        if (c.months.length) {
            s('나. 월별 참여 현황', 'c-ses');
            var dated = c.months.reduce(function (a, m) { return { n: a.n + m.n, sum: a.sum + m.sum }; }, { n: 0, sum: 0 });
            tbl('month', [25, 25, 25, 25], [['월', '운영 횟수', '연인원', '회당 평균']].concat(c.months.map(function (m) { return [m.label, m.n + '회', won(m.sum) + '명', f1(m.sum / m.n) + '명']; }), [['합계', dated.n + '회', won(dated.sum) + '명', f1(dated.sum / dated.n) + '명']]), { al: 'CCCC', sum: true, go: 'c-ses' });
            if (dated.n < c.n) warn('red', '날짜가 없는 회차가 ' + (c.n - dated.n) + '개 있어요. 월별 표에서 빠졌어요', 'c-ses');
            if (c.months.length > 2) { var hi = c.months.reduce(function (a, x) { return x.sum / x.n > a.sum / a.n ? x : a; }), lo = c.months.reduce(function (a, x) { return x.sum / x.n < a.sum / a.n ? x : a; }); if (r1(hi.sum / hi.n) > r1(lo.sum / lo.n)) line('o', 'mon', '회당 참여는 ' + ig(hi.label) + ' 가장 많고(' + f1(hi.sum / hi.n) + '명), ' + ig(lo.label) + ' 가장 적음(' + f1(lo.sum / lo.n) + '명)', 'c-ses'); }
            if (S.start && S.end) { var out = c.ses.filter(function (x) { return x.d && (x.d < S.start || x.d > S.end); }).length; if (out) warn('red', '사업 기간 밖 날짜가 ' + out + '개 있어요', 'c-ses'); }
        }

        // 4. 성과
        h('4. 성과 평가');
        var si = 0, sn = function (t, go) { s('가나다라'[si++] + '. ' + t, go); };
        if (!prog && c.goalT) {
            sn('가구별 목표 달성', 'c-chg'); var gn = ['달성', '일부 달성', '미달성'];
            tbl('goal3', [40, 30, 30], [['구분', '목표 수', '비율']].concat(gn.map(function (g, i) { return [g, (c.goal[i] || 0) + '개', rate(c.goal[i] || 0, c.goalT)]; }), [['합계', c.goalT + '개', '100.0%']]), { al: 'CCC', sum: true, go: 'c-chg' });
        }
        if (c.chg.length) {
            var cn = num(S.chgN); sn('참여 전후 변화', 'c-chg');
            tbl('chg', [40, 20, 20, 20], [['지표', '사전', '사후', '변화']].concat(c.chg.map(function (x) { return [x.name, won(x.a) + x.u, won(x.b) + x.u, x.dt]; })), { al: 'LCCC', go: 'c-chg' });
            c.chg.forEach(function (x, i) { line('o', 'chg' + i, x.d === 0 ? eun(x.name) + ' 사전과 사후가 같음(' + won(x.a) + x.u + ')' : ig(x.name) + ' 평균 ' + won(x.a) + x.u + '에서 ' + won(x.b) + x.u + (jong(x.u) && jong(x.u) !== 8 ? '으로 ' : '로 ') + won(Math.abs(x.d)) + x.u + ' ' + (x.d > 0 ? '늘어남' : '줄어듦'), 'c-chg'); });
            note('chgn', '사전·사후에 모두 답한 ' + (cn ? cn + '명' : '[인원]') + '의 평균이며, 통계 검정은 하지 않음', 'f-chgN'); if (!cn) warn('red', '사전·사후 둘 다 답한 인원을 적어 주세요', 'f-chgN');
        }
        if (c.sat.length) {
            var tn = num(S.satN), tg = num(S.satG), low = c.sat.reduce(function (a, x) { return x.v < a.v ? x : a; }), top = c.sat.reduce(function (a, x) { return x.v > a.v ? x : a; });
            sn('만족도 조사', 'c-sat');
            tbl('sat', [70, 30], [['문항', '평균(5점 만점)']].concat(c.sat.map(function (x) { return [x.q, x.v.toFixed(1) + '점']; }), [['전체 평균', c.satA.toFixed(1) + '점']]), { al: 'LC', sum: true, go: 'c-sat' });
            line('o', 'sat1', (tn ? tn + '명 응답, ' : '') + '전체 평균 ' + c.satA.toFixed(1) + '점' + (tg ? (c.satA >= tg ? '으로 목표(' + tg.toFixed(1) + '점) 달성' : '으로 목표(' + tg.toFixed(1) + '점)에 ' + r1(tg - c.satA).toFixed(1) + '점 못 미침') : ''), 'c-sat');
            if (top.v > low.v) line('o', 'sat2', '가장 높은 문항은 "' + top.q + '"(' + top.v.toFixed(1) + '점), 가장 낮은 문항은 "' + low.q + '"(' + low.v.toFixed(1) + '점)', 'c-sat');
            if (!tn) warn('red', '만족도에 답한 인원을 적어 주세요', 'f-satN'); if (c.sat.some(function (x) { return x.v < 1 || x.v > 5; })) warn('red', '만족도 점수는 1~5점이어야 해요', 'c-sat');
        }
        var qs = (S.quotes || []).filter(function (q) { return (q.t || '').trim(); });
        if (qs.length) { sn('참여자 의견', 'c-quote'); qs.forEach(function (q, i) { line('o', 'q' + i, (q.w || '참여자').trim() + ': "' + q.t.trim().replace(/^["“]|["”]$/g, '') + '"', 'c-quote'); if (/01\d[-\s]?\d{3,4}[-\s]?\d{4}|\d{6}-\d{7}/.test(q.t + q.w)) warn('red', '참여자 의견에 전화번호나 주민번호가 보여요', 'c-quote'); }); warn('gray', '참여자 말을 싣는 데 동의를 받았는지 확인하세요', 'c-quote'); }
        if (!si) { note('noeff', '[변화·만족도·참여자 의견 중 하나 이상 입력]', 'c-chg'); warn('red', '성과를 보여 줄 내용이 없어요. 변화나 만족도를 채워 주세요', 'c-chg'); }

        // 5. 예산
        h('5. 예산 집행 결과');
        if (bt) {
            tbl('bud', [20, 17, 17, 16, 12, 18], [['항목', '예산(원)', '집행(원)', '잔액(원)', '집행률', '산출 내역']].concat(bk.map(function (b) { return [b.name, won(b.b), won(b.s), won(b.b - b.s), b.b > 0 ? rate(b.s, b.b) : '-', b.m]; }), [['합계', won(c.B), won(c.E), won(left), rate(c.E, c.B), '']]), { al: 'LRRRCL', sum: true, go: 'c-budget' });
            line('o', 'bud1', '총 ' + bt, 'c-budget');
            bk.filter(function (b) { return b.s > b.b; }).forEach(function (b) { warn('red', b.name + ' 집행액이 예산보다 ' + won(b.s - b.b) + '원 많아요', 'c-budget'); });
            if (left > 0) { var big = bk.reduce(function (a, b) { return b.b - b.s > a.b - a.s ? b : a; }), lw = dot(S.leftWhy); line('o', 'bud2', '잔액은 ' + big.name + '에서 가장 많이 발생함(' + won(big.b - big.s) + '원)' + (lw ? '. 사유: ' + lw : ''), 'f-leftWhy'); if (!lw) warn('gray', '잔액이 생긴 이유를 적으면 더 좋아요', 'f-leftWhy'); }
            warn('gray', '집행액이 회계 장부와 같은지 확인하세요', 'c-budget');
        } else { note('nobud', '[예산 입력]', 'c-budget'); warn('red', '예산을 한 줄 이상 채워 주세요', 'c-budget'); }

        // 6. 미달·개선
        h('6. 미달 사유 및 개선 방안');
        if (imp.length) tbl('imp', [18, 32, 25, 25], [['항목', '미달 사유', '당시 조치', '개선 방안']].concat(imp.map(function (i) { return [i.r.name + '\n(' + i.r.p + ')', i.w ? i.w + (i.fact ? '\n※ ' + i.fact : '') : '[이유 선택]', i.did || '[조치 선택]', i.next || '[개선 방안 선택]']; })), { al: 'CLLL', go: 'c-miss' });
        else line('o', 'noimp', rows.length ? '모든 항목이 목표를 달성하여 미달 사항 없음' : '[목표와 실적 입력]', 'c-rows');

        // 7. 총평
        h('7. 총평 및 향후 계획');
        if (rows.length) line('o', 'end1', '계획한 ' + rows.length + '개 항목 중 ' + (rows.length - miss.length) + '개를 달성함' + (bt ? '. 예산은 ' + rate(c.E, c.B) + '를 집행함' : ''), 'c-rows');
        var up = c.chg.filter(function (x) { return x.d !== 0; })[0]; if (up) line('o', 'end2', '참여 전후를 비교하면 ' + ig(up.name) + ' ' + won(Math.abs(up.d)) + up.u + ' ' + (up.d > 0 ? '늘어남' : '줄어듦'), 'c-chg');
        if (nexts.length) line('o', 'end3', '차기 사업에는 다음 내용을 반영함: ' + nexts.join(', '), 'c-miss');
        String(S.plan || '').split('\n').map(dot).filter(Boolean).forEach(function (t, i) { line('o', 'plan' + i, t, 'f-plan'); });
        if (!String(S.plan || '').trim()) warn('gray', '내년 계획을 한 줄 적으면 마무리가 좋아요', 'f-plan');

        // 붙임
        var at = []; if (c.n) at.push('회차별 운영 현황'); var ph = num(S.photos) || 0; if (ph) at.push('활동사진'); String(S.attach || '').split(/[,\n]/).map(dot).filter(Boolean).forEach(function (t) { at.push(t); });
        if (at.length) { h('붙임'); at.forEach(function (t, i) { B.push({ k: 'd', key: 'at' + i, t: (i + 1) + '. ' + t + ' 1부.' + (i === at.length - 1 ? '  끝.' : ''), go: 'f-attach' }); }); }
        if (c.n) { h('[붙임 1] 회차별 운영 현황', 'c-ses', 1); tbl('ses', [10, 22, 50, 18], [['회차', '날짜', '내용', '참여 인원']].concat(c.ses.map(function (x, i) { return [String(i + 1), day(x.d) || '-', x.t || '', won(num(x.n)) + '명']; }), [['합계', '', '', won(c.sum) + '명']]), { al: 'CCLC', sum: true, go: 'c-ses' }); }
        if (ph) { h('[붙임 ' + (c.n ? 2 : 1) + '] 활동사진', 'f-photos', 1); var pr = []; for (var i = 0; i < ph; i += 2) { pr.push(['', '']); pr.push(['(날짜) 활동 내용', i + 1 < ph ? '(날짜) 활동 내용' : '']); } tbl('photo', [50, 50], pr, { nohead: true, al: 'CC', photo: true, go: 'f-photos' }); warn('gray', '사진에 나온 분의 동의와 얼굴 가림을 확인하세요', 'f-photos'); }
        var u = rows.filter(function (r) { return r.k === 'uniq'; })[0], sm = rows.filter(function (r) { return r.k === 'sum'; })[0]; if (u && sm && u.r > sm.r) warn('red', '실인원이 연인원보다 많아요. 숫자를 확인하세요', 'c-rows');
        if (S.sample) warn('red', '지금은 예시예요. [비우고 내 것 쓰기]를 누르고 시작하세요', 'top');
        return { blocks: B, checks: K, calc: c, imp: imp };
    }

    /* ---------- 파일 만들기 ---------- */
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); };
    var wide = function (l, sz) { var n = 0; for (var i = 0; i < l.length; i++) n += l.charCodeAt(i) > 0x2000 ? 1 : 0.55; return n * sz * 100; };
    var TXT = { h: function (t) { return t; }, s: function (t) { return t; }, o: function (t) { return '○ ' + t; }, d: function (t) { return t; }, n: function (t) { return '※ ' + t; }, title: function (t) { return t; } };
    var HEAD = '#E7EBF2', SUM = '#F6F7F9';
    async function hwpx(blocks) {
        var res = await fetch('/vendor/hwpx-base.hwpx?v=1'); if (!res.ok) throw new Error('base');
        var z = await window.JSZip.loadAsync(await res.arrayBuffer()), head = new DOMParser().parseFromString(await z.file('Contents/header.xml').async('string'), 'application/xml');
        var HH = 'http://www.hancom.co.kr/hwpml/2011/head', HC = 'http://www.hancom.co.kr/hwpml/2011/core', W = 42520, cache = {}, seq = 1000;
        var el = function (p, n) { return Array.prototype.slice.call(p.getElementsByTagName('*')).filter(function (x) { return x.localName === n; }); };
        var clone = function (list, id, fn) { var L = el(head, list)[0], ks = Array.prototype.slice.call(L.children), e = ks.filter(function (x) { return x.getAttribute('id') === id; })[0].cloneNode(true), nid = String(Math.max.apply(null, ks.map(function (x) { return +x.getAttribute('id'); })) + 1); e.setAttribute('id', nid); fn(e); L.appendChild(e); L.setAttribute('itemCnt', L.children.length); return nid; };
        var memo = function (k, f) { return cache[k] || (cache[k] = f()); };
        var ch = function (sz, b, col) { return memo('c' + sz + b + col, function () { return clone('charProperties', '0', function (e) { e.setAttribute('height', sz * 100); e.setAttribute('textColor', col || '#000000'); if (b) { var n = head.createElementNS(HH, 'hh:bold'), u = el(e, 'underline')[0]; u ? e.insertBefore(n, u) : e.appendChild(n); } }); }); };
        var pp = function (al, left, hang, bf, af, ln) { return memo('p' + [al, left, hang, bf, af, ln], function () { return clone('paraProperties', '0', function (e) { el(e, 'align').forEach(function (x) { x.setAttribute('horizontal', al); }); el(e, 'lineSpacing').forEach(function (x) { x.setAttribute('value', ln); }); var v = { intent: -hang, left: left, prev: bf, next: af }; Object.keys(v).forEach(function (n) { el(e, n).forEach(function (x) { var d = false, p = x.parentNode; while (p && p.localName) { if (p.localName === 'default') d = true; p = p.parentNode; } x.setAttribute('value', d ? v[n] * 2 : v[n]); }); }); }); }); };
        var bf = function (fill) { return memo('b' + fill, function () { return clone('borderFills', '3', function (e) { if (fill) { var f = head.createElementNS(HC, 'hc:fillBrush'), w = head.createElementNS(HC, 'hc:winBrush'); w.setAttribute('faceColor', fill); w.setAttribute('hatchColor', '#999999'); w.setAttribute('alpha', '0'); f.appendChild(w); e.appendChild(f); } }); }); };
        var P = function (inner, p, brk) { return '<hp:p id="' + (++seq) + '" paraPrIDRef="' + p + '" styleIDRef="0" pageBreak="' + (brk ? 1 : 0) + '" columnBreak="0" merged="0">' + inner + '</hp:p>'; };
        var R = function (t, c) { return '<hp:run charPrIDRef="' + c + '">' + (t ? '<hp:t>' + esc(t) + '</hp:t>' : '<hp:t/>') + '</hp:run>'; };
        var M = 'left="425" right="425" top="170" bottom="170"', AL = { L: 'LEFT', C: 'CENTER', R: 'RIGHT' };
        var table = function (b, width, right) {
            var tw = b.w.reduce(function (a, x) { return a + x; }, 0), ws = b.w.map(function (x) { return Math.floor(width * x / tw); }), total = 0; ws[ws.length - 1] += width - ws.reduce(function (a, x) { return a + x; }, 0);
            var trs = b.rows.map(function (r, ri) {
                var hd = !b.nohead && ri === 0, last = b.sum && ri === b.rows.length - 1;
                var nl = Math.max.apply(null, r.map(function (t, i) { return String(t).split('\n').reduce(function (a, l) { return a + Math.max(1, Math.ceil(wide(l, 10) / (ws[i] - 900))); }, 0); }));
                var H = b.photo ? (ri % 2 ? 1900 : 15500) : b.hs ? b.hs[ri] : nl * 1450 + 400; total += H;
                return '<hp:tr>' + r.map(function (t, i) { var lab = hd || (b.lab === 'both' && i % 2 === 0) || (b.photo && ri % 2), f = lab ? HEAD : last ? SUM : ''; return '<hp:tc name="" header="' + (hd ? 1 : 0) + '" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="' + bf(f) + '"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">' + String(t).split('\n').map(function (l) { return P(R(l, ch(10, (hd || last || b.lab === 'both' && i % 2 === 0) ? 1 : 0)), pp(lab ? 'CENTER' : AL[(b.al || '')[i] || 'C'], 0, 0, 0, 0, 140)); }).join('') + '</hp:subList><hp:cellAddr colAddr="' + i + '" rowAddr="' + ri + '"/><hp:cellSpan colSpan="1" rowSpan="1"/><hp:cellSz width="' + ws[i] + '" height="' + H + '"/><hp:cellMargin ' + M + '/></hp:tc>'; }).join('') + '</hp:tr>';
            }).join('');
            return P('<hp:run charPrIDRef="' + ch(10, 0) + '"><hp:tbl id="' + (++seq) + '" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="' + (b.nohead ? 0 : 1) + '" rowCnt="' + b.rows.length + '" colCnt="' + ws.length + '" cellSpacing="0" borderFillIDRef="' + bf('') + '" noAdjust="0"><hp:sz width="' + width + '" widthRelTo="ABSOLUTE" height="' + total + '" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin ' + M + '/>' + trs + '</hp:tbl></hp:run>', pp(right ? 'RIGHT' : 'LEFT', 0, 0, 0, 500, 100));
        };
        var body = blocks.map(function (b) {
            if (b.k === 'tbl') return table(b, W);
            if (b.k === 'sign') return table({ w: b.names.map(function () { return 1; }), rows: [b.names, b.names.map(function () { return ''; })], hs: [1700, 4200] }, b.names.length * 5400, true);
            var t = TXT[b.k](b.t);
            if (b.k === 'title') return P(R(t, ch(20, 1)), pp('CENTER', 0, 0, 0, 1000, 150));
            if (b.k === 'h') return P(R(t, ch(14, 1)), pp('LEFT', 0, 0, b.brk ? 0 : 1400, 400, 150), b.brk);
            if (b.k === 's') return P(R(t, ch(11.5, 1)), pp('LEFT', 500, 0, 500, 250, 150));
            if (b.k === 'n') return P(R(t, ch(9.5, 0, '#475569')), pp('LEFT', 2400, 1400, 0, 200, 150));
            return P(R(t, ch(11, 0)), pp('JUSTIFY', b.k === 'o' ? 2650 : 1000, b.k === 'o' ? 1650 : 0, 0, 200, 160));
        }).join('');
        var out = new window.JSZip(), sec = await z.file('Contents/section0.xml').async('string');
        out.file('mimetype', await z.file('mimetype').async('uint8array'), { compression: 'STORE' });
        for (var n of Object.keys(z.files)) { if (n === 'mimetype' || z.files[n].dir) continue; var d = await z.file(n).async('uint8array'); if (n === 'Contents/section0.xml') d = sec.replace('</hs:sec>', function () { return body + '</hs:sec>'; }); if (n === 'Contents/header.xml') d = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' + new XMLSerializer().serializeToString(head).replace(/^<\?xml[^>]*\?>/, ''); out.file(n, d); }
        return out.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/hwp+zip' });
    }
    async function docx(blocks) {
        var W = 9400, X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', F = '<w:rFonts w:ascii="맑은 고딕" w:hAnsi="맑은 고딕" w:eastAsia="맑은 고딕"/>';
        var P = function (t, o) { o = o || {}; return '<w:p><w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + (o.brk ? '<w:pageBreakBefore/>' : '') + '<w:spacing w:before="' + (o.bf || 0) + '" w:after="' + (o.af || 0) + '" w:line="' + (o.ln || 300) + '" w:lineRule="auto"/><w:ind w:left="' + (o.left || 0) + '" w:hanging="' + (o.hang || 0) + '"/><w:jc w:val="' + (o.al || 'left') + '"/></w:pPr><w:r><w:rPr>' + F + (o.b ? '<w:b/>' : '') + (o.col ? '<w:color w:val="' + o.col + '"/>' : '') + '<w:sz w:val="' + (o.sz || 22) + '"/></w:rPr><w:t xml:space="preserve">' + esc(t) + '</w:t></w:r></w:p>'; };
        var AL = { L: 'left', C: 'center', R: 'right' };
        var table = function (b, width, right) {
            var tw = b.w.reduce(function (a, x) { return a + x; }, 0), ws = b.w.map(function (x) { return Math.floor(width * x / tw); });
            return '<w:tbl><w:tblPr><w:tblW w:w="' + width + '" w:type="dxa"/>' + (right ? '<w:jc w:val="right"/>' : '') + '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) { return '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>'; }).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + ws.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + b.rows.map(function (r, ri) {
                var hd = !b.nohead && ri === 0, last = b.sum && ri === b.rows.length - 1, H = b.photo ? (ri % 2 ? 0 : 3300) : b.hs ? b.hs[ri] / 5 : 0;
                return '<w:tr><w:trPr><w:cantSplit/>' + (H ? '<w:trHeight w:val="' + Math.round(H) + '"/>' : '') + (hd && !b.hs ? '<w:tblHeader/>' : '') + '</w:trPr>' + r.map(function (t, i) { var lab = hd || (b.lab === 'both' && i % 2 === 0) || (b.photo && ri % 2), f = lab ? HEAD : last ? SUM : ''; return '<w:tc><w:tcPr><w:tcW w:w="' + ws[i] + '" w:type="dxa"/>' + (f ? '<w:shd w:val="clear" w:color="auto" w:fill="' + f.slice(1) + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr>' + String(t).split('\n').map(function (l) { return P(l, { sz: 20, b: lab && !b.photo || last, al: lab ? 'center' : AL[(b.al || '')[i] || 'C'], bf: 30, af: 30, ln: 260 }); }).join('') + '</w:tc>'; }).join('') + '</w:tr>';
            }).join('') + '</w:tbl>' + P('', { sz: 8, ln: 200 });
        };
        var body = blocks.map(function (b) {
            if (b.k === 'tbl') return table(b, W);
            if (b.k === 'sign') return table({ w: b.names.map(function () { return 1; }), rows: [b.names, b.names.map(function () { return ''; })], hs: [1700, 4200] }, b.names.length * 1150, true);
            var t = TXT[b.k](b.t);
            return P(t, { title: { sz: 40, b: 1, al: 'center', af: 200 }, h: { sz: 28, b: 1, bf: 280, af: 100, brk: b.brk, keep: 1 }, s: { sz: 23, b: 1, bf: 100, af: 60, left: 100, keep: 1 }, n: { sz: 19, col: '475569', left: 480, hang: 280, af: 50 }, o: { left: 530, hang: 330, af: 50 }, d: { left: 200, af: 40 } }[b.k]);
        }).join('');
        var z = new window.JSZip();
        z.file('[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
        z.file('_rels/.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
        z.file('word/document.xml', X + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1247" w:bottom="1134" w:left="1247" w:header="700" w:footer="700" w:gutter="0"/></w:sectPr></w:body></w:document>');
        return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    }
    function text(blocks) { return blocks.map(function (b) { return b.k === 'sign' ? '' : b.k === 'tbl' ? (b.photo ? '' : b.rows.map(function (r) { return r.map(function (t) { return String(t).replace(/\n/g, ' '); }).join('\t'); }).join('\n')) : (b.k === 'h' ? '\n' : '') + TXT[b.k](b.t); }).filter(Boolean).join('\n').trim(); }

    // 엑셀에서 붙여 넣은 날짜: 2026-03-05, 2026. 3. 5., 3/5, 3월 5일
    function date(s, start) { var m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(s || ''), y, a, b; if (m) { y = m[1]; a = m[2]; b = m[3]; } else { m = /^\s*(\d{1,2})\D+(\d{1,2})/.exec(s || ''); if (!m) return ''; a = m[1]; b = m[2]; y = (start || String(new Date().getFullYear())).slice(0, 4); if (start && +a < +start.slice(5, 7)) y = String(+y + 1); } if (+a < 1 || +a > 12 || +b < 1 || +b > 31) return ''; return y + '-' + ('0' + a).slice(-2) + '-' + ('0' + b).slice(-2); }

    function sample(type) {
        if (type === 'case') return { type: 'case', sample: true, name: '통합사례관리 사업', start: '2026-01-02', end: '2026-12-31', target: '복합 욕구가 있는 가구', place: '사례관리사 2명, 슈퍼바이저 1명', owner: '사례관리팀 OOO', sign: '담당, 팀장, 관장', goal: '여러 어려움이 겹친 가구가 필요한 서비스를 제때 이용하고 스스로 세운 생활 목표를 이루도록 지원',
            rows: [['사례관리 가구', '가구', 15, 16], ['가정방문', '회', 180, 171], ['전화 상담', '회', 360, 402], ['서비스 연계', '건', 60, 66], ['통합사례회의', '회', 12, 10]].map(function (r, i) { return { id: 'r' + i, name: r[0], unit: r[1], g: r[2], r: r[3] }; }), ga: 31, gb: 11, gc: 6,
            miss: { r1: { tpl: WHY.etc[0].w, why: 'x', did: WHY.etc[0].d[1], next: WHY.etc[0].n[0] }, r4: { tpl: WHY.etc[1].w, why: 'x', did: WHY.etc[1].d[0], next: WHY.etc[1].n[0] } },
            budget: [['긴급 생계·의료비', 5000000, 4930000, '11가구 지원'], ['회의·슈퍼비전비', 1200000, 1000000, '100,000원 × 10회'], ['방문 교통비', 1300000, 1235000, '가정방문 171회']].map(function (b, i) { return { id: 'b' + i, name: b[0], b: b[1], s: b[2], m: b[3] }; }), leftWhy: '열지 못한 회의 2회분',
            quotes: [{ w: '참여자 A(50대)', t: '혼자였으면 병원 갈 생각도 못 했을 거예요.' }], plan: '종결한 가구는 6개월 동안 두 달에 한 번 안부를 확인함', photos: 0, attach: '서비스 연계 목록, 예산 집행 증빙 목록', sessions: [], chg: [], sat: [] };
        var thu = function (m, i) { var f = new Date(Date.UTC(2026, m - 1, 1)).getUTCDay(), x = 1 + (11 - f) % 7 + i * 7; return '2026-' + ('0' + m).slice(-2) + '-' + ('0' + x).slice(-2); }, ses = [], menu = ['된장찌개와 나물', '불고기', '배추김치', '잡채', '생선조림', '계란말이와 멸치볶음'], byM = { 3: [19, 20, 19, 19], 4: [20, 19, 20, 19], 5: [19, 20, 19, 19], 6: [18, 19, 18, 17], 7: [15, 14, 16, 15], 8: [13, 14], 9: [18, 18, 19, 18], 10: [19, 20, 19, 19], 11: [18, 19, 17, 17] };
        Object.keys(byM).forEach(function (m) { byM[m].forEach(function (n, i) { ses.push({ d: thu(+m, i), t: menu[ses.length % 6] + ' 만들기', n: n }); }); });
        return { type: 'prog', sample: true, name: '마음 잇는 한 끼', start: '2026-03-02', end: '2026-11-30', target: '65세 이상 혼자 사는 어르신 20명', place: '복지관 2층 조리실', owner: '지역복지팀 OOO', sign: '담당, 팀장, 관장', goal: '혼자 사는 어르신이 함께 요리하고 나누며 안부를 묻고 지낼 이웃을 만들도록 지원', cap: 20, sessions: ses,
            rows: [{ id: 'r0', k: 'cnt', name: '요리모임 운영', unit: '회', g: 36, r: '' }, { id: 'r1', k: 'sum', name: '참여 연인원', unit: '명', g: '', r: '' }, { id: 'r2', k: 'uniq', name: '참여 실인원', unit: '명', g: 20, r: 22 }, { id: 'r3', name: '이웃 반찬 나눔', unit: '회', g: 9, r: 9 }],
            miss: { r0: { tpl: WHY.cnt[0].w, why: 'x', did: WHY.cnt[0].d[0], next: WHY.cnt[0].n[0] }, r1: { tpl: WHY.sum[0].w, why: 'x', did: WHY.sum[0].d[0], next: WHY.sum[0].n[0] } },
            budget: [['재료비', 3000000, 2870000, '식재료 34회, 나눔 9회'], ['강사비', 1440000, 1360000, '40,000원 × 34회'], ['홍보·인쇄비', 200000, 200000, '안내지, 레시피북'], ['소모품비', 360000, 352000, '앞치마, 위생용품']].map(function (b, i) { return { id: 'b' + i, name: b[0], b: b[1], s: b[2], m: b[3] }; }), leftWhy: '식재료 단체 구매로 절감',
            chg: [{ name: '일주일 중 이웃과 대화한 날', unit: '일', a: 1.8, b: 3.4 }, { name: '안부를 주고받는 이웃 수', unit: '명', a: 1.2, b: 2.9 }], chgN: 18, sat: [{ q: '프로그램이 도움이 되었다', v: 4.7 }, { q: '설명이 이해하기 쉬웠다', v: 4.6 }, { q: '모임 시간이 알맞았다', v: 3.9 }, { q: '다음에도 참여하고 싶다', v: 4.8 }], satN: 20, satG: 4,
            quotes: [{ w: '참여자 A(70대)', t: '혼자 먹을 땐 물 말아 먹었는데, 여기 오는 날은 아침부터 기다려져요.' }], plan: '희망하는 참여자를 반찬 나눔 봉사자로 세움', photos: 4, attach: '만족도 조사 결과표, 예산 집행 증빙 목록' };
    }
    window.SabokReport = { model: model, hwpx: hwpx, docx: docx, text: text, sample: sample, WHY: WHY, kindOf: kindOf, fill: fill, num: num, won: won, date: date };
})();
