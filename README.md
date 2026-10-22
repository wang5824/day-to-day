# day to day

계획을 세우고, 과제·할 일을 나눠 실행하며, 하루를 기록하는 개인 플래너입니다.
React 19 · TypeScript · Vite로 구현했으며, 브라우저 저장 모드와 Supabase 계정 모드를 지원합니다.

[GitHub 저장소](https://github.com/wang5824/day-to-day) · 기본 브랜치: `main`

## 주요 기능

| 영역 | 기능 |
| --- | --- |
| 하루의 플랜 | 계획 추가·수정·삭제, 완료 체크, 달성률, 시간 지정 계획의 총시간 |
| 과제·할 일 | 제목·메모·선택 마감일, 하루 계획에 연결, 완료·취소 연동, 여러 날 할 일로 나누기 |
| 할 일 목록 | 날짜별 순서 저장, 드래그·위아래 버튼·키보드 정렬, 완료 항목 숨기기 |
| 남겨둔 계획 | 이전 미완료 계획을 오늘로 이동, 상대 날짜 표시, 마지막 이동 되돌리기 |
| 월간 캘린더 | 날짜·월 이동, 월/일 보기, 카테고리 필터, 모바일 선택 날짜 목록 |
| 타임라인 | 24시간 일정, 시간 클릭으로 추가, 겹치는 일정 나란히 표시, 현재 시간선과 이동 버튼 |
| 반복 루틴 | 매일·요일별·매월·매년 반복, 날짜별 완료 기록 |
| 카테고리 | 이름·색상 관리, 삭제한 분류의 계획은 미분류로 유지 |
| 하루의 일지 | 날짜별 기분과 글, 지난 기록, 저장하지 않은 내용이 있을 때 이동 확인 |
| 집중 타이머 | 시간 설정, 시작·일시정지·초기화, 새로고침 복원, 종료 소리·브라우저 알림 |
| 계정·친구 | Supabase 연결 시 Google·이메일 로그인, 기기 간 동기화, 친구 요청·응원·활동 공유 |
| UI | 크림·민트색 카드, 마감 배지·진행 표시, 모바일 대응, 짧은 전환 효과와 동작 줄이기 지원 |

## 빠르게 실행하기

Node.js **22.12 이상**과 npm이 필요합니다.

```bash
git clone https://github.com/wang5824/day-to-day.git
cd day-to-day
npm ci
npm run dev
```

이미 저장소를 내려받았다면 해당 폴더에서 `npm ci`부터 실행합니다.
기본 주소는 [http://localhost:4173](http://localhost:4173)이며, 포트가 사용 중이면 터미널에 표시된 주소를 확인하세요. 종료는 `Ctrl+C`입니다.

환경변수 없이도 바로 사용할 수 있습니다. 이때 기록은 해당 브라우저에 저장됩니다.

## 저장 방식

| 구분 | 브라우저 저장 모드 | Supabase 계정 모드 |
| --- | --- | --- |
| 설정 | Supabase 환경변수 두 개 모두 비움 | URL과 publishable key 모두 설정 |
| 로그인 | 필요 없음 | Google 또는 이메일 링크 |
| 계획·과제·루틴·일지 | localStorage | 계정별 데이터베이스 문서 |
| 다른 기기와 동기화 | 지원하지 않음 | 같은 계정으로 이용 가능 |
| 친구 기능 | 사용 불가 | 요청·연결·응원·활동 공유 |

브라우저 저장은 **접속 주소와 브라우저별로 분리**됩니다. localhost에서 작성한 기록은 새 Vercel 주소에 자동으로 나타나지 않습니다. 브라우저 데이터를 지우면 해당 로컬 기록도 삭제되며, 로컬 기록을 로그인 계정으로 자동 이전하는 기능은 없습니다.

계정 모드는 창으로 돌아올 때와 화면이 보이는 동안 약 30초마다 최신 기록을 확인합니다. 동시에 수정된 기록은 자동으로 덮어쓰지 않고 최신 기록을 불러오도록 안내합니다. 타이머 상태는 계정 모드에서도 현재 브라우저에 저장합니다.

## 사용 방법

### 과제·할 일을 하루 계획에 담기

1. **과제·할 일 → 과제·할 일 추가**에서 제목을 입력합니다. 마감일과 메모는 선택입니다.
2. 목록의 **계획에 담기**를 누르거나, 계획 추가창에서 **과제·할 일에서 가져오기**를 선택합니다.
3. 작업 날짜와 필요하면 시간을 지정한 뒤 저장합니다. 작업 날짜의 기본값은 현재 보고 있는 날짜이며, 마감일과 별개입니다.
4. 하루 계획에서 완료하면 연결된 항목도 완료됩니다. 완료 취소와 원래 항목에서의 체크도 양방향으로 반영됩니다.

이미 계획된 항목은 작업 날짜를 표시하고 기존 계획의 수정창을 엽니다. 같은 할 일을 중복 생성하지 않고 날짜를 바꿀 수 있습니다.
마감일은 `D-3`, `오늘 마감`, `마감 2일 지남` 등으로 표시하며, 3일 이내 마감과 지난 마감은 색상으로도 구분합니다.

### 여러 날 필요한 일 나누기

**나눠서 하기**를 누르면 작은 할 일을 추가할 수 있습니다. 예를 들어 ‘여행 준비’를 ‘숙소 예약’, ‘가볼 곳 정리’, ‘짐 챙기기’로 나누고 각각 다른 날짜에 계획합니다.

- 아직 날짜를 정하지 않은 할 일까지 **모두 완료해야 전체 항목이 완료**됩니다.
- 하나를 완료 취소하면 전체 항목도 다시 미완료가 됩니다.
- 원래 항목의 전체 체크는 모든 하위 할 일과 연결 계획을 함께 완료하거나 취소합니다.
- 이미 계획한 항목을 나누면 기존 계획의 날짜·순서·완료 상태를 첫 번째 할 일에 이어받습니다.
- 하루 계획을 삭제하면 연결된 항목은 미완료로 남아 다시 계획할 수 있습니다.
- 원래 항목이나 하위 할 일을 삭제하면 연결된 하루 계획은 독립된 기록으로 남습니다.

기존 ‘기억해둘 일’ 기록은 그대로 사용할 수 있습니다. 이전 버전에서 제목만 복사해 만든 계획은 자동 연결하지 않습니다.

### 순서 조정과 완료 항목 접기

오른쪽 할 일 목록과 모바일 캘린더의 선택 날짜 목록에서 **순서 바꾸기**를 누릅니다.
손잡이 드래그, 위·아래 버튼, 손잡이에 포커스를 둔 상태의 방향키로 순서를 바꿀 수 있습니다.

순서는 날짜별로 저장하며 새 계획은 마지막에 추가합니다. 완료 체크나 제목·시간 수정은 순서를 바꾸지 않습니다. 카테고리 필터를 사용하면 보이는 항목끼리만 순서를 조정합니다. 타임라인은 별도로 시간순 배치를 유지합니다.

**완료한 계획 숨기기**는 목록 표시만 바꾸며 달성률과 저장된 순서는 유지합니다. 순서 편집 중에는 완료 항목도 펼치고, 편집을 마치면 원래 숨김 상태로 돌아갑니다. 숨김 설정은 영구 저장하지 않습니다.

### 남겨둔 계획 가져오기

하루의 플랜·캘린더·타임라인 상단에서 **남겨둔 계획 → 살펴보기**를 누릅니다.
기본은 최근 7일의 미완료 일반 계획이며, 더 이전 항목도 펼쳐볼 수 있습니다. 반복 루틴과 완료한 계획은 제외합니다.

선택한 계획은 **현재 보고 있는 날짜와 관계없이 실제 오늘로 이동**합니다. 기본은 시간 미정이며, 기존 시간을 유지할 수도 있습니다. 복사가 아닌 이동이므로 원래 날짜의 계획 수와 달성률도 바뀝니다. 최초 예정일을 보존하고, 옮겨진 날짜와의 차이를 기준으로 ‘어제에서 가져옴’, ‘2일 전에서 가져옴’ 등을 표시합니다.

**되돌리기**는 새로고침·로그아웃·안내 닫기 전까지 마지막 이동 한 묶음에 적용됩니다. 이동한 계획을 이후 수정·완료·삭제했거나 연결 관계가 바뀌었다면 변경을 덮어쓰지 않도록 되돌리기를 거절합니다.

### 날짜와 반복 일정

시간을 지정하지 않은 계획은 **시간 미정**으로 표시합니다. 오늘의 타임라인에는 현재 시간선과 **현재 시간으로** 버튼이 나타나며, 시간선은 30초마다 또는 창으로 돌아올 때 갱신됩니다. 계획·일지의 안내 문구는 선택 날짜에 맞춰 표시합니다.

매월 31일 루틴은 해당 날짜가 없는 달의 마지막 날에 표시합니다. 2월 29일 연간 루틴도 평년에는 2월 마지막 날에 표시합니다. 루틴 편집은 반복 설정 전체에 적용하며, 완료 여부는 날짜별로 기록합니다.

## Vercel 배포

### 준비 상태

저장소에는 [vercel.json](vercel.json)이 포함되어 있고 빌드·테스트 검증을 마쳤습니다. **2026-10-23 기준으로 Vercel 프로젝트 `day-to-day`와 GitHub `main` 브랜치 연결, Supabase 계정 모드의 운영 배포 `READY` 상태를 확인했습니다.** 운영 주소는 [day-to-day-five.vercel.app](https://day-to-day-five.vercel.app)입니다.

- Supabase `day-to-day` 프로젝트에 저장 테이블 4개, 저장·친구 함수, 사용자별 접근 정책, 비공개 사진 버킷을 생성했습니다.
- Vercel Production·Preview에 Supabase URL과 publishable key를 등록하고 운영 사이트를 재배포했습니다.
- Supabase Site URL은 운영 주소이며, 운영 별칭 3개와 `localhost:4173`, `localhost:4174`를 로그인 복귀 주소로 등록했습니다. 별도 프리뷰 주소에서 로그인하려면 해당 주소를 추가해야 합니다.
- 실제 데이터베이스에서 저장·조회, revision 충돌, 사용자 간 데이터 격리를 검증했습니다. 테스트 데이터는 트랜잭션을 되돌려 남기지 않았습니다.
- 실제 운영 사이트의 로그인 화면, 모바일 표시, Supabase 인증 API 연결, 비로그인 데이터 조회 차단을 확인했습니다. 사용자 이메일 수신과 로그인 후 브라우저 저장 흐름은 아직 확인하지 않았습니다.

**남은 로그인 설정:** Google 제공자는 아직 비활성화되어 있어 앱은 Google 로그인 버튼을 준비 중으로 표시합니다. 아래 OAuth 설정 후 로그인 화면에서 ‘로그인 상태 다시 확인’을 누르면 사용할 수 있습니다. 이메일 제공자는 활성화되어 있지만 별도 SMTP가 없어 기본 메일 발송은 Supabase 조직 팀원 주소로 제한됩니다. 일반 사용자의 이메일 로그인을 제공하려면 Custom SMTP를 설정해야 합니다. [Supabase SMTP 안내](https://supabase.com/docs/guides/auth/auth-smtp)

Vercel은 웹 화면을 배포하고, Supabase는 로그인·계정 저장·친구 기능을 담당합니다. 먼저 브라우저 저장 모드로 배포하고 나중에 Supabase를 연결할 수도 있습니다.

### GitHub 저장소 연결

1. [Vercel](https://vercel.com/new)에 로그인하고 **Add New → Project**에서 GitHub를 연결합니다.
2. `wang5824/day-to-day` 저장소를 선택합니다. 목록에 없으면 Vercel의 GitHub 접근 권한에 이 저장소를 추가합니다.
3. 다음 빌드 설정을 확인합니다.

| 설정 | 값 |
| --- | --- |
| Framework Preset | Vite |
| Root Directory | 저장소 루트 `./` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm ci` |
| Node.js | `package.json`의 `>=22.12.0` 조건을 만족하는 지원 버전 |
| Production Branch | `main` |

Vite 프로젝트는 Vercel에서 가져와 배포할 수 있으며, 이 저장소의 빌드 명령과 결과 경로는 `vercel.json`에도 지정되어 있습니다. [Vercel Vite 안내](https://vercel.com/docs/frameworks/frontend/vite)

4. 브라우저 저장 모드라면 Supabase 환경변수는 추가하지 않습니다. 계정 모드를 사용하려면 아래 Supabase 설정을 완료하고 두 환경변수를 Vercel에도 등록합니다.
5. **Deploy**를 누르고 배포 로그와 발급된 주소를 확인합니다.
6. 계정 모드라면 배포 주소를 Supabase 인증 URL에도 등록합니다.

GitHub 연결 후 운영 브랜치가 `main`이면 해당 브랜치에 push할 때 운영 배포가 진행됩니다. 다른 브랜치와 PR은 프리뷰 배포에 사용할 수 있습니다. [Vercel GitHub 연동 안내](https://vercel.com/docs/git/vercel-for-github)

### 환경변수

| 이름 | 값 | 필요한 경우 |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase Project URL | 계정 모드 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable key 또는 legacy anon key | 계정 모드 |

두 값 중 하나만 설정하면 앱에 설정 오류가 표시됩니다. `VITE_` 변수는 브라우저 번들에 포함되므로 `service_role`, `sb_secret_...`, 데이터베이스 비밀번호, Google client secret은 넣지 않습니다.

Production에 적용하고, 프리뷰에서도 계정 기능을 시험하려면 Preview에도 등록합니다. 환경변수 변경 후에는 **새 배포 또는 Redeploy**가 필요합니다. [Vercel 환경변수 안내](https://vercel.com/docs/environment-variables)

## Supabase 연결 — 선택

### 데이터베이스와 저장소

1. [Supabase](https://supabase.com)에 프로젝트를 만듭니다.
2. SQL Editor에서 [supabase/schema.sql](supabase/schema.sql) 전체를 실행합니다.
3. 테이블, 계정 생성 처리, 저장 함수, 친구 기능, 접근 정책, 비공개 사진 버킷이 준비됐는지 확인합니다.

이 SQL은 새 프로젝트 설치를 기준으로 작성했습니다. 기존에 다른 앱이 사용하는 데이터베이스에 적용하기 전에는 내용을 검토하세요. 과제 연결과 순서 정보는 기존 JSON 문서에 저장하므로, 이 저장소의 기존 스키마를 사용 중이라면 해당 기능을 위한 별도 테이블 추가는 필요하지 않습니다.

### 로컬 환경변수

`.env.example`을 복사해 `.env.local`을 만듭니다.

```bash
# macOS / Linux
cp .env.example .env.local
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env.local
```

Supabase 프로젝트의 URL과 publishable key를 입력하고 개발 서버를 재시작합니다.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

`.env.local`은 `.gitignore`로 제외합니다. 로컬 설정은 Vercel로 자동 전달되지 않으므로 배포 환경에도 직접 등록해야 합니다.

### 로그인 주소

Supabase의 **Authentication → URL Configuration**에서 다음 주소를 설정합니다.

| 항목 | 개발 중 | 배포 후 |
| --- | --- | --- |
| Site URL | `http://localhost:4173` | 실제 운영 주소 |
| Redirect URLs | `http://localhost:4173` | 실제 운영 주소 추가, 필요하면 개발 주소도 유지 |

개발 포트가 달라졌거나 별도 프리뷰 주소에서 로그인한다면 해당 주소도 허용 목록에 등록합니다. [Supabase Redirect URLs 안내](https://supabase.com/docs/guides/auth/redirect-urls)

이메일 링크 로그인은 Supabase 조직 팀원 주소로 먼저 확인할 수 있습니다. 기본 SMTP는 팀원이 아닌 주소로 발송하지 않으므로, 일반 사용자에게 제공하려면 **Authentication → Email → SMTP Settings**에서 별도 메일 발송 서비스를 연결합니다. [Supabase SMTP 안내](https://supabase.com/docs/guides/auth/auth-smtp)

Google 로그인도 사용하려면 다음 설정이 필요합니다.

1. Supabase의 Google 인증 제공자 설정에서 Callback URL을 확인합니다.
2. Google Cloud에서 웹 애플리케이션용 OAuth 클라이언트를 만들고, Authorized redirect URIs에 **Supabase Callback URL**을 등록합니다.
3. Client ID와 Client secret을 **Supabase의 Google 제공자 설정에만** 입력하고 활성화합니다.
   현재 프로젝트의 콜백 주소는 `https://txfeiguvmigirwspnadq.supabase.co/auth/v1/callback`이며, 앱 주소는 `https://day-to-day-five.vercel.app`입니다.
4. 테스트 중인 Google 앱이라면 로그인할 계정을 테스트 사용자로 등록하고, 공개 시 Google의 게시 설정을 확인합니다.

Google에는 Supabase 콜백 주소를, Supabase에는 플래너 접속 주소를 등록합니다. [Supabase Google 로그인 안내](https://supabase.com/docs/guides/auth/social-login/auth-google)

## 검증과 문제 확인

```bash
npm test
npm run build
npm run preview
```

- `npm test`: 날짜·루틴, 이월·되돌리기, 정렬, 과제 연결·완료 연동, 데이터베이스 저장·권한·공유 범위를 검증합니다. 데이터베이스 테스트는 PGlite로 실행합니다.
- `npm run build`: TypeScript 검사 후 `dist`에 배포 파일을 생성합니다.
- `npm run preview`: 빌드 결과를 로컬에서 확인합니다. 운영 배포 명령은 아닙니다.

모바일·데스크톱 화면, 과제 등록·나누기·완료 연동, 현재 시간 표시, 동작 줄이기 설정은 별도 브라우저 점검으로 확인했습니다. 브라우저 점검 스크립트는 저장소의 `npm test`에 포함되지 않습니다.

배포 후에는 주소에서 새로고침이 되는지, 계획 저장과 과제 완료 연동이 유지되는지 확인합니다. 계정 모드는 다른 브라우저에서 같은 계정으로 로그인해 동기화를 확인하고, 친구에게 공개되는 정보도 점검합니다.

| 증상 | 확인할 사항 |
| --- | --- |
| 배포 후 기존 기록이 보이지 않음 | localhost와 배포 주소의 브라우저 저장은 분리됨. 로컬 기록의 자동 이전은 지원하지 않음 |
| Supabase 설정 오류 화면 | 환경변수 두 개, URL 형식, 공개용 키 사용 여부 |
| 환경변수 변경이 적용되지 않음 | 해당 배포 환경에 설정했는지 확인하고 Redeploy |
| 로그인 후 잘못된 주소로 이동 | Supabase Site URL·Redirect URLs, Google의 Supabase 콜백 주소 |
| 다른 탭·기기 변경 충돌 안내 | 최신 기록을 불러온 뒤 다시 변경 |
| GitHub push 후 배포되지 않음 | Vercel의 저장소 접근 권한, Git 연결, Production Branch, 배포 로그 |

## 프로젝트 구조

| 경로 | 역할 |
| --- | --- |
| `src/App.tsx` | 화면 구성, 메뉴, 계획 처리 |
| `src/PlannerViews.tsx` | 캘린더·타임라인·루틴 |
| `src/TaskBoard.tsx`, `src/tasks.ts` | 과제·할 일 목록, 계획 연결, 완료 연동 |
| `src/SortablePlans.tsx`, `src/planOrder.ts` | 목록 표시·순서 조정·순서 유지 |
| `src/Carryover.tsx`, `src/carryoverPlans.ts` | 이전 계획 가져오기·출처 표시·되돌리기 |
| `src/Forms.tsx` | 계획·과제·루틴·카테고리 편집창 |
| `src/Journal.tsx` | 기분·글·지난 일지 |
| `src/Login.tsx` | 인증 제공자 상태 확인·로그인·오류 안내 |
| `src/Friends.tsx`, `src/Timer.tsx` | 친구 기능·집중 타이머 |
| `src/domain.ts` | 데이터 구조·검증·날짜 계산 |
| `src/api.ts`, `src/usePlanner.ts` | 인증·저장·동기화 |
| `src/styles.css`, `src/ui-polish.css` | 레이아웃·반응형·공통 스타일·전환 효과 |
| `supabase/schema.sql` | 데이터베이스·함수·접근 정책·사진 저장소 |
| `tests/` | 도메인·데이터베이스 테스트 |
| `vercel.json` | Vercel 빌드·경로 처리·응답 헤더 |

## 동작 범위

- 서버 저장은 계정별 JSON 문서와 revision을 사용하며, 문서당 4MB 제한이 있습니다. 사진은 별도 저장소를 사용합니다.
- 사진 등록·열람 영역은 제공하지 않습니다. 기존 저장 문서의 `photos` 필드와 사진 저장소는 이전 기록 호환을 위해 유지합니다.
- 친구에게는 달성 현황을 공유하며, 설정을 켰을 때만 하루 할 일의 제목·시간·완료 상태를 공개합니다. 과제 원문의 메모, 일지와 사진은 공유하지 않습니다.
- 타이머 소리·알림은 앱이 실행 중일 때 동작하며, 브라우저 알림에는 권한이 필요합니다. 앱을 닫은 상태의 예약 푸시는 지원하지 않습니다.
- 원본 Morrow Study Planner의 화면과 동작을 참고해 독립적으로 구현한 프로젝트입니다. 원본 소스 코드·기존 계정·개인 기록은 포함하지 않습니다.
