/* 사복노트: 앱(index.html)이 아닌 페이지의 방문 기록 (프롬프트·계산기·가이드 등)
   - 방문(visit): 앱과 같은 열쇠(saboknote_visit_day)를 써서 한 기기가 하루에 한 번만 센다
   - 페이지(page): 어느 페이지를 봤는지, 페이지마다 하루 한 번만 센다
   입력한 내용은 보내지 않는다. 실패해도 화면에는 영향이 없다. */
(function () {
    try {
        if (window.top !== window.self) return;               // 앱 안에 끼워진 화면(보물창고)은 앱이 이미 셈
        if (!/(^|\.)saboknote\.com$/.test(location.hostname)) return; // 미리보기·개발 화면은 세지 않음

        var REF = 'seldrnpohdkggennjieo';
        var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNlbGRybnBvaGRrZ2dlbm5qaWVvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIyMzI3MjksImV4cCI6MjA4NzgwODcyOX0.PyzWPa-kwYgh-HmuDELD642TCVn7Ajri54FsR7Ik2Gs';

        // 이미 앱을 써 본 기기면 그 익명 계정으로, 아니면 계정 없이 기록
        var token = KEY;
        try {
            var s = JSON.parse(localStorage.getItem('sb-' + REF + '-auth-token'));
            if (s && s.access_token && s.expires_at * 1000 > Date.now() + 60000) token = s.access_token;
        } catch (e) { /* noop */ }

        var rpc = function (name, body) {
            fetch('https://' + REF + '.supabase.co/rest/v1/rpc/' + name, {
                method: 'POST',
                keepalive: true,                              // 바로 게임으로 넘어가는 페이지에서도 끝까지 전송
                headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + token },
                body: JSON.stringify(body)
            }).catch(function () { /* 기록 실패는 무시 */ });
        };

        // index.js의 visitSource()와 같은 분류
        var source = (function () {
            var utm = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase();
            var from = utm || (document.referrer ? new URL(document.referrer).hostname.toLowerCase() : '');
            if (!from || /saboknote\.com$/.test(from)) return 'direct';
            var known = [['instagram', /instagram|^ig$/], ['threads', /threads/], ['kakao', /kakao/], ['naver', /naver/],
                ['google', /google/], ['daum', /daum/], ['facebook', /facebook|^fb$/], ['youtube', /youtube/], ['band', /band/], ['workbook', /^workbook$/]];
            for (var i = 0; i < known.length; i++) if (known[i][1].test(from)) return known[i][0];
            return 'other';
        })();

        var today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

        if (localStorage.getItem('saboknote_visit_day') !== today) {
            localStorage.setItem('saboknote_visit_day', today);
            rpc('track_use', { ev: 'visit', source: source });
        }

        var path = location.pathname.replace(/index\.html$/, '');
        var seen = null;
        try { seen = JSON.parse(localStorage.getItem('saboknote_pages_seen')); } catch (e) { /* noop */ }
        if (!seen || seen.day !== today || !Array.isArray(seen.paths)) seen = { day: today, paths: [] };
        if (seen.paths.indexOf(path) === -1) {
            seen.paths.push(path);
            localStorage.setItem('saboknote_pages_seen', JSON.stringify(seen));
            rpc('track_page', { p: path, source: source });
        }
    } catch (e) { /* noop */ }
})();
