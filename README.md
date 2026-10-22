# day to day — Vercel 배포용 플래너

원본 Morrow Study Planner에서 확인한 화면과 동작을 React + TypeScript로 재구현한 독립 프로젝트입니다. 원본 소스 코드나 기존 계정 데이터를 복사한 것은 아니며 빈 기록으로 시작합니다.

## 1. 내 컴퓨터에서 실행

Node.js 22.12 이상을 설치하고 ZIP을 풉니다. `package.json`이 있는 `day-to-day` 폴더를 VS Code에서 연 뒤 터미널에서 실행하세요.

```bash
npm ci
npm run dev
```

http://localhost:4173 을 엽니다. 종료는 Ctrl+C입니다.

환경변수 없이 실행하면 **로컬 모드**입니다. 계획·루틴·메모·일지는 해당 브라우저에, 사진은 IndexedDB에 저장됩니다. 브라우저 데이터를 지우면 기록도 삭제됩니다. 친구 기능과 기기 간 동기화는 아래 Supabase 설정 후 사용할 수 있습니다. 로컬 기록이 로그인 계정으로 자동 이전되지는 않습니다.

## 2. 포함 기능

| 영역 | 기능 |
| --- | --- |
| 오늘의 플랜 | 계획 추가·수정·삭제, 완료 체크, 달성률, 시간 합계 |
| 월간 캘린더 | 월 이동, 오늘 이동, 날짜 선택, 월/일 보기, 분류 필터 |
| 타임라인 | 24시간 일정, 시간 클릭으로 추가, 겹친 시간 나란히 표시 |
| 루틴 | 매일·주간 요일·매월·매년 반복, 날짜별 완료, 평일/주말 선택 |
| 카테고리 | 이름·색상 관리, 삭제한 분류의 계획은 미분류로 보존 |
| 기억해둘 일 | 메모·마감일·완료 상태, 계획으로 옮기기, 7일 전 마감 표시 |
| 오늘의 일지 | 날짜별 기분·본문, 지난 기록, 미저장 내용 보호 |
| 사진 | 날짜별 최대 3장, 압축, 개인 사진 저장·열람·삭제 |
| 집중 타이머 | 시간 설정, 시작·일시정지·초기화, 새로고침 복원, 종료 소리/알림 |
| 계정 | Google·이메일 링크 로그인, 이름 변경, 로그아웃 |
| 친구 | 친구 코드, 요청·수락·거절·취소·연결 해제, 응원 |
| 친구 활동 | 날짜별 달성 현황, 할 일 상세 공유 선택, 일지는 비공개 |
| 저장 | 서버 저장, 변경 충돌 감지, 창 복귀 및 약 30초 간격 동기화 |
| 화면 | 데스크톱·모바일 반응형, 작은 화면의 캘린더 가로 스크롤 |

매월 31일 루틴은 해당 날짜가 없는 달에 마지막 날로 표시합니다. 2월 29일 연간 루틴도 평년에는 2월 마지막 날로 표시합니다. 반복 루틴 편집은 루틴 전체에 적용됩니다.

## 3. Supabase 연결

### 데이터베이스 설치

1. https://supabase.com 에서 본인 계정으로 새 프로젝트를 만듭니다.
2. 프로젝트의 **SQL Editor → New query**를 엽니다.
3. `supabase/schema.sql` 전체를 붙여 넣고 Run을 실행합니다.
4. 성공 여부를 확인합니다. 테이블, 계정 생성 처리, 저장 함수, 친구 기능, 접근 정책, 비공개 사진 버킷을 함께 만듭니다.

새 프로젝트 설치용 SQL입니다. 다른 앱에서 사용하는 기존 데이터베이스에 적용하기 전에는 내용을 검토하세요.

### 환경변수

프로젝트 설정/Connect 화면에서 **Project URL**과 **publishable key**를 복사합니다. 기존 프로젝트의 legacy `anon` key도 사용할 수 있습니다.

`.env.example`을 복사하여 `.env.local`을 만듭니다.

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

macOS / Linux:

```bash
cp .env.example .env.local
```

`.env.local`을 채웁니다.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

`service_role`, `sb_secret_...`, 데이터베이스 비밀번호, Google client secret은 여기에 넣지 마세요. `VITE_` 변수는 브라우저 번들에 포함됩니다. 제공된 SQL의 RLS와 함수 권한으로 각 계정의 데이터를 보호합니다. 변경 후 개발 서버를 재시작하세요.

### 인증 주소

Supabase **Authentication → URL Configuration**에서:

- 개발 중 Site URL: `http://localhost:4173`
- Redirect URLs: `http://localhost:4173`
- 배포 후 Site URL: 실제 운영 주소(`https://...vercel.app` 등)
- Redirect URLs에 실제 운영 주소를 추가합니다. 개발 주소도 함께 유지할 수 있습니다.

별도 프리뷰 주소로 로그인하려면 그 주소도 허용 목록에 등록해야 합니다.

### Google 로그인

원본의 ChatGPT 로그인 세션은 새 사이트로 이전되지 않습니다. 새 사이트는 자체 Google 로그인을 사용합니다.

1. Supabase **Authentication → Sign In / Providers → Google**을 엽니다.
2. 화면에 표시된 **Callback URL**을 복사합니다. 보통 `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` 형식입니다.
3. Google Cloud Console에서 프로젝트와 Google Auth Platform의 앱 정보·동의 화면을 설정합니다.
4. OAuth 클라이언트를 **Web application** 유형으로 생성합니다.
5. **Authorized redirect URIs**에 2번의 Supabase Callback URL을 그대로 등록합니다.
6. 발급받은 Client ID와 Client secret을 **Supabase Google Provider 설정에만** 넣고 활성화합니다.
7. Google 앱이 테스트 상태라면 로그인할 계정을 테스트 사용자에 추가합니다. 공개할 때는 Google의 게시·검증 안내를 따릅니다.
8. 앱에서 Google 로그인을 눌러 확인합니다.

Google에는 **Supabase 콜백 주소**, Supabase에는 **내 앱 주소**를 등록합니다. 서로 바꾸면 로그인 오류가 납니다.

Google 설정 전에는 이메일 로그인 링크로 시험할 수도 있습니다. 공개 운영 전에는 Supabase 이메일 발송 제한과 SMTP 설정을 확인하세요.

## 4. Vercel에 배포

### GitHub에 코드 올리기

본인 GitHub에 저장소를 만들고 프로젝트 파일을 올립니다. `package.json`, `package-lock.json`, `src`, `supabase`, `vercel.json` 등이 포함되어야 합니다. `.env.local`, `node_modules`, `dist`는 올리지 않습니다. 제공된 `.gitignore`가 제외합니다.

터미널을 사용한다면 마지막 주소를 본인 저장소 주소로 바꿉니다.

```bash
git init
git add .
git commit -m "Build day-to-day planner"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/YOUR_REPOSITORY.git
git push -u origin main
```

### 배포 설정

1. https://vercel.com 에서 로그인합니다.
2. **Add New → Project**에서 GitHub 저장소를 가져옵니다.
3. Root Directory는 `package.json`이 있는 폴더로 지정합니다. 저장소 바로 아래 파일을 올렸다면 기본값입니다.
4. Framework Preset: **Vite**
5. Build Command: `npm run build`
6. Output Directory: `dist`
7. Node.js Version: **22.x 이상** 중 지원되는 버전
8. Environment Variables에 다음 두 값을 추가합니다.
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
9. **Deploy**를 누릅니다.
10. 배포 완료 주소를 Supabase Site URL과 Redirect URLs에 등록합니다.
11. 배포 주소에서 로그인, 계획 저장, 새로고침을 확인합니다.

환경변수 없이 배포하면 로컬 모드입니다. Vercel 환경변수를 나중에 바꿨다면 **Redeploy**해야 반영됩니다. 이후 연결된 GitHub에 변경 사항을 push하면 다시 배포됩니다.

## 5. 배포 후 확인

- 계정 A로 계획을 저장하고 다른 브라우저의 같은 계정에서 확인
- 날짜·시간 수정, 완료 체크, 반복 루틴의 날짜별 완료 상태 확인
- 일지 저장 후 새로고침, 사진 추가 후 재접속
- 계정 B로 가입해 A에게 친구 요청 → A에서 수락
- 공유를 끄면 달성 수치만, 켜면 할 일 제목·시간·완료 상태도 보이는지 확인
- 친구에게 일지와 사진이 노출되지 않는지 확인
- 연결 해제 후 활동 접근이 사라지는지 확인
- 로그아웃 후 다른 계정의 기록이 남아 있지 않은지 확인

## 6. 개발 및 검증

```bash
npm test
npm run build
npm run preview
```

| 파일 | 역할 |
| --- | --- |
| `src/App.tsx` | 전체 화면, 메뉴, 로그인, 계획 처리 |
| `src/PlannerViews.tsx` | 캘린더, 타임라인, 루틴, 메모 |
| `src/Forms.tsx` | 계획·루틴·분류 편집 |
| `src/Journal.tsx`, `src/photos.ts` | 일지와 사진 |
| `src/Friends.tsx` | 친구 요청, 현황, 공유, 응원 |
| `src/Timer.tsx` | 타이머 |
| `src/domain.ts` | 데이터 구조, 날짜와 반복 계산 |
| `src/api.ts`, `src/usePlanner.ts` | 로그인, 저장, 동기화 |
| `src/styles.css` | 색상, 레이아웃, 모바일 스타일 |
| `supabase/schema.sql` | 데이터베이스 설치 및 접근 정책 |
| `vercel.json` | Vercel 빌드와 경로 설정 |

## 7. 동작 범위와 제한

- 계정 비밀번호, 개인 기록, 원본 사이트 데이터는 포함하지 않았습니다.
- Vercel/Supabase 프로젝트를 생성하거나 실제 배포하지 않았습니다. 본인 계정으로 설정을 완료해야 온라인 서비스가 됩니다.
- 서버 저장은 계정별 JSON 문서와 revision을 사용합니다. 문서 제한은 4MB이며 사진은 별도 저장됩니다. 대규모 확장 시 기록별 테이블과 페이지네이션을 권장합니다.
- 여러 기기에서 동시에 수정하면 자동 덮어쓰기 대신 최신 기록을 불러오도록 안내합니다.
- 사진은 원본 20MB 이하 JPEG/PNG/WebP를 압축합니다. 최종 JPEG 3MB 이하, 날짜별 최대 3장입니다.
- 타이머 알림은 앱이 실행 중이고 브라우저 알림 권한이 있을 때 동작합니다. 브라우저를 완전히 닫은 상태의 예약 푸시는 포함하지 않습니다.
- 모바일 캘린더는 내부 가로 스크롤을 지원합니다.
- 원본 내부 서버 코드를 확인할 수 없어 관찰한 화면 기능을 기준으로 재구현했습니다.

## 공식 참고 문서

- [Vercel Vite 배포](https://vercel.com/docs/frameworks/frontend/vite)
- [Supabase Google 로그인](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Supabase 인증 Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Storage 접근 제어](https://supabase.com/docs/guides/storage/security/access-control)
