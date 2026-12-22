# Karrot Market

중고거래, 동네 게시판, 1:1 채팅을 화면부터 DB까지 혼자 만든 당근마켓 클론입니다.
[노마드코더](https://nomadcoders.co) 강의로 시작했고, 강의에 없던 개선 과제 84건을 직접 정해 처리했습니다(개인 TODO 기준).

- **기간·인원**: 2025.09 ~ 2025.12, 1인. 2026.12에 측정하고 보완했습니다.
- **스택**: TypeScript, Next.js 15(App Router, Server Actions), React 19, Prisma 6, SQLite, Supabase Realtime, Tailwind CSS. 강의에서 정한 스택입니다.
- **배포**: 하지 않았습니다. [실행 방법](#실행-방법)대로 로컬에서 볼 수 있습니다.

| 상품 목록 | 동네 게시판 | 채팅 목록 |
| :---: | :---: | :---: |
| <img src="docs/images/products.png" width="240" alt="상품 사진, 이름, 가격이 보이는 상품 목록"> | <img src="docs/images/posts.png" width="240" alt="조회수, 좋아요 수, 댓글 수가 보이는 게시글 목록"> | <img src="docs/images/chats.png" width="240" alt="마지막 메시지와 안 읽은 메시지 수가 보이는 채팅 목록"> |

<sub>로컬에서 예시 데이터를 넣고 찍은 화면입니다.</sub>

## 기능

- **상품·게시글**: 등록, 수정, 삭제. 게시글에는 댓글, 좋아요, 조회수가 있습니다.
- **채팅**: 상품 페이지에서 판매자와 1:1 채팅을 시작합니다. 안 읽은 메시지 수와 구분선을 보여 줍니다.
- **로그인**: 이메일·비밀번호, GitHub, SMS 인증. 세션은 암호화한 쿠키(iron-session)에 담습니다.
- **라이브**: 방송별 실시간 채팅만 동작합니다. 영상 송출은 연결하지 않았습니다.

API 서버를 따로 두지 않고 Server Actions가 그 역할을 합니다. 회원가입, 상품, 게시글 입력값은 서버에서 Zod로 검사하고, DB에는 Prisma로 접근합니다.

## 프로젝트 기간에 고친 문제

### 새로고침하면 풀리던 댓글 도배 제한

- **문제**: "5분에 3개" 제한을 브라우저에서만 세어, 새로고침하면 다시 쓸 수 있었습니다.
- **해결**: 서버가 DB에서 최근 5분 동안의 댓글 수를 세어 막도록 바꿨습니다. 브라우저의 제한은 빠른 안내용으로 남겼습니다. ([`48c158c`](https://github.com/tkdgh7063/karrot-market/commit/48c158c))
- **결과**: 1분 동안 20번 요청했을 때 저장되는 댓글이 20개에서 3개로 줄었습니다.

### 연타한 만큼 나가던 좋아요 요청

- **문제**: 좋아요를 빠르게 여러 번 누르면 누른 만큼 요청이 나갔습니다.
- **해결**: 필요한 것은 마지막 상태뿐이라 쓰로틀 대신 디바운스를 썼습니다. 화면은 바로 바꾸고, 0.5초 동안 더 누르지 않으면 요청을 한 번 보냅니다. ([`0b2f249`](https://github.com/tkdgh7063/karrot-market/commit/0b2f249))
- **결과**: 0.1초 간격으로 9번 눌렀을 때 요청이 9번에서 1번으로 줄었습니다.

### 다른 글의 댓글과 본문이 보이던 캐시

- **문제**: 캐시 함수를 옮기는 리팩터링 뒤, 글 A의 댓글과 본문이 글 B에 보였습니다.
- **원인**: `unstable_cache`는 호출할 때 넘긴 인자를 캐시 키에 넣습니다. 인자 없는 함수로 감싸면서 글 번호가 키에서 빠졌습니다.
- **해결**: 키에 글 번호를 직접 넣고, 댓글이 바뀌면 그 글의 댓글 캐시만 지우게 했습니다. ([`4d834a1`](https://github.com/tkdgh7063/karrot-market/commit/4d834a1), [`9faeb0c`](https://github.com/tkdgh7063/karrot-market/commit/9faeb0c))

### 댓글이 겹쳐 보이며 깜빡이던 화면

- **문제**: 보낸 댓글을 먼저 보여 줬더니, 서버 응답이 오는 순간 같은 댓글이 둘로 겹쳤다가 하나로 돌아왔습니다.
- **해결**: 서버가 돌려준 댓글을 화면에 한 번 더 넣던 코드를 지우고, 저장 뒤 새로 받는 목록에 맡겼습니다. ([`33c8024`](https://github.com/tkdgh7063/karrot-market/commit/33c8024))
- **결과**: 응답을 2초 늦춰 5번씩 비교하니, 겹쳐 보인 횟수가 5번에서 0번이 됐습니다.

<sub>수치는 모두 2026.12에 Claude Code로 예전 코드를 로컬에서 다시 실행해 쟀습니다. 댓글 제한은 SQLite에 3초 간격으로 요청했고, 좋아요는 jsdom, 깜빡임은 개발 서버와 Chromium에서 확인했습니다.</sub>

## 종료 후 보완 (2026.12)

Claude Code로 코드를 검토하고 측정해, 드러난 문제를 고쳤습니다. 구현과 측정은 Claude Code가 했고, 저는 테스트와 측정 결과를 검토해 머지하고 범위를 정했습니다. 프로젝트 기간의 코드는 대부분 직접 썼고, 막힌 부분만 ChatGPT에 물어 실행해 보며 확인했습니다.

| PR | 문제 | 결과 |
| --- | --- | --- |
| [#1](https://github.com/tkdgh7063/karrot-market/pull/1) | 트랜잭션 리팩터링 뒤 SMS 본문에 인증 코드 대신 `null`이 들어감 | 저장이 끝난 뒤 올바른 코드를 발송 |
| [#2](https://github.com/tkdgh7063/karrot-market/pull/2) | 채팅 목록을 열 때 모든 방의 메시지를 전부 읽음 | 조회 79.5 → 20.0ms |
| [#3](https://github.com/tkdgh7063/karrot-market/pull/3) | 댓글을 동시에 10번 보내면 제한을 넘겨 평균 9.1개 저장. 다른 사용자 이름을 보내면 제한이 풀림 | 동시 10번에도 3개. 작성자는 세션으로만 확인 |
| [#4](https://github.com/tkdgh7063/karrot-market/pull/4) | 좋아요 상태와 조회수 캐시 키에도 글 번호가 없음 | 좋아요 상태는 글·사용자별, 조회수는 글별로 분리 |
| [#5](https://github.com/tkdgh7063/karrot-market/pull/5) | `next build`가 실패하고 CI가 없음 | 빌드 복구, GitHub Actions로 lint·타입·테스트·빌드 검사 |
| [#6](https://github.com/tkdgh7063/karrot-market/pull/6) | 수치를 다시 확인할 방법이 없음 | [측정 스크립트](test/measure) 추가 |
| [#7](https://github.com/tkdgh7063/karrot-market/pull/7) | 배포용 빌드에서 댓글 제한 안내 대신 일반 오류 문구가 보임 | 제한 안내를 그대로 표시 |
| [#8](https://github.com/tkdgh7063/karrot-market/pull/8) | 응답이 오기 전에 취소한 좋아요가 서버에 남음(#4에서 생긴 버그) | 응답이 온 뒤 마지막 상태와 비교해 다시 전송 |
| [#9](https://github.com/tkdgh7063/karrot-market/pull/9) | 빈 DB로 빌드하면 상품과 게시글 상세 페이지가 500 | 요청할 때 만드는 페이지로 변경 |
| [#10](https://github.com/tkdgh7063/karrot-market/pull/10) | 등록 전에 열어 본 상품 주소가 등록 후에도 404 | 등록할 때 상세 페이지 캐시도 비움 |
| [#12](https://github.com/tkdgh7063/karrot-market/pull/12) | 새로 받은 저장소에서 상품 등록이 500 | 사진 폴더가 없으면 만듦 |

<sub>로컬 SQLite 기준입니다. #1은 문자 발송을 가짜로 바꿔 재현했습니다. #2는 방 50개에 메시지 200개씩 넣고 20번 잰 중앙값이고, #3의 동시 요청은 20회 평균입니다.</sub>

#3에서는 댓글 수 확인과 저장을 트랜잭션으로 묶는 방법을 먼저 시도했습니다. SQLite에서 동시 10건 중 8건이 시간 초과로 실패해, 같은 사용자의 요청만 차례로 처리하는 방식([`lib/keyed-lock.ts`](lib/keyed-lock.ts))으로 바꿨습니다.

## 남은 한계

- SQLite와 로컬 파일 업로드를 써서 서버 한 대를 전제로 합니다. 댓글 요청을 차례로 처리하는 잠금도 한 프로세스 안에서만 통합니다.
- 회원가입 인증 코드는 메일로 보내지 않고 서버 콘솔에 출력합니다.
- 좋아요를 누르고 0.5초 안에 탭을 닫으면 그 클릭은 저장되지 않습니다.

## 실행 방법

Node.js 22에서 확인했습니다.

```bash
git clone https://github.com/tkdgh7063/karrot-market.git
cd karrot-market
npm ci
```

프로젝트 최상위 폴더에 `.env`를 만듭니다. 아래 두 값만 있으면 실행됩니다.
`COOKIE_PASSWORD`는 32자 이상이어야 하고, `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`로 만들 수 있습니다.

```dotenv
DATABASE_URL="file:./dev.db"
COOKIE_PASSWORD="위 명령으로 만든 값"
```

```bash
npx prisma migrate deploy   # SQLite 파일과 테이블 생성
npx prisma generate         # Prisma 클라이언트 생성
npm run dev                 # http://localhost:3000
```

이메일로 가입하면 인증 코드가 `npm run dev`를 실행한 터미널에 나옵니다.

<details>
<summary>채팅과 외부 로그인까지 쓰려면</summary>

| 기능 | 환경 변수 |
| --- | --- |
| 1:1 채팅방, 라이브 채팅 (Supabase) | `NEXT_PUBLIC_SUPABASE_PUBLIC_URL`, `NEXT_PUBLIC_SUPABASE_PUBLIC_KEY` |
| GitHub 로그인 (콜백 주소 `/github/callback`) | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` |
| SMS 로그인 (Twilio) | `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_TO_PHONE_NUMBER` |

문자는 입력한 번호가 아니라 `TWILIO_TO_PHONE_NUMBER`로만 갑니다.

</details>

### 테스트와 측정

```bash
npm test          # Vitest, 테스트용 SQLite 파일을 새로 만들어 실행
npm run measure   # 댓글 제한, 좋아요, SMS, 채팅 목록 측정
```

둘 다 외부 서비스나 API 키가 필요 없습니다.
