/* 결과보고서 자동 작성 화면 — 입력 → reportgen.model() → 미리보기 */
(function () {
    'use strict';
    var R = window.SabokReport, num = R.num, won = R.won, $ = function (i) { return document.getElementById(i); }, KEY = 'sabok_report_v1', uid = 100, S, last = {}, M, dirty = false;
    var LIB = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    // 표마다 칸 정의: [이름, 머리글, 너비, 종류]
    var T = {
        sessions: [['d', '날짜', '118px', 'date'], ['t', '내용', '1fr', ''], ['n', '인원', '54px', 'num']],
        rows: [['name', '항목', '1.5fr', ''], ['unit', '단위', '46px', ''], ['g', '목표', '1fr', 'num'], ['r', '실적', '1fr', 'num']],
        budget: [['name', '항목', '1fr', ''], ['b', '예산(원)', '1.1fr', 'num'], ['s', '집행(원)', '1.1fr', 'num'], ['m', '산출 내역', '1fr', '']],
        chg: [['name', '무엇이 (지표)', '1.8fr', ''], ['unit', '단위', '46px', ''], ['a', '사전', '1fr', 'num'], ['b', '사후', '1fr', 'num']],
        sat: [['q', '문항', '1fr', ''], ['v', '평균', '64px', 'num']],
        quotes: [['w', '누가', '110px', ''], ['t', '한 말 그대로', '1fr', '']]
    };
    var esc = function (s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var money = function (v) { var n = num(v); return n === null ? (v || '') : won(n); };
    function blank(type) {
        var row = function (n, u, k) { return { id: 'r' + (++uid), name: n, unit: u, k: k || '', g: '', r: '' }; }, e = function (n) { var a = []; while (n--) a.push({ id: 'x' + (++uid) }); return a; };
        return { type: type, sign: '담당, 팀장, 관장', sessions: type === 'case' ? [] : e(4), rows: type === 'case' ? [row('사례관리 가구', '가구'), row('가정방문', '회'), row('전화 상담', '회'), row('서비스 연계', '건'), row('통합사례회의', '회')] : [row('프로그램 운영', '회', 'cnt'), row('참여 연인원', '명', 'sum'), row('참여 실인원', '명', 'uniq')], budget: e(3), chg: e(type === 'case' ? 1 : 2), sat: type === 'case' ? [] : [{ q: '프로그램이 도움이 되었다' }, { q: '설명이 이해하기 쉬웠다' }, { q: '모임 시간이 알맞았다' }, { q: '다음에도 참여하고 싶다' }], quotes: [{ w: '참여자 A' }], miss: {}, over: {}, photos: 4 };
    }
    function grid(name) {
        var cols = T[name], st = 'grid-template-columns:' + cols.map(function (c) { return c[2]; }).join(' ') + ' 22px';
        $('t-' + name).innerHTML = '<div class="gh" style="' + st + '">' + cols.map(function (c) { return '<span>' + c[1] + '</span>'; }).join('') + '<span></span></div>' + (S[name] || []).map(function (r, i) {
            return '<div class="gr" style="' + st + '">' + cols.map(function (c) { return '<input ' + (c[3] === 'date' ? 'type="date"' : 'type="text"') + (c[3] === 'num' ? ' inputmode="decimal" class="num"' : '') + ' aria-label="' + (i + 1) + '번째 줄 ' + c[1] + '" data-l="' + name + '" data-i="' + i + '" data-c="' + c[0] + '" value="' + esc(name === 'budget' && c[3] === 'num' ? money(r[c[0]]) : r[c[0]]) + '">'; }).join('') + '<button type="button" class="x" data-del="' + name + '" data-i="' + i + '" aria-label="' + (i + 1) + '번째 줄 지우기">✕</button></div>';
        }).join('');
    }
    function all() {
        Object.keys(T).forEach(grid);
        document.querySelectorAll('[data-f]').forEach(function (e) { e.value = S[e.dataset.f] === undefined ? '' : S[e.dataset.f]; });
        document.querySelectorAll('#type button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === S.type); b.setAttribute('aria-pressed', b.dataset.t === S.type); });
        var c = S.type === 'case'; $('c-ses').hidden = c; $('goals').hidden = !c; $('l-place').textContent = c ? '수행 인력' : '장소'; $('smp').hidden = !S.sample;
        document.querySelectorAll('.no').forEach(function (e, i) { e.textContent = '②③④⑤⑥⑦'[c ? i : i + 1]; });
        missKey = ''; last = {}; update(true);
    }
    var missKey = '';
    function missCards() {
        var ms = M.calc.rows.filter(function (r) { return r.miss; }), key = ms.map(function (r) { return r.id + r.name + r.k; }).join('|');
        $('c-miss').hidden = !ms.length;
        if (key !== missKey) {
            missKey = key;
            $('t-miss').innerHTML = ms.map(function (r) { return '<div class="miss" id="miss-' + r.id + '"><b class="t"></b><div class="q">왜 그랬어요?</div><div class="chips" data-p="why"></div><textarea rows="2" data-m="why" aria-label="미달 사유" placeholder="위에서 고르거나 직접 쓰기"></textarea><div class="q">그때 뭘 했어요?</div><div class="chips" data-p="did"></div><textarea rows="1" data-m="did" aria-label="당시 조치" placeholder="실제로 한 일만"></textarea><div class="q">다음엔 어떻게 할까요?</div><div class="chips" data-p="next"></div><textarea rows="1" data-m="next" aria-label="개선 방안" placeholder="위에서 고르거나 직접 쓰기"></textarea></div>'; }).join('');
        }
        ms.forEach(function (r) {
            var box = $('miss-' + r.id), m = S.miss[r.id] || {}, W = R.WHY[R.kindOf(r)], w = W.filter(function (x) { return x.w === m.tpl; })[0];
            box.querySelector('.t').textContent = r.name + ' ' + r.p + ' (' + won(r.g - r.r) + r.u + ' 부족)';
            var put = function (p, list, val) { box.querySelector('[data-p=' + p + ']').innerHTML = list.map(function (x) { return '<button type="button" data-v="' + esc(x[1]) + '" class="' + (x[1] === val ? 'on' : '') + '" aria-pressed="' + (x[1] === val) + '">' + esc(x[0]) + '</button>'; }).join(''); };
            put('why', W.map(function (x) { return [x.l, x.w]; }), m.tpl);
            var pool = function (k) { var a = []; (w ? [w] : W).forEach(function (x) { x[k].forEach(function (t) { if (a.indexOf(t) < 0) a.push(t); }); }); return a.slice(0, 5).map(function (t) { return [t, t]; }); };
            put('did', pool('d'), m.did); put('next', pool('n'), m.next);
            var tx = { why: m.tpl ? R.fill(m.tpl, r) : m.why || '', did: m.did || '', next: m.next || '' };
            box.querySelectorAll('textarea').forEach(function (t) { if (t !== document.activeElement) t.value = tx[t.dataset.m]; });
        });
    }
    var todo = function (t) { return esc(t).replace(/\[(?!붙임)[^\]]+\]/g, '<span class="todo">$&</span>'); };
    function paper(quiet) {
        var now = {}, chg = function (k, v) { now[k] = v; return !quiet && last[k] !== undefined && last[k] !== v || (!quiet && last[k] === undefined) ? ' fl' : ''; };
        $('paper').innerHTML = M.blocks.map(function (b) {
            var g = ' data-go="' + (b.go || '') + '" data-key="' + b.key + '"';
            if (b.k === 'sign') return '<table class="sign"' + g + '><tr>' + b.names.map(function (n) { return '<td class="b">' + esc(n) + '</td>'; }).join('') + '</tr><tr>' + b.names.map(function () { return '<td></td>'; }).join('') + '</tr></table>';
            if (b.k === 'tbl') return '<table' + g + '><colgroup>' + b.w.map(function (w) { return '<col style="width:' + w + '%">'; }).join('') + '</colgroup>' + b.rows.map(function (r, ri) { var sum = b.sum && ri === b.rows.length - 1; return '<tr' + (sum ? ' class="sum"' : '') + '>' + r.map(function (t, i) { if (b.photo && !(ri % 2)) return '<td class="ph">사진</td>'; var lab = !b.nohead && ri === 0 || b.lab === 'both' && i % 2 === 0; return '<td class="' + (lab ? 'b' : (b.al || '')[i] || 'C') + chg(b.key + '/' + (sum ? 'sum' : r[0] && !b.nohead ? r[0].split('\n')[0] : ri) + '/' + i, t) + '">' + todo(t) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
            if (b.k === 'o') return '<div class="o' + (b.edited ? ' ed' : '') + (b.stale ? ' stale' : '') + '"' + g + '><i>○</i><span class="' + chg(b.key, b.t) + '">' + todo(b.t) + '</span><button type="button" data-edit="' + b.key + '" aria-label="이 문장 고치기">✏️</button>' + (b.edited ? '<button type="button" data-auto="' + b.key + '" aria-label="자동 문장으로 되돌리기">↩</button>' : '') + '</div>';
            return '<div class="' + b.k + (b.brk ? ' brk' : '') + (b.k === 'h' || b.k === 's' ? '' : chg(b.key, b.t)) + '"' + g + '>' + (b.k === 'n' ? '※ ' : '') + todo(b.t) + '</div>';
        }).join('');
        last = now;
    }
    function update(quiet) {
        M = R.model(S); var c = M.calc;
        c.rows.forEach(function (r, i) { [['g', r.ag, r.g], ['r', r.ar, r.r]].forEach(function (x) { var e = document.querySelector('[data-l=rows][data-i="' + i + '"][data-c=' + x[0] + ']'); if (!e) return; if (x[1]) { e.value = won(x[2]); e.readOnly = true; e.classList.add('auto'); e.title = '🔗 회차 기록에서 자동으로 채워요'; } else if (e.readOnly) { e.readOnly = false; e.classList.remove('auto'); e.title = ''; e.value = S.rows[i][x[0]] === undefined ? '' : S.rows[i][x[0]]; } }); });
        $('lv-ses').textContent = c.n ? '🔗 ' + c.n + '회 · 연인원 ' + won(c.sum) + '명 · 회당 평균 ' + (c.sum / c.n).toFixed(1) + '명' : '';
        var ok = c.rows.filter(function (r) { return r.ok; }); $('lv-rows').textContent = ok.map(function (r) { return r.name + ' ' + r.p; }).join(' · ');
        $('lv-budget').textContent = c.B > 0 ? '집행률 ' + (c.E / c.B * 100).toFixed(1) + '% · ' + (c.E > c.B ? '초과 ' : '잔액 ') + won(Math.abs(c.B - c.E)) + '원' : '';
        missCards(); if (!document.querySelector('#paper textarea')) paper(quiet);
        var red = M.checks.filter(function (k) { return k.lv === 'red'; }), sorted = red.concat(M.checks.filter(function (k) { return k.lv !== 'red'; }));
        $('checks').innerHTML = (red.length ? '' : '<div class="msg" style="margin:0 0 6px;">🎉 빈칸이 없어요. 아래만 확인하고 받아 가세요.</div>') + sorted.map(function (k) { return '<button type="button" class="chk ' + k.lv + '" data-go="' + (typeof k.go === 'string' ? k.go : '') + '" data-key="' + (k.go && k.go.key || '') + '">' + (k.lv === 'red' ? '🔸 ' : '☑️ ') + esc(k.t) + '</button>'; }).join('');
        $('dock').innerHTML = document.body.classList.contains('see') ? '' : (ok.length ? '달성률 ' + ok.slice(0, 2).map(function (r) { return r.p; }).join(', ') + '<br>' : '') + '확인할 것 ' + red.length + '개';
    }
    function go(id, key) {
        if (key) { document.body.classList.add('see'); see(); var l = document.querySelector('#paper [data-key="' + key + '"]'); if (l) { l.scrollIntoView({ block: 'center' }); l.classList.add('hit'); } return; }
        document.body.classList.remove('see'); see(); var e = $(id); if (!e || e.hidden) return;
        e.scrollIntoView({ block: /^c-|^miss-|^top/.test(id) ? 'start' : 'center', behavior: 'smooth' }); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); if (e.matches('input,textarea')) e.focus({ preventScroll: true });
    }
    function see() { var s = document.body.classList.contains('see'); $('see').textContent = s ? '✏️ 이어서 쓰기' : '📄 보고서 보기'; if (S) update(true); }
    function say(t, bad) { $('msg').hidden = false; $('msg').textContent = t; $('msg').classList.toggle('bad', !!bad); }

    document.addEventListener('input', function (ev) {
        var e = ev.target, d = e.dataset; dirty = true;
        if (d.f) S[d.f] = e.value;
        else if (d.l) S[d.l][+d.i][d.c] = e.value;
        else if (d.m) { var id = e.closest('.miss').id.slice(5), m = S.miss[id] = S.miss[id] || {}; m[d.m] = e.value; if (d.m === 'why') m.tpl = ''; }
        else return;
        update();
    });
    document.addEventListener('focusout', function (ev) { var d = ev.target.dataset; if (d && d.l === 'budget' && (d.c === 'b' || d.c === 's')) ev.target.value = money(ev.target.value); });
    // 엑셀에서 여러 칸을 복사해 붙여 넣기
    document.addEventListener('paste', function (ev) {
        var e = ev.target, d = e.dataset; if (!d || !d.l) return; var t = ev.clipboardData.getData('text'); if (!/[\t\n]/.test(t.replace(/\s+$/, ''))) { if (e.type === 'date') { var v = R.date(t, S.start); if (v) { ev.preventDefault(); S[d.l][+d.i][d.c] = v; e.value = v; update(); } } return; }
        ev.preventDefault(); var cols = T[d.l], c0 = cols.map(function (c) { return c[0]; }).indexOf(d.c), i = +d.i, bad = 0, list = S[d.l];
        t.replace(/\r/g, '').replace(/\n+$/, '').split('\n').forEach(function (l) {
            var cs = l.split('\t'), first = cols[c0]; if (!l.trim()) return;
            if (first[3] === 'date' && !R.date(cs[0], S.start)) { if (num(cs[2]) === null) return; bad++; }   // 머리글·합계 줄은 건너뛴다
            var tail = cols[c0 + cs.length - 1]; if (d.l === 'budget' && c0 === 0 && cs.length > 1 && (num(cs[1]) === null || /^(합|총|소)\s*계$/.test(cs[0].trim()))) return;
            if (d.l === 'sessions' && /^(합|총|소)?\s*계$/.test(cs[0].trim())) { bad--; return; }
            if (!list[i]) list[i] = { id: 'x' + (++uid) };
            cs.forEach(function (v, k) { var c = cols[c0 + k]; if (c) list[i][c[0]] = c[3] === 'date' ? R.date(v, S.start) : v.trim(); }); i++;
        });
        dirty = true; grid(d.l); update(); if (bad > 0) alert('날짜를 못 읽은 줄이 ' + bad + '개 있어요. 빈 날짜 칸을 채워 주세요.');
    });
    document.addEventListener('click', async function (ev) {
        var b = ev.target.closest('button'), d = b ? b.dataset : {};
        if (d.edit) {
            var bl = M.blocks.filter(function (x) { return x.key === d.edit; })[0], row = b.closest('.o'); row.innerHTML = '<textarea rows="3"></textarea>'; row.style.display = 'block'; var ta = row.firstChild; ta.value = bl.t; ta.focus();
            var done = false, fin = function (keep) { if (done) return; done = true; var v = ta.value.replace(/\s*\n\s*/g, ' ').trim(), base = bl.edited ? bl.auto : bl.t; if (keep && v !== bl.t) { S.over = S.over || {}; if (!v || v === base) delete S.over[bl.key]; else S.over[bl.key] = { base: base, text: v }; dirty = true; } ta.remove(); update(true); };
            ta.addEventListener('blur', function () { fin(true); }); ta.addEventListener('keydown', function (k) { if (k.key === 'Escape') fin(false); if (k.key === 'Enter' && !k.isComposing) { k.preventDefault(); fin(true); } }); return;
        }
        if (d.auto) { delete S.over[d.auto]; update(); return; }
        if (d.add) { S[d.add] = S[d.add] || []; S[d.add].push({ id: 'x' + (++uid) }); grid(d.add); update(); var all2 = document.querySelectorAll('[data-l=' + d.add + '][data-i="' + (S[d.add].length - 1) + '"]'); all2[0].focus(); return; }
        if (d.del) { S[d.del].splice(+d.i, 1); dirty = true; grid(d.del); missKey = ''; update(); return; }
        if (d.v !== undefined) {
            var id = b.closest('.miss').id.slice(5), p = b.parentNode.dataset.p, m = S.miss[id] = S.miss[id] || {}; dirty = true;
            if (p === 'why') { var on = m.tpl === d.v, r = M.calc.rows.filter(function (x) { return x.id === id; })[0], W = R.WHY[R.kindOf(r)], old = W.filter(function (x) { return x.w === m.tpl; })[0], nw = W.filter(function (x) { return x.w === d.v; })[0]; m.tpl = on ? '' : d.v; m.why = on ? '' : 'x'; if (old && old.d.indexOf(m.did) >= 0) m.did = ''; if (!m.next || old && old.n.indexOf(m.next) >= 0) m.next = on ? '' : nw.n[0]; }
            else m[p] = m[p] === d.v ? '' : d.v;
            update(); return;
        }
        if (d.t) { if (d.t !== S.type) { if (!S.sample && dirty && !confirm('종류를 바꾸면 쓰던 내용이 지워져요. 바꿀까요?')) return; S = S.sample ? R.sample(d.t) : blank(d.t); dirty = false; all(); } return; }
        if (b && b.id === 'clear') { if (!S.sample && dirty && !confirm('쓰던 내용을 모두 비울까요?')) return; S = blank(S.type); dirty = false; all(); go('f-name'); return; }
        if (b && b.id === 'ex') { if (!S.sample && dirty && !confirm('예시를 열면 쓰던 내용이 지워져요. 열까요?')) return; S = R.sample(S.type); dirty = false; all(); return; }
        if (b && b.id === 'see') { document.body.classList.toggle('see'); see(); window.scrollTo(0, document.body.classList.contains('see') ? document.querySelector('.prev').offsetTop - 10 : 0); return; }
        if (b && b.id === 'save') { try { localStorage.setItem(KEY, JSON.stringify(S)); dirty = false; $('forget').hidden = false; say('💾 저장했어요. 이 기기에서 다시 열면 이어서 쓸 수 있어요.'); } catch (e) { say('저장하지 못했어요. 브라우저의 저장 공간 설정을 확인해 주세요.', 1); } return; }
        if (b && b.id === 'forget') { if (!confirm('이 기기에 저장한 내용을 지울까요?')) return; localStorage.removeItem(KEY); $('forget').hidden = true; say('지웠어요. 화면에 있는 내용은 창을 닫으면 사라져요.'); return; }
        if (d.d) {
            if (d.d === 'copy') { try { await navigator.clipboard.writeText(R.text(M.blocks)); say('📋 복사했어요.'); } catch (e) { say('복사하지 못했어요. 한글이나 워드로 받아 주세요.', 1); } return; }
            b.disabled = true;
            try {
                if (!window.JSZip) await new Promise(function (ok, no) { var s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
                var f = await R[d.d](M.blocks), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = ((S.name || '').replace(/[\\/:*?"<>|]/g, ' ').trim() || '사업') + '_결과보고서.' + d.d; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
                var n = M.checks.filter(function (k) { return k.lv === 'red'; }).length; say('📥 받았어요.' + (n ? ' 아직 확인할 것이 ' + n + '개 있어요. [ ] 표시를 채워 주세요.' : ' 열어서 한 번 확인해 주세요.'), n);
            } catch (e) { say('파일을 만들지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.', 1); }
            b.disabled = false; return;
        }
        if (ev.target.closest('#paper textarea')) return;
        var g = ev.target.closest('[data-go]'); if (g && (g.dataset.go || (g.classList.contains('chk') && g.dataset.key))) go(g.dataset.go, g.classList.contains('chk') ? g.dataset.key : '');
    });
    window.addEventListener('beforeunload', function (e) { if (dirty && !S.sample) { e.preventDefault(); e.returnValue = ''; } });

    try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
    if (S && S.rows) { $('forget').hidden = false; S.miss = S.miss || {}; S.over = S.over || {}; uid = Date.now() % 1e9; } else S = R.sample('prog');
    all();
})();
