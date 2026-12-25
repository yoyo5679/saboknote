/* 사복노트: 서식 버튼 (/tools/doc-format.html)
   붙여 넣은 글을 공문·보고서·회의록 모양으로 맞추고 한글 파일(hwpx)로 만든다.
   기관 양식(hwpx)을 올리면 그 안의 고른 자리에 본문을 넣는다. 글과 파일은 기기 안에서만 처리한다. */
(function () {
    'use strict';
    var GA = '가나다라마바사아자차카타파하';
    var MODES = {
        letter: { name: '공문', marks: ['1.', '가.', '1)', '가)'], pad: 2, size: 1200 },
        report: { name: '보고서', marks: ['□', '○', '-', '·'], pad: 1, size: 1400 },
        minutes: { name: '회의록', marks: ['1.', '○', '-', '·'], pad: 1, size: 1200 }
    };

    /* ---------- 글 읽기 ---------- */
    function plain(s) { return s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/`([^`]+)`/g, '$1'); }

    // 앞머리 기호를 떼어 낸다 → { kind, rest } | null. 날짜(2026. 1. 2.)나 소수는 번호로 보지 않는다
    function marker(line) {
        var ind = /^[\s\u3000]*/.exec(line)[0].replace(/\t/g, '    ').length, t = line.trim(), m;
        if ((m = /^(#{2,6})\s+(.*)$/.exec(t))) {
            var inner = marker(m[2]);
            return { kind: 'h' + m[1].length, rest: inner ? inner.rest : m[2] };
        }
        if ((m = /^\d{1,2}\.\s*(?=[^\d\s])(.*)$/.exec(t))) return { kind: 'n.', rest: m[1] };
        if ((m = /^([가-힣])\.\s+(.*)$/.exec(t)) && GA.indexOf(m[1]) >= 0) return { kind: 'g.', rest: m[2] };
        if ((m = /^\d{1,2}\)\s*(.*)$/.exec(t))) return { kind: 'n)', rest: m[1] };
        if ((m = /^([가-힣])\)\s*(.*)$/.exec(t)) && GA.indexOf(m[1]) >= 0) return { kind: 'g)', rest: m[2] };
        if ((m = /^\((\d{1,2}|[가-하])\)\s*(.*)$/.exec(t))) return { kind: '(', rest: m[2] };
        if ((m = /^[①-⑳]\s*(.*)$/.exec(t))) return { kind: 'c', rest: m[1] };
        if ((m = /^[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]\.?\s*(.*)$/.exec(t))) return { kind: 'R', rest: m[1] };
        if ((m = /^([□■◻◼❑▢]|ㅁ(?=\s))\s*(.*)$/.exec(t))) return { kind: 'box', rest: m[2] };
        if ((m = /^([○●◦◯❍]|[ㅇo](?=\s))\s*(.*)$/.exec(t))) return { kind: 'cir' + ind, rest: m[2] };
        if ((m = /^([-–—*•·‣▪∙])\s+(.*)$/.exec(t))) return { kind: 'dash' + (/[·∙▪]/.test(m[1]) ? 'dot' : '') + ind, rest: m[2] };
        return null;
    }

    function parse(text, mode) {
        var out = { to: '', title: '', lines: [] }, stack = [], attach = false, table = null;
        var push = function (l) { out.lines.push(l); };
        String(text || '').replace(/\r/g, '').split('\n').some(function (raw) {
            var t = plain(raw).trim(), m;
            if (/^-{3,}\s*참고\s*-{3,}$/.test(t)) return true;         // AI가 덧붙인 확인용 글은 뺀다
            if (/^```|^[-*_=]{3,}$/.test(t)) return false;
            if (/^\|.*\|$/.test(t) || (raw.indexOf('\t') > 0 && t.indexOf('\t') > 0)) {
                if (/^\|[\s:|-]+\|$/.test(t)) return false;
                var row = (t[0] === '|' ? t.slice(1, -1).split('|') : t.split('\t')).map(function (c) { return c.trim(); });
                if (!table) { table = { type: 'table', rows: [] }; push(table); }
                table.rows.push(row);
                return false;
            }
            table = null;
            if (!t) return false;
            if (mode === 'letter') {
                if (!out.to && (m = /^수\s*신(?:자|처)?\s*[:：]?\s+(.+)$/.exec(t))) { out.to = m[1]; return false; }
                if (!out.title && (m = /^제\s*목\s*[:：]?\s+(.+)$/.exec(t))) { out.title = m[1]; return false; }
                if (/^\(?\s*경\s*유\s*\)?$/.test(t)) return false;
                t = t.replace(/\s*끝\s*\.$/, '');                      // '끝.'은 만들 때 다시 붙인다
                if (!t) return false;
            }
            if ((m = /^붙\s*임(?:자료)?\s*[:：]?\s*(.*)$/.exec(t)) && !/^(은|는|을|를|과|와|의|에)/.test(m[1])) {
                attach = true;
                if (m[1]) push({ type: 'attach', text: (marker(m[1]) || { rest: m[1] }).rest });
                return false;
            }
            var k = marker(/^[\s\u3000]*/.exec(raw)[0] + t);
            if (attach) {
                if (k) { push({ type: 'attach', text: k.rest }); return false; }
                if (/\d+부\.?$/.test(t)) { push({ type: 'attach', text: t }); return false; }
                attach = false;
            }
            if (/^#\s+/.test(t)) { push({ type: 'title', text: t.replace(/^#\s+/, '') }); stack = []; return false; }
            if (/^※/.test(t)) { push({ type: 'note', text: t.replace(/^※\s*/, ''), level: Math.max(1, stack.length) }); return false; }
            if (k) {
                // 처음 보는 기호는 한 단계 안쪽, 이미 나온 기호면 그 단계로 돌아간다
                var at = stack.indexOf(k.kind);
                if (at >= 0) stack = stack.slice(0, at + 1); else stack.push(k.kind);
                push({ type: 'item', level: Math.min(4, stack.length), text: k.rest });
                return false;
            }
            if (!out.lines.length && mode !== 'letter' && t.length <= 40 && !/[.다요]$/.test(t)) push({ type: 'title', text: t });
            else push({ type: 'body', text: t });
            return false;
        });
        return out;
    }

    /* ---------- 날짜·시간 표기 ---------- */
    function two(n) { return (n < 10 ? '0' : '') + n; }
    function dates(s) {
        var h24 = function (ap, h) { return ap === '오후' ? (h < 12 ? h + 12 : h) : ap === '오전' && h === 12 ? 0 : h; };
        return s
            .replace(/(^|[^\d\/\w-])((?:19|20)\d{2})(?:\s*년\s*|\s*([-.\/])\s*)(\d{1,2})(?:\s*월\s*|\s*[-.\/]\s*)(\d{1,2})(?!\d)(?:\s*일(?!정)|\.)?/g, function (a, p, y, sep, m, d) {
                return +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31 ? p + y + '. ' + +m + '. ' + +d + '.' : a;
            })
            .replace(/(^|[^\d])(\d{1,2})월\s*(\d{1,2})일(?!정)/g, function (a, p, m, d) { return +m <= 12 && +d <= 31 ? p + +m + '. ' + +d + '.' : a; })
            .replace(/\.\s+\(([월화수목금토일])(?:요일)?\)/g, '.($1)')
            .replace(/(오전|오후)\s*(\d{1,2})시(?!간)(?:\s*(\d{1,2})분|\s*(반))?(?:\s*([~∼-]|부터)\s*(?:(오전|오후)\s*)?(\d{1,2})시(?!간)(?:\s*(\d{1,2})분|\s*(반))?)?/g, function (a, ap, h, mi, half, sep, ap2, h2, mi2, half2) {
                if (+h > 12) return a;
                var one = h24(ap, +h), r = two(one) + ':' + two(half ? 30 : +(mi || 0));
                if (h2) {
                    var b = ap2 ? h24(ap2, +h2) : +h2 <= 12 && +h2 < one && +h2 + 12 > one ? +h2 + 12 : +h2;
                    r += (sep === '부터' ? '부터 ' : '~') + two(b % 24) + ':' + two(half2 ? 30 : +(mi2 || 0));
                }
                return r;
            })
            .replace(/(^|[^\d])(1[3-9]|2[0-3])시(?!간|설|민|장|(?!부터|까지|에서|경에)[가-힣]{2})(?:\s*(\d{1,2})분)?/g, function (a, p, h, mi) { return p + h + ':' + two(+(mi || 0)); });
    }
    // 적힌 요일이 날짜와 다르면 알려 준다 (고치지는 않음)
    function wrongDays(s) {
        var re = /((?:19|20)\d{2})\. (\d{1,2})\. (\d{1,2})\.\(([월화수목금토일])\)/g, m, out = [];
        while ((m = re.exec(s))) {
            var real = '일월화수목금토'[new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).getUTCDay()];
            if (real !== m[4]) out.push(m[0] + ' → ' + real + '요일이에요');
        }
        return out;
    }

    /* ---------- 모양 맞추기 ---------- */
    function symbol(mark, n) {
        if (mark[0] === '1') return n + mark.slice(1);
        if (mark[0] === '가') return (GA[(n - 1) % 14]) + mark.slice(1);
        return mark;
    }
    function sp(n) { return new Array(n + 1).join(' '); }

    // 결과 줄: { src(원래 줄 번호), pre(들여쓰기+기호), text, type }
    function layout(doc, mode, opt) {
        var M = MODES[mode], n = [0, 0, 0, 0], rows = [], fix = opt && opt.dates ? dates : function (s) { return s; };
        var att = doc.lines.filter(function (l) { return l.type === 'attach'; }).length, ai = 0;
        doc.lines.forEach(function (l, i) {
            if (l.type === 'table') { rows.push({ src: i, type: 'table', rows: l.rows.map(function (r) { return r.map(fix); }), pre: '', text: '' }); return; }
            var r = { src: i, type: l.type, pre: '', text: fix(l.text) };
            if (l.type === 'item') {
                var k = l.level - 1;
                n[k]++; for (var j = k + 1; j < 4; j++) n[j] = 0;
                r.level = l.level; r.pre = sp(M.pad * k) + symbol(M.marks[k], n[k]) + ' ';
            } else if (l.type === 'note') r.pre = sp(M.pad * (l.level || 1)) + '※ ';
            else if (l.type === 'attach') {
                ai++;
                r.first = ai === 1;
                r.pre = (ai === 1 ? '붙임  ' : sp(6)) + (att > 1 ? ai + '. ' : '');
            } else if (l.type === 'title') n = [0, 0, 0, 0];
            rows.push(r);
        });
        if (mode === 'letter' && rows.length && opt && opt.end) {
            var last = rows[rows.length - 1];
            if (last.type === 'table') rows.push({ src: -1, type: 'body', pre: '  ', text: '끝.' }); else last.text = last.text.replace(/\s+$/, '') + '  끝.';
        }
        return rows;
    }

    function toText(rows, head) {
        var out = [];
        if (head) out.push('수신  ' + head.to, '(경유)', '제목  ' + head.title, '');
        rows.forEach(function (r) {
            if (r.first && out.length) out.push('');
            if (r.type === 'table') r.rows.forEach(function (c) { out.push(c.join('\t')); });
            else out.push(r.pre + r.text);
        });
        return out.join('\n');
    }

    /* ---------- 한글 파일(hwpx) ---------- */
    var HP = 'http://www.hancom.co.kr/hwpml/2011/paragraph', HH = 'http://www.hancom.co.kr/hwpml/2011/head', HC = 'http://www.hancom.co.kr/hwpml/2011/core';
    function kids(el, name) { return Array.prototype.filter.call(el.children, function (c) { return c.localName === name; }); }
    function xmlDoc(s) {
        var d = new DOMParser().parseFromString(s, 'application/xml');
        if (d.getElementsByTagName('parsererror').length) throw new Error('양식 파일을 읽지 못했어요. 한글에서 다시 저장한 뒤 올려 주세요.');
        return d;
    }
    function width(s, size) { var w = 0; for (var i = 0; i < s.length; i++) w += s.charCodeAt(i) > 0x2000 || s[i] === '·' ? 1 : 0.5; return Math.round(w * size); }

    // 문서 머리(header.xml)에 글자·문단 모양을 더해 가며 번호를 돌려준다
    function Styles(head) {
        var cache = {}, find = function (list, id) { return kids(list, list.localName === 'charProperties' ? 'charPr' : 'paraPr').filter(function (e) { return e.getAttribute('id') === String(id); })[0]; };
        var lists = { c: head.getElementsByTagNameNS(HH, 'charProperties')[0], p: head.getElementsByTagNameNS(HH, 'paraProperties')[0], b: head.getElementsByTagNameNS(HH, 'borderFills')[0] };
        var add = function (list, el) {
            var id = Array.prototype.reduce.call(list.children, function (m, e) { return Math.max(m, +e.getAttribute('id') || 0); }, -1) + 1;
            el.setAttribute('id', id); list.appendChild(el); list.setAttribute('itemCnt', list.children.length);
            return String(id);
        };
        this.size = function (id) { var e = find(lists.c, id); return e ? +e.getAttribute('height') || 1000 : 1000; };
        this.char = function (base, o) {
            var key = 'c' + base + JSON.stringify(o); if (cache[key]) return cache[key];
            var src = find(lists.c, base); if (!src) return String(base);
            var e = src.cloneNode(true);
            if (o.height) e.setAttribute('height', o.height);
            if (o.bold && !kids(e, 'bold').length) {
                var b = head.createElementNS(HH, 'hh:bold');
                e.insertBefore(b, kids(e, 'underline')[0] || null);
            }
            return (cache[key] = add(lists.c, e));
        };
        this.para = function (base, o) {
            var key = 'p' + base + JSON.stringify(o); if (cache[key]) return cache[key];
            var src = find(lists.p, base); if (!src) return String(base);
            var e = src.cloneNode(true);
            var set = function (name, v) {
                Array.prototype.forEach.call(e.getElementsByTagNameNS(HC, name), function (x) {
                    var up = x.parentNode; while (up && up !== e && up.localName !== 'default') up = up.parentNode;
                    x.setAttribute('value', up && up.localName === 'default' ? v * 2 : v);   // 옛 버전용 값은 단위가 절반이라 두 배로 적는다
                });
            };
            if (o.hang !== undefined) set('intent', -o.hang);
            if (o.center) { var al = kids(e, 'align')[0]; if (al) al.setAttribute('horizontal', 'CENTER'); }
            return (cache[key] = add(lists.p, e));
        };
        this.border = function () {
            if (cache.b) return cache.b;
            var side = ['leftBorder', 'rightBorder', 'topBorder', 'bottomBorder'].map(function (s) { return '<hh:' + s + ' type="SOLID" width="0.12 mm" color="#000000"/>'; }).join('');
            var d = xmlDoc('<hh:borderFill xmlns:hh="' + HH + '" id="0" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0"><hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>' + side + '<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/></hh:borderFill>');
            return (cache.b = add(lists.b, head.importNode(d.documentElement, true)));
        };
    }

    function xe(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    // 본문 줄들을 한글 문단 XML로. base = 본문 글자·문단 모양 번호, full = 표 너비
    function bodyXml(rows, st, base, full) {
        var id = 900000000, size = st.size(base.c);
        var bold = st.char(base.c, { bold: true });
        var para = function (inner, pp) { return '<hp:p id="' + id++ + '" paraPrIDRef="' + pp + '" styleIDRef="' + (base.s || 0) + '" pageBreak="0" columnBreak="0" merged="0">' + inner + '</hp:p>'; };
        var run = function (t, c) { return '<hp:run charPrIDRef="' + c + '">' + (t ? '<hp:t>' + xe(t) + '</hp:t>' : '<hp:t/>') + '</hp:run>'; };
        var flat = st.para(base.p, { hang: 0 }), M = 'left="510" right="510" top="141" bottom="141"', H = Math.round(size * 1.6) + 282;
        return rows.map(function (r) {
            if (r.type === 'table') {
                var cols = Math.max.apply(null, r.rows.map(function (x) { return x.length; })), cw = Math.floor(full / cols), bf = st.border(), mid = st.para(base.p, { hang: 0, center: true });
                var tr = r.rows.map(function (cells, ri) {
                    var tc = ''; for (var ci = 0; ci < cols; ci++) tc += '<hp:tc name="" header="' + (ri ? 0 : 1) + '" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="' + bf + '"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">' + para(run(cells[ci] || '', ri ? base.c : bold), ri ? flat : mid) + '</hp:subList><hp:cellAddr colAddr="' + ci + '" rowAddr="' + ri + '"/><hp:cellSpan colSpan="1" rowSpan="1"/><hp:cellSz width="' + (ci === cols - 1 ? full - cw * (cols - 1) : cw) + '" height="' + H + '"/><hp:cellMargin ' + M + '/></hp:tc>';
                    return '<hp:tr>' + tc + '</hp:tr>';
                }).join('');
                return para('<hp:run charPrIDRef="' + base.c + '"><hp:tbl id="' + id++ + '" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="' + r.rows.length + '" colCnt="' + cols + '" cellSpacing="0" borderFillIDRef="' + bf + '" noAdjust="0"><hp:sz width="' + full + '" widthRelTo="ABSOLUTE" height="' + H * r.rows.length + '" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin ' + M + '/>' + tr + '</hp:tbl></hp:run>', flat);
            }
            var gap = r.first ? para(run('', base.c), flat) : '';
            if (r.type === 'title') return para(run(r.text, st.char(base.c, { bold: true, height: Math.round(size * 1.35 / 100) * 100 })), st.para(base.p, { hang: 0, center: true })) + para(run('', base.c), flat);
            return gap + para(run(r.pre + r.text, base.c), r.pre && r.text !== '끝.' ? st.para(base.p, { hang: width(r.pre, size) }) : flat);
        }).join('');
    }
    function nodes(doc, xml) {
        var d = xmlDoc('<r xmlns:hp="' + HP + '">' + xml + '</r>');
        return Array.prototype.map.call(d.documentElement.childNodes, function (n) { return doc.importNode(n, true); });
    }

    /* 양식: 문단마다 직접 가진 글자만 읽는다 (표 안 문단은 따로 나온다) */
    function ownText(p) {
        return kids(p, 'run').map(function (r) { return kids(r, 't').map(function (t) { return t.textContent; }).join(''); }).join('');
    }
    function hasObject(p) { return kids(p, 'run').some(function (r) { return Array.prototype.some.call(r.children, function (c) { return c.localName !== 't' && c.localName !== 'secPr' && c.localName !== 'ctrl'; }); }); }
    function setText(p, value, label) {
        var ts = []; kids(p, 'run').forEach(function (r) { kids(r, 't').forEach(function (t) { ts.push(t); }); });
        if (!ts.length) {
            var rs = kids(p, 'run'), r = rs[rs.length - 1];
            if (!r) { r = p.ownerDocument.createElementNS(HP, 'hp:run'); r.setAttribute('charPrIDRef', '0'); p.appendChild(r); }
            var t = p.ownerDocument.createElementNS(HP, 'hp:t'); r.appendChild(t); ts.push(t);
        }
        // '수신' 글자와 내용의 글자 모양이 다르면 그대로 살린다
        var keep = label && ts.length > 1 && ts[0].textContent.trim() === label.trim();
        ts.forEach(function (t, i) { if (!(keep && i === 0)) t.textContent = ''; });
        if (keep) ts[1].textContent = '  ' + value; else ts[0].textContent = (label ? label.replace(/\s+$/, '') + '  ' : '') + value;
        kids(p, 'linesegarray').forEach(function (l) { p.removeChild(l); });
    }

    var LABEL = { to: /^\s*수\s*신\s*(?:자|처)?\s*[:：]?(?=\s|$)/, title: /^\s*(?:제\s*목|건\s*명)\s*[:：]?(?=\s|$)/ };

    async function openForm(buf) {
        var zip;
        try { zip = await window.JSZip.loadAsync(buf); } catch (e) { throw new Error('hwpx 파일만 올릴 수 있어요. hwp 파일은 한글에서 열고 [다른 이름으로 저장] → 파일 형식을 hwpx로 골라 주세요.'); }
        var names = Object.keys(zip.files).filter(function (n) { return /^Contents\/section\d+\.xml$/i.test(n); }).sort(function (a, b) { return parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10); });
        if (!names.length || !zip.file('Contents/header.xml')) throw new Error('한글(hwpx) 파일이 아니거나 암호가 걸려 있어요.');
        var form = { zip: zip, secs: [], items: [] };
        for (var i = 0; i < names.length; i++) {
            var d; try { d = xmlDoc(await zip.file(names[i]).async('string')); } catch (e) { throw new Error('양식을 읽지 못했어요. 암호나 배포용 설정이 걸려 있으면 풀고 다시 저장해 주세요.'); }
            form.secs.push({ name: names[i], doc: d });
            Array.prototype.forEach.call(d.getElementsByTagNameNS(HP, 'p'), function (p) {
                var up = p.parentNode; while (up && !/^(tc|header|footer|footNote|endNote|sec)$/.test(up.localName)) up = up.parentNode;
                form.items.push({ p: p, text: ownText(p).trim(), obj: hasObject(p), cell: !!up && up.localName === 'tc', skip: !!up && /^(header|footer|footNote|endNote)$/.test(up.localName) });
            });
        }
        form.head = xmlDoc(await zip.file('Contents/header.xml').async('string'));
        guess(form);
        return form;
    }

    // 본문 자리 짐작: ① {{본문}} 같은 표시 ② 예전 공문의 '1.'부터 '끝.'까지 ③ 제목 아래 빈 줄
    function guess(form) {
        var it = form.items, a = -1, b = -1, title = -1, i;
        for (i = 0; i < it.length; i++) if (!it[i].skip && LABEL.title.test(it[i].text)) { title = i; break; }
        for (i = 0; i < it.length; i++) if (!it[i].skip && /^[\[{(<]*\s*(본문|내용)(을|를)?\s*(넣는\s*곳|입력)?\s*[\]})>]*$/.test(it[i].text) && !(it[i].cell && /^(본문|내용)$/.test(it[i].text))) { a = b = i; break; }
        // 표로 된 양식: '내용' 칸의 옆 칸(없으면 아래 칸)
        var tcOf = function (p) { while (p && p.localName !== 'tc') p = p.parentNode; return p; };
        if (a < 0) for (i = 0; i < it.length; i++) if (!it[i].skip && it[i].cell && /^(본\s*문|(주\s*요\s*)?내\s*용)$/.test(it[i].text)) {
            var tc = tcOf(it[i].p), to = tc.nextElementSibling;
            if (!to || to.localName !== 'tc') { var tr = tc.parentNode.nextElementSibling; to = tr && kids(tr, 'tc')[0]; }
            if (!to) break;
            for (var q = 0; q < it.length; q++) if (tcOf(it[q].p) === to) { if (a < 0) a = q; if (it[q].p.parentNode === it[a].p.parentNode) b = q; }
            break;
        }
        if (a < 0) for (i = title + 1; i < it.length; i++) if (!it[i].skip && /^1\s*\.\s*[^\d\s]/.test(it[i].text)) {
            a = b = i;
            for (var j = i; j < it.length; j++) if (it[j].p.parentNode === it[i].p.parentNode && /끝\s*\.$/.test(it[j].text)) { b = j; break; }
            break;
        }
        if (a < 0) for (i = title + 1; i < it.length; i++) if (!it[i].skip && !it[i].text && !it[i].obj && !(it[i].cell && title >= 0 && it[title].cell)) { a = b = i; break; }
        form.a = a; form.b = b;
    }
    // 고른 두 줄이 같은 칸(또는 같은 본문)에 있을 때만 범위로 묶는다
    function range(form) {
        if (form.a < 0) return [];
        var A = form.items[form.a].p, B = form.items[form.b].p, out = [];
        if (A.parentNode !== B.parentNode) return [A];
        for (var n = A; n; n = n.nextSibling) { if (n.localName === 'p') out.push(n); if (n === B) break; }
        return out;
    }

    function fillHead(form, key, value) {
        if (!value) return false;
        var hit = form.items.filter(function (x) { return !x.skip && LABEL[key].test(x.text); })[0];
        if (!hit) return false;
        var label = LABEL[key].exec(ownText(hit.p))[0], cell = hit.p; while (cell && cell.localName !== 'tc') cell = cell.parentNode;
        if (cell && hit.text.replace(LABEL[key], '').trim() === '') {
            var next = cell.nextElementSibling;
            if (next && next.localName === 'tc') { var p = next.getElementsByTagNameNS(HP, 'p')[0]; if (p) { setText(p, value); return true; } }
        }
        setText(hit.p, value, label);
        return true;
    }

    async function save(zip) {
        var out = new window.JSZip(), names = Object.keys(zip.files);
        out.file('mimetype', 'application/hwp+zip', { compression: 'STORE' }); // 맨 앞·무압축이어야 한글이 연다
        for (var i = 0; i < names.length; i++) if (names[i] !== 'mimetype' && !zip.files[names[i]].dir) out.file(names[i], await zip.file(names[i]).async('uint8array'));
        return out.generateAsync({ type: 'blob', mimeType: 'application/hwp+zip', compression: 'DEFLATE' });
    }
    function xmlOut(d) { return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + new XMLSerializer().serializeToString(d.documentElement); }

    // 파일을 만든다. 양식이 있으면 { buf, a, b }를 새로 열어 쓰므로 여러 번 눌러도 안전하다
    async function build(rows, mode, head, formSrc) {
        if (formSrc) {
            var f = await openForm(formSrc.buf); f.a = formSrc.a; f.b = formSrc.b;
            if (f.a < 0) throw new Error('양식에서 본문이 들어갈 줄을 골라 주세요.');
            var st = new Styles(f.head), del = range(f), first = del[0], fr = kids(first, 'run');
            var done = head ? { to: fillHead(f, 'to', head.to), title: fillHead(f, 'title', head.title) } : {};
            var base = { c: (fr[fr.length - 1] || first).getAttribute('charPrIDRef') || '0', p: first.getAttribute('paraPrIDRef') || '0', s: first.getAttribute('styleIDRef') || '0' };
            var full = 42520, cell = first; while (cell && cell.localName !== 'tc') cell = cell.parentNode;
            if (cell) { var sz = kids(cell, 'cellSz')[0]; full = Math.max(8000, (sz ? +sz.getAttribute('width') : full) - 1100); } else {
                var pg = f.secs[0].doc.getElementsByTagNameNS(HP, 'pagePr')[0], mg = pg && kids(pg, 'margin')[0];
                if (mg) full = (pg.getAttribute('landscape') === 'NARROWLY' ? +pg.getAttribute('height') : +pg.getAttribute('width')) - mg.getAttribute('left') - mg.getAttribute('right');
            }
            var doc = first.ownerDocument, after = del[del.length - 1].nextSibling, parent = first.parentNode;
            // 쪽 설정이 든 첫 문단은 지우지 않고 글자만 비운다
            del.forEach(function (p) {
                if (p.getElementsByTagNameNS(HP, 'secPr').length) {
                    setText(p, ''); kids(p, 'run').forEach(function (r) { Array.prototype.slice.call(r.children).forEach(function (c) { if (/^(tbl|pic)$/.test(c.localName)) r.removeChild(c); }); });
                } else parent.removeChild(p);
            });
            nodes(doc, bodyXml(rows, st, base, full)).forEach(function (n) { parent.insertBefore(n, after); });
            f.secs.forEach(function (s) { f.zip.file(s.name, xmlOut(s.doc)); });
            f.zip.file('Contents/header.xml', xmlOut(f.head));
            return { blob: await save(f.zip), filled: done };
        }
        var res = await fetch('/vendor/hwpx-base.hwpx?v=1');
        if (!res.ok) throw new Error('한글 문서 틀을 불러오지 못했어요.');
        var zip = await window.JSZip.loadAsync(await res.arrayBuffer());
        var hd = xmlDoc(await zip.file('Contents/header.xml').async('string')), S = new Styles(hd), sec = await zip.file('Contents/section0.xml').async('string');
        var b = { c: S.char('0', { height: MODES[mode].size }), p: '0', s: '0' }, all = rows;
        if (head) all = [{ type: 'body', pre: '수신  ', text: head.to }, { type: 'body', pre: '', text: '(경유)' }, { type: 'body', pre: '제목  ', text: head.title }, { type: 'body', pre: '', text: '' }].concat(rows);
        zip.file('Contents/section0.xml', sec.replace('</hs:sec>', bodyXml(all, S, b, 42520) + '</hs:sec>'));
        zip.file('Contents/header.xml', xmlOut(hd));
        return { blob: await save(zip), filled: {} };
    }

    var api = { MODES: MODES, parse: parse, layout: layout, toText: toText, dates: dates, wrongDays: wrongDays, openForm: openForm, range: range, build: build };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.SabokFmt = api;
})();
