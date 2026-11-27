-- 사복노트: 커뮤니티 나머지 카테고리(자유게시판·정보 공유방·하루일기) 주인장 글 2탄
-- Supabase 대시보드 → SQL Editor에 통째로 붙여넣고 Run. 한 번만 실행하세요.
-- 작성자 '사복노트 주인장', user_id 'saboknote_owner' (1탄과 같음 → 1탄 되돌리기 SQL로 같이 지워짐)

-- =========================================================
-- 정보 공유방 1 · 연말 서류 체크리스트
-- =========================================================
with p as (
  insert into public.community_posts (title, category, content, author, user_id, created_at)
  values (
    '[주인장 정리] 12월에 사복쌤이 챙겨야 할 서류 체크리스트',
    '정보 공유방',
$$연말은 서류의 계절… 빠뜨리기 쉬운 것만 모았어요 📂

☐ 사업 결과보고서 (계획 대비 실적, 달성률 계산식까지)
☐ 사업비 정산 (남은 돈 반납 여부, 증빙 빠진 거 없는지)
☐ 사례 종결 기록 (종결 사유, 사후 관리 계획)
☐ 법정 의무교육 수료증 (올해 거 다 모였는지)
☐ 후원자·봉사자 감사 인사
☐ 내년 사업계획서 초안
☐ 남은 연차 확인

기관마다 더 있는 거 댓글로 추가해 주세요!
같이 채우면 우리 모두의 체크리스트가 됩니다 🙌$$,
    '사복노트 주인장', 'saboknote_owner', now() - interval '50 minutes'
  )
  returning id
)
insert into public.community_replies (post_id, content, author, user_id, created_at)
select id,
$$셀프 댓글 💬
사복노트에 이거 하나하나 도와주는 게 있어요.
결과보고서·사례 종결·감사 편지·작년 계획서 새로 쓰기 → 🪄 비밀 프롬프트
의무교육 → 💸 행정/회계 마스터 → 📋 의무교육
필요한 거 골라 쓰세요!$$,
'주인장 (셀프 댓글)', 'saboknote_owner', now() - interval '45 minutes'
from p;

-- =========================================================
-- 정보 공유방 2 · 강사료 세금
-- =========================================================
with p as (
  insert into public.community_posts (title, category, content, author, user_id, created_at)
  values (
    '[주인장 정리] 외부 강사료 줄 때 3.3%? 8.8%? 헷갈리면 이것만',
    '정보 공유방',
$$연말 특강, 송년 프로그램 하면서 외부 강사님 많이 모시죠.
강사료 줄 때 세금 떼는 거, 매번 헷갈려서 정리해 둡니다.

💼 강의가 본업인 강사님 (계속·반복적으로 강의)
→ 사업소득 3.3%

🎤 어쩌다 한 번 오시는 분 (본업이 따로 있는 분)
→ 기타소득 8.8%

🙆 기타소득인데 강사료가 125,000원 이하
→ 떼는 세금 없음 (과세최저한)

어느 쪽인지 애매하면 강사님께 "사업자로 받으세요, 기타소득으로 받으세요?" 여쭤보는 게 제일 빨라요.

계산이 귀찮으면 사복노트 '강사료 세금 계산기'에 금액만 넣으세요 👉 saboknote.com/tools/lecture-fee.html
최종 판단은 기관 회계 담당이나 세무 안내를 따라 주세요!$$,
    '사복노트 주인장', 'saboknote_owner', now() - interval '35 minutes'
  )
  returning id
)
insert into public.community_replies (post_id, content, author, user_id, created_at)
select id,
$$셀프 댓글 💬
8.8%가 어디서 나오냐면요, 강사료의 60%를 필요경비로 빼 주고 남은 40%에 22%(소득세 20% + 지방소득세 2%)를 매겨서 그래요.
40% × 22% = 8.8% ✨ 이거 알면 회계 담당 쌤 앞에서 아는 척 가능$$,
'주인장 (셀프 댓글)', 'saboknote_owner', now() - interval '30 minutes'
from p;

-- =========================================================
-- 정보 공유방 3 · AI에 기록 넣기 전 개인정보
-- =========================================================
with p as (
  insert into public.community_posts (title, category, content, author, user_id, created_at)
  values (
    '[주인장 정리] ChatGPT에 상담 기록 넣기 전에 꼭 지울 것',
    '정보 공유방',
$$연말 보고서 쓰면서 AI 많이들 쓰시죠. 저도요 🙋
근데 기록을 그대로 붙여 넣으면 안 돼요.

🚫 꼭 지울 것
이름, 주민등록번호, 주소, 전화번호, 계좌번호

🌫️ 흐리게 바꿀 것
- 이름 → 가명 (김OO, A씨)
- 정확한 나이 → 연령대 (70대)
- 상세 주소 → 동 단위나 지역만
- 아주 특이한 사연 → 누군지 알아볼 수 있으면 뭉뚱그리기

⚙️ 하나 더
AI 서비스 설정에서 '내 대화로 학습하기'를 꺼 두면 더 안심이에요.

기관마다 AI 사용 지침이 있으면 그게 1순위예요!
자세한 예시는 여기 정리해 뒀어요 👉 saboknote.com/guide/ai-privacy.html$$,
    '사복노트 주인장', 'saboknote_owner', now() - interval '25 minutes'
  )
  returning id
)
select 1 from p;

-- =========================================================
-- 자유게시판 · 올해의 사복 유행어
-- =========================================================
with p as (
  insert into public.community_posts (title, category, content, author, user_id, created_at)
  values (
    '올해 가장 많이 한 말 하나씩 놓고 가기',
    '자유게시판',
$$한 해 마무리하면서 올해 내 입에서 제일 많이 나온 말 하나씩 적어 봐요 ㅋㅋ

주인장 후보
1. "확인해 보고 다시 연락드릴게요"
2. "그거 작년 파일 어디 있어요?"
3. "오늘은 진짜 칼퇴한다"
4. "결재 올렸습니다~"

저는 3번이요. 매일 말하고 매일 실패함 🫠
쌤들은요?$$,
    '사복노트 주인장', 'saboknote_owner', now() - interval '20 minutes'
  )
  returning id
)
select 1 from p;

-- =========================================================
-- 자유게시판 · 놀이터 소개
-- =========================================================
with p as (
  insert into public.community_posts (title, category, content, author, user_id, created_at)
  values (
    '서류하다 머리 터질 때 5분만 놀다 가요',
    '자유게시판',
$$결과보고서 쓰다가 영혼이 빠져나갈 것 같을 때를 위해
사복노트 놀이터에 이런 것들 있어요 🎢

⚖️ 사복 밸런스 게임: 착한데 일 못하는 기관장 vs 인성 별론데 일 잘하는 기관장
🧩 내 안의 사복캐 찾기: 12문항으로 알아보는 내 사복 유형
🏃 야근 탈출 게임: 랭킹 TOP 6 도전

밸런스 게임은 동료한테 보내면 나랑 몇 % 맞는지까지 나와요.
결과 나오면 여기 댓글로 자랑해 주세요 ㅋㅋ$$,
    '사복노트 주인장', 'saboknote_owner', now() - interval '15 minutes'
  )
  returning id
)
select 1 from p;

-- =========================================================
-- 하루일기 1 · 금요일
-- =========================================================
with p as (
  insert into public.community_posts (title, category, content, author, user_id, created_at)
  values (
    '[주인장 일기] 금요일 오후 4시 59분의 마음',
    '하루일기',
$$4시 50분: 오늘 할 일 다 끝냈다. 완벽해.
4시 55분: 가방 슬쩍 챙김.
4시 58분: 전화 옴.
4시 59분: …

다들 이런 날 있죠?
이 게시판은 그냥 오늘 하루 어땠는지 한 줄 남기는 곳이에요.
좋았던 일도, 억울했던 일도, 아무 일 없던 날도 다 환영 🌙$$,
    '사복노트 주인장', 'saboknote_owner', now() - interval '10 minutes'
  )
  returning id
)
select 1 from p;

-- =========================================================
-- 하루일기 2 · 올해 나 칭찬하기
-- =========================================================
with p as (
  insert into public.community_posts (title, category, content, author, user_id, created_at)
  values (
    '[주인장 일기] 연말이니까 올해 나 칭찬 하나씩',
    '하루일기',
$$서류 마감, 평가, 민원, 야근…
올해도 어떻게든 버텨 낸 나한테 칭찬 한 줄 해 주고 싶어서요.

주인장 칭찬:
"바쁜 와중에 사이트 하나 만들어서 여기까지 끌고 왔다. 잘했다 나." 👏

쌤들도 댓글로 올해의 나 칭찬 하나씩 남겨 주세요.
아무리 작은 거라도 괜찮아요.
"점심 거르지 않았다"도 칭찬받아 마땅합니다 🍚$$,
    '사복노트 주인장', 'saboknote_owner', now() - interval '5 minutes'
  )
  returning id
)
select 1 from p;
