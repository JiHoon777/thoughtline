---
id: '001'
title: core 테스트와 주요 화면 흐름 E2E 테스트 넣기
status: Done
labels: [test]
priority: high
dependencies: []
created_date: 2026-12-10
updated_date: 2026-12-11
---

## Description

에이전트와 Obsidian 이 쓴 `.canvas` 파일은 `parseCanvas`, 좌표 없는 노드 배치, `merge`를 거쳐 앱에 들어온다. 지금 이 입구를 지키는 것은 타입 검사뿐이고 테스트 파일은 0개다. README 는 좌표 없이 적은 노드를 앱이 놓아 주고, 모르는 노드와 필드를 그대로 남긴다고 약속한다(`README.md:56`).

002 는 화면 코드를 core 로 꺼내고 Svelte 5 로 옮긴다. 지금 동작은 `commitEdit`을 부르는 9곳의 순서와 `snap`을 부르는 14곳의 위치에 기대고 있어, 코드를 옮기면 흐름이 소리 없이 바뀔 수 있다. 자동 검사는 `tsc`, `vite build`, `cargo check`뿐이다.

core 의 약속과 병합 규칙은 단위 테스트로, 주요 사용 흐름은 브라우저 E2E 로 고정해 002 가 동작을 바꾸면 바로 드러나게 한다.

근거: `docs/backlog/references/2026-12-10-canvas-architecture.md`의 후보 1, 2. 후보 2(E2E)의 판정은 근거 약함이다. 흐름이 실제로 깨진 사례는 아직 없다. 구조: `docs/architecture.md`의 "테스트" 절.

알아 둘 것:

- Chromium 에서는 폴더 고르기 화면에서 시작한다(`src/platform/index.ts:17-21`).
- 바깥 변경을 흉내 낼 때 쓰던 `window.thoughtline`은 개발 모드에서만 붙는다(`src/main.ts:348`).

빼는 것:

- 테스트를 넣다가 찾은 잘못된 동작은 이 항목에서 고치지 않는다. Implementation Notes 와 `docs/backlog/README.md`의 메모에 남긴다.
- 변경 명령과 되돌리기 단위의 테스트는 002 가 맡는다.
- 데스크톱 앱(Tauri) E2E, Chromium 밖의 브라우저.

## Acceptance Criteria

<!-- AC:BEGIN -->

- [x] #1 `pnpm test`가 Vitest 로 돌고 통과한다.
- [x] #2 예시 지도, Obsidian 이 만든 형식의 파일(file·link 노드와 모르는 필드 포함), 좌표 없이 에이전트가 쓴 파일을 `parseCanvas`, `serializeCanvas`, 다시 `parseCanvas`로 돌리면 같은 문서와 같은 모르는 노드·엣지·필드가 나온다.
- [x] #3 `parseCanvas`의 경계 경우마다 테스트가 있다: 깨진 JSON, 빈 파일, `nodes`가 배열이 아님, id 없음과 중복, 좌표 없음, 있는 주제와 없는 주제를 가리키는 `group` 힌트, 자기 자신으로 가는 엣지.
- [x] #4 좌표 없는 노드를 놓는 다섯 경우(부모 옆, 주제의 다른 생각 아래, 빈 주제 안, 다른 주제에서 자라난 첫 생각, 아무것도 없을 때)마다 테스트가 있고, 놓인 카드끼리 겹치지 않는다.
- [x] #5 `merge`의 경우마다 테스트가 있다: 사람만 고침, 둘 다 같은 카드를 고침, 사람이 고친 카드를 디스크에서 지움, 사람이 지운 카드를 디스크에서 고침, 양쪽에서 추가.
- [x] #6 같은 `FolderFS` 약속 테스트 묶음이 `MemoryFolder`와 가짜 핸들을 넣은 `BrowserFolder`에서 돈다.
- [x] #7 core 가 id 생성기를 주입받아, 테스트 결과가 실행마다 같다.
- [x] #8 `pnpm test:e2e`가 웹 빌드를 띄워 Chromium 에서 Playwright 로 돈다.
- [x] #9 이 흐름마다 E2E 테스트가 있다: 처음 열면 예시 지도가 보임, 새 지도 만들고 이름 바꾸기, 주제 만들고 Tab·Enter 로 생각 잇기, 카드 끌어 옮기기와 다른 카드에 잇기, Ctrl+Z 와 Ctrl+Shift+Z, 언어 바꾸기, 바깥에서 지도가 바뀌면 새 카드가 보이고 Ctrl+Z 로 사라짐, 깨진 파일이면 지도가 잠김.
- [x] #10 E2E 선택자가 DOM id 나 클래스 대신 역할과 접근 가능한 이름을 쓴다. (역할이 없는 카드와 주제는 화면 글자로 잡는 것을 사용자가 받아들임)
- [x] #11 CI(`.github/workflows/ci.yml`)가 두 테스트를 모두 돌리고, CLAUDE.md 의 검증 명령에 `pnpm test`가 들어간다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [x] #1 CLAUDE.md 의 검증 명령 통과
- [x] #2 UI 가 바뀌었으면 브라우저에서 확인함 (UI 는 바뀌지 않았다)

<!-- DOD:END -->

## Implementation Plan

무엇을 하나: core 의 파일 읽기·쓰기·배치·병합과 FolderFS 약속을 Vitest 로, 주요 화면 흐름을 Playwright 로 고정한다. 코드 변경은 `parseCanvas`가 id 생성기를 받게 하는 것 하나다. 이번에 빼는 것: 기하 함수와 `cleanName` 단위 테스트(AC 밖), 데스크톱(Tauri) E2E, 찾은 버그 고치기.

플레이북: feature. 처리량 점검:

- 먼저 막는 단계: 의존성 설치(vitest, happy-dom, @playwright/test), Vitest 설정, `parseCanvas`의 id 생성기 주입. 테스트 파일이 모두 여기에 기댄다.
- 독립된 작업 줄기: core 단위 테스트(`src/core`), FolderFS 약속 테스트(`src/core`, `src/platform`), E2E(`e2e/`, `playwright.config.ts`). 파일이 겹치지 않는다. E2E 는 하위 에이전트에 맡기고, 단위 테스트는 이 세션이 쓴다.
- 함께 쓰는 바뀌는 상태: `package.json`과 잠금 파일. 막는 단계에서 한 번에 고치고, 그 뒤로 맡긴 쪽은 손대지 않는다.
- 가장 작게 나누기: 위 셋. CI 와 CLAUDE.md 는 마지막에 이 세션이 고친다.

도구와 단계:

- Vitest 5.1.2(공식 문서가 Vite 프로젝트에 권함, vitest-dev/vitest, 2026-11 릴리스). core 테스트는 node 환경에서 돈다. 화면 없이 돌아야 하는 층이라서다.
- happy-dom 21.0.4(Vitest 공식 문서의 환경, capricorn86/happy-dom, 2026-10 릴리스). `localStorage`, `StorageEvent`, `window.setInterval`이 필요한 `src/platform` 테스트 파일에만 쓴다.
- @playwright/test 1.65.2(microsoft/playwright, 2026-12 릴리스). 빌드 결과를 `vite preview`로 띄우고 설치된 Google Chrome(`channel: 'chrome'`)으로 돈다.

바꿀 파일과 순서:

1. `package.json`: `test`, `test:e2e` 스크립트와 devDependencies. `vite.config.ts`: `test.include: ['src/**/*.test.ts']`(기준 폴더에서 돌 때 `.claude/worktrees/` 안의 테스트를 읽지 않게). 무시 목록: Playwright 결과 폴더.
2. `src/core/format.ts`: `parseCanvas(src, newId = uid)`. 먼저 쓸 테스트: 같은 입력을 새 생성기로 두 번 읽으면 같은 문서(#7).
3. `src/core/format.test.ts`: 왕복(#2), 경계 경우(#3), id 주입(#7). `src/core/place.test.ts`: 배치 다섯 경우와 겹침(#4). `src/core/merge.test.ts`: 병합 경우(#5).
4. `src/core/folder.contract.ts`: FolderFS 약속 묶음. 구현마다 만들기와 "바깥에서 쓰기"를 넘긴다. `src/platform/memory.test.ts`, `src/platform/browser.test.ts`(가짜 디렉터리 핸들, Windows·macOS 처럼 대소문자를 가리지 않음)(#6).
5. `playwright.config.ts`, `e2e/*.spec.ts`(#8~#10). 하위 에이전트.
6. `.github/workflows/ci.yml`: `pnpm test`, `pnpm test:e2e` 단계. `CLAUDE.md` 검증 명령을 `pnpm build && pnpm test`로(#11).

고정 테스트(지금 동작을 고정하려고 쓴 것, 기준 소스에서도 통과하는 것이 맞다): `src/core/format.test.ts`(id 주입 테스트 빼고), `src/core/place.test.ts`, `src/core/merge.test.ts`, `src/platform/memory.test.ts`, `src/platform/browser.test.ts`, `e2e/` 전부.

성공 기준:

- #1~#7: `pnpm test` 출력과 테스트 이름.
- #8~#10: `pnpm test:e2e` 출력, 선택자는 `getByRole`·`getByText`인지 grep.
- #11: `ci.yml`과 CLAUDE.md diff. CI 실행은 머지 뒤 main 에서 본다.

## Implementation Notes

### Baseline

- `pnpm build` 통과(2026-12-10, 워크트리). 테스트 명령은 아직 없다.

### 사용자가 정한 것

- 2026-12-11: 메모에 남긴 네 가지(겹친 id, 탭 사이 덮어쓰기, 대소문자 이름 바꾸기와 감시 멈춤, E2E 도구)를 조사하고, 정말 필요한 것은 이 브랜치에서 고친다. Description 의 "이 항목에서 고치지 않는다"보다 이것이 먼저다.
- 2026-12-11: AC #10 은 카드와 주제를 화면 글자로 잡는 것까지 받아들인다. 카드와 주제에 역할과 이름을 붙이는 일은 002 에서 한다.

### 네 가지 조사 결과 (2026-12-11)

| 것 | 다른 프로젝트 | 판정 |
| --- | --- | --- |
| 겹친 id | 읽을 때 새 id 를 주는 곳 2/8(Excalidraw, draw.io), 검사하지 않는 곳 4/8(tldraw, React Flow 등). 앱이 모르는 노드의 id 를 바꾸는 곳 0/8 | 안 고침. 카드끼리 겹치는 것은 이미 다루고, 남은 경우(모르는 노드)를 고치면 "그대로 남긴다"는 약속을 어긴다. 그대로 두는 것을 테스트로 고정했다 |
| 탭 사이 덮어쓰기 | 쓰기 직전에 다시 읽거나 견주는 곳 3/10, Web Locks 0/10. 파일 여럿을 담는 저장소는 4/4 가 파일마다 키를 나눔 | 고침. 사본을 없애고 매번 새로 읽는다. 키를 나누면 옛 저장 글을 옮기는 코드가 필요한데 얻는 것이 같아 나누지 않았다 |
| 대소문자 이름 바꾸기 실패 | 되돌리는 곳 0/4, 대소문자만 바꾸는 경우를 다루는 곳 0/4 | 고침. 실패하면 화면에는 빈 지도가 보여 다 잃은 것처럼 된다. 바꾸는 도중 감시가 돌면 지도가 지워진 줄 알고 엉뚱한 `새 지도` 파일을 만들던 것도 고쳤다. 데스크톱은 그대로 둔다: Tauri 가 쓰는 Rust `fs::rename`이 대소문자만 바꾸는 것을 Windows 에서 돌려 확인했다 |
| 감시를 멈춘 뒤의 알림 | 늦은 알림을 막는 곳 3/4(VS Code 웹, chokidar, React 문서) | 고침(두 줄) |
| E2E 타입 검사 | 하는 곳 5/6 | 고침. `@types/node`를 더하지 않아도 됐다 |
| CI 실패 기록 올리기 | 하는 곳 4/6 | 고침 |
| CI 의 빌드 두 번 | 한 번만 하는 곳 4/4 | 안 고침. `vite build`가 0.2초다 |

조사하다 찾은 것: 감시가 알아채기 전(브라우저 최대 1.5초)에 사람이 고치면 자동 저장이 에이전트의 변경을 지웠다. 진짜 Chrome 폴더에서 에이전트가 쓰고 0, 300, 600, 900, 1200, 2500ms 뒤에 고치면 6번 중 4번, 사람이 계속 끄는 동안 에이전트가 10번 쓰면 4번 사라졌다. 넷보다 자주 일어나고 앱의 핵심 기능이라 먼저 고쳤다. 고친 뒤에는 12번 중 0번, 20번 중 0번이다.

이 수정의 리뷰: 새로 만든 문제 6건. 4건은 실패하는 테스트를 먼저 넣고 고쳤다(다른 지도를 여는 동안 한 변경, 빈 파일이 지도를 지움, 깨진 파일이 적던 글을 끊음, 다른 탭의 되돌리기가 안 보임). 2건은 두었다: 고치고 0.05초 안에 새로고침하면 폴더 모드에서 그 변경을 잃을 수 있다(localhost 에서만 봤고, 서버 응답이 조금만 늦어도 저장된다), 깨진 파일의 알림이 몰리면 읽기가 조금 밀린다(코드로만 봄).

### 정한 것

- core 테스트는 node 환경, `src/platform` 테스트만 happy-dom — core 는 화면 없이 돌아야 하는 층이다(`docs/architecture.md`), platform 은 브라우저 저장소가 필요하다(principle-boundary-discipline) — 틀리면 platform 테스트 환경 한 줄 바꿈.
- id 생성기는 `parseCanvas`의 두 번째 인자로 받고 기본값은 지금의 `uid` — 전역 설정 함수보다 작고 숨은 상태가 없다(principle-laziness-protocol, principle-minimize-reader-load) — 002 에서 명령이 id 를 만들 때 같은 방식으로 넓혀야 한다.
- 배치는 `placeMissing`을 내보내지 않고 `parseCanvas`로 테스트한다 — 보이는 동작을 단언한다(principle-test-behavior-not-implementation) — 틀리면 테스트가 길어질 뿐이다.
- 왕복의 "같은 문서"는 저장에 쓰는 필드(id, 주제, 글, 메모, 좌표, 작성자, 순서, 모르는 필드)를 견주고, 두 번째 저장 글이 첫 번째와 같은지도 본다. 카드 높이와 주제 상자 크기는 견주지 않는다 — 첫 읽기에 없던 값을 저장할 때 채우기 때문이다 — 높이를 잃는 버그는 이 테스트가 못 잡는다.
- BrowserFolder 의 가짜 디렉터리는 대소문자를 가리지 않게 만든다 — Windows·macOS 파일 시스템이 그렇고, `rename`의 임시 이름 처리가 그래서 있다 — 틀리면 가짜 하나 고침.
- E2E 는 설치된 Google Chrome(`channel: 'chrome'`)으로 돈다 — Playwright 가 받는 Chromium 은 프로젝트 밖(%LOCALAPPDATA%)에 깔려 설치 규칙 밖이다. Chrome 은 Chromium 계열이고 GitHub 의 ubuntu-22.04 러너에 깔려 있다 — CI 러너에 Chrome 이 없으면 설치 단계 하나를 더한다.
- E2E 선택자는 역할과 이름이 있는 요소는 `getByRole`, 역할이 없는 카드·주제는 화면 글자(`getByText`)로 잡고, 이름은 `src/i18n/ko.ts`에서 읽는다. 카드 안 손잡이는 다른 카드를 풀고 그 카드에 마우스를 올려 보이는 하나를 역할과 이름으로 잡는다 — 카드에 역할을 붙이는 것은 화면 변경이라 이 항목 밖이다 — AC #10 을 좁게 읽으면 카드를 글자로 잡는 것이 어긋난다(판정: 실패, 사람이 정할 것).
- 바깥 변경 E2E 는 같은 브라우저의 둘째 탭에서 `localStorage`를 고쳐 진짜 `storage` 이벤트로 보낸다 — 개발용 `window.thoughtline`은 빌드에 없다 — 틀리면 테스트 도우미 하나 고침.
- E2E 서버는 `vite preview --port 4173 --strictPort`, 떠 있는 서버를 다시 쓰지 않는다 — 다른 워크트리의 서버를 잘못 쓰지 않게 — 포트가 차 있으면 실패로 드러난다.
- 검증 명령은 `pnpm build && pnpm test`, E2E 는 넣지 않고 CI 에서 돈다 — AC #11 이 `pnpm test`만 요구하고 E2E 는 빌드와 브라우저가 필요해 느리다 — E2E 를 빠뜨리고 머지할 수 있다.
- `src/platform/memory.ts`의 저장소 키(`STORAGE_KEY`)와 `src/platform/browser.ts`의 폴링 간격(`POLL_MS`)을 내보낸다 — 테스트가 같은 값을 다시 적지 않게 한다(no-comments 의 지적) — 이름만 바뀌고 동작은 같다.
- E2E 는 하위 에이전트가 썼고, 이 세션이 diff 를 읽고 다시 돌려 확인했다. 그 에이전트가 정한 것: 카드·주제는 `main` 안의 보이는 글자로 잡는다(닫힌 옆 패널에 같은 글이 숨은 채 남고, 재생 버튼과 멀리 볼 때의 주제 라벨에도 같은 글이 있다). 바깥 쓰기를 하는 둘째 탭은 앱을 띄우지 않고 같은 출처의 빈 페이지(`page.route`)에서 저장소만 고친다. 예시 지도 글은 `src/core/sample.ts`에서 읽는다 — principle-test-behavior-not-implementation — 예시 글 자체가 틀려도 이 테스트는 못 잡는다.

### AC 판정

- #1 통과 — 실행으로 확인 — `pnpm test`: `Test Files 5 passed (5)`, `Tests 53 passed (53)`.
- #2 통과 — 테스트로 확인 — `format.test.ts`의 "읽고 쓰고 다시 읽기" 네 경우(예시 지도 한국어·영어, Obsidian 파일, 좌표 없는 에이전트 파일)와 "Obsidian 파일의 파일·링크 노드, 그 엣지, 모르는 필드를 그대로 다시 쓴다".
- #3 통과 — 테스트로 확인 — `format.test.ts`의 "parseCanvas 의 경계 경우" 14개: 깨진 JSON, 빈 파일, 객체 아님, 배열 아님, id 없음, id 겹침, 좌표 없음, 있는·없는 주제를 가리키는 group 힌트, 자기 자신으로 가는 엣지.
- #4 통과 — 테스트로 확인 — `place.test.ts` 9개: 부모 옆(주제 밖·안), 다른 생각 아래, 빈 주제 안, 다른 주제에서 자라난 첫 생각, 빈 지도와 있는 지도에서 이을 곳 없음, 좌표 없는 빈 주제, 같은 자리를 노리는 카드 네 장이 겹치지 않음.
- #5 통과 — 테스트로 확인 — `merge.test.ts` 8개: 디스크만, 사람만, 둘 다 같은 카드, 사람이 고친 카드를 디스크가 지움, 사람이 지운 카드를 디스크가 고침, 양쪽 추가, 지운 주제, 입력 문서를 바꾸지 않음.
- #6 통과 — 테스트로 확인 — `src/core/folder.contract.ts`의 7개 약속이 `memory.test.ts`와 `browser.test.ts`에서 돈다(14개 통과). 대소문자 이름 바꾸기 분기를 잠시 빼면 BrowserFolder 의 "대소문자만 바꿔도 새 이름 하나만 남는다"가 실패하는 것을 확인했다(되돌림).
- #7 통과 — 테스트로 확인 — "새 id 를 주입한 생성기로 만들어, 같은 파일은 실행마다 같은 문서가 된다". 주입 전에는 실행마다 id 가 달라 실패하는 것을 먼저 봤다.
- #8 통과 — 실행으로 확인 — `pnpm test:e2e`: `8 passed (11.6s)`, `--repeat-each=3`: `24 passed (38.0s)`. 설치된 Google Chrome 으로 돈다.
- #9 통과 — 실행으로 확인 — `e2e/flows.spec.ts`의 8개 테스트가 AC 의 흐름 8개와 하나씩 맞는다.
- #10 실패 — 판정 에이전트 — id·클래스·`data-*` 선택자는 없지만, 카드·주제는 역할이 없어 화면 글자(`getByText`)로 잡는다. AC 의 "역할과 접근 가능한 이름"을 좁게 읽으면 어긋난다. 리뷰 뒤 카드 글자의 부모를 찾던 `locator('..')` 두 곳은 없앴다(`grep -c "locator(" e2e/flows.spec.ts` → 0). 남은 쟁점(글자로 잡아도 되는지, 카드에 역할을 붙일지)은 사람이 정할 것.
- #11 통과 — CI 설정은 읽기만 함, 두 명령은 실행으로 확인 — `.github/workflows/ci.yml`의 `check` 잡이 `pnpm test`와 `pnpm test:e2e`를 돌리고, `CLAUDE.md`의 검증 명령이 `pnpm build && pnpm test`다. GitHub 러너에서 실제로 도는지(특히 Chrome 이 있는지)는 머지 뒤 CI 에서 확인한다.

### 마무리 점검

- deslop: 고칠 것 없음.
- no-comments: 이 브랜치가 더한 주석 23개를 지웠다. 지적 7개 가운데 6개를 고쳤다(저장소 키와 폴링 간격 내보내기, `writeOutside`·`withoutDerivedGeometry` 이름, Esc 두 번을 도우미로). 1개는 열어 둔다: 카드와 주제에 역할과 이름을 주면 E2E 가 보이는 글자 필터 없이 카드를 잡는다. 화면 변경이라 이 항목 밖이고, 002 에서 카드를 다시 만들 때 할 일이다.
- 검증: `pnpm build` 통과, `pnpm test` 53 통과, `pnpm exec tsc` 통과.
- 화면 확인: UI 를 바꾸지 않아 하지 않았다.
- frontend end check: 해당 없음(package.json 에 프레임워크가 없다). 남은 디버그 코드 검사는 통과.
- 기준 소스에 대고 돌린 테스트: `format.test.ts`는 기준에서 실패한다(id 주입 테스트, 기준의 `parseCanvas`는 생성기를 받지 않는다). `place.test.ts`, `merge.test.ts`는 기준에서도 통과한다. 계획에 적은 고정 테스트라 그것이 맞다. `memory.test.ts`, `browser.test.ts`는 기준에서 실패하지만, 동작이 달라서가 아니라 이 브랜치가 내보낸 `STORAGE_KEY`·`POLL_MS`가 기준에 없어서다. 이 둘도 고정 테스트다.

### 리뷰

- 코드 리뷰 지적 19건을 판정 에이전트가 가렸다. AC #10 실패(🔴, 사람이 정할 것), 이 브랜치의 🟡 2건, 기존 문제 6건(🟡 3, ⚪ 3), ⚪ 12건, 틀림 1건(도우미가 `src/core`에 있어 구조 규칙을 어긴다는 부분).
- 고친 것:
  - 🟡 README 두 곳이 Node 20 이상이라고 했는데 vitest 5 는 Node 22.12 이상이 필요하다. README 를 고치고 `package.json`에 `engines.node >=22.12`를 더했다.
  - 🟡 찾은 잘못된 동작을 항목에만 적었다. Description 대로 `docs/backlog/README.md` 메모에도 옮겼다(리뷰가 찾은 기존 문제 6건 포함).
  - AC #10 쪽: E2E 가 카드 글자의 부모를 찾던 두 곳을 없앴다. 확대 비율은 두 카드의 화면 간격과 저장 좌표 간격으로 구하고, 손잡이는 다른 카드를 풀고 마우스를 올려 보이는 하나를 역할과 이름으로 잡는다. 그 테스트를 세 번 돌려 모두 통과.
- 고친 뒤: `pnpm build` 통과, `pnpm test` 53 통과, `pnpm test:e2e` 8 통과.
- 고친 뒤 판정(새 판정 에이전트): 4건(Node 버전, 메모 옮기기, `locator('..')` 두 곳, AC #11 기록) 모두 고쳐짐. 판정이 덧붙인 메모의 밀린 줄 번호 하나(`browser.ts:61-64` → `62-65`)도 고쳤다.
- 사람이 정할 것: AC #10 의 남은 쟁점, 기존 문제 가운데 데이터에 닿는 2건(탭 사이 덮어쓰기, 대소문자 이름 바꾸기 실패 때 숨는 지도).
- ⚪ 12건 가운데 AC #11 기록은 채웠다. 나머지 11건은 고치지 않았다: 문서의 "테스트가 없다" 한 줄, README 의 테스트 명령, 테스트 이름 하나, CI 의 빌드 두 번, trace 업로드, poll 안의 예외, 이름 바꾸기 단언 하나, e2e 타입 검사, 계약 테스트 실패 때 감시 정리, 이름 없는 언어 버튼 묶음, 빈 줄.

### 하다가 본 앱 동작 (고치지 않음)

- 옆 패널을 닫아도 앞·뒤 생각 목록이 DOM 에 숨은 채 남는다(`renderPanel`이 일찍 돌아간다). 보이지는 않는다.
- Esc 로 적기를 끝내면 그 카드가 고른 채로 남아 옆 패널이 열린다.
- 카드의 `card.next` 손잡이는 마우스를 올리거나 골랐을 때만 보이고 `tabindex=-1`이라 키보드로 닿지 않는다. Tab 단축키가 같은 일을 한다.
- `e2e/`와 `playwright.config.ts`는 `tsconfig`의 `include`(`src`) 밖이라 타입 검사를 받지 않는다. 넣으려면 `@types/node`가 필요하다.
- `pnpm test:e2e`의 `vite build`와 `pnpm build`가 같은 `dist/`에 쓴다. 같은 폴더에서 동시에 돌리면 서로 덮어쓸 수 있다.
- 저장 글의 맨 위에는 `nodes`, `edges`만 쓴다. 파일 맨 위의 모르는 키는 저장하면 사라진다. JSON Canvas 1.0 은 맨 위에 두 키만 정한다.

### 머지

- 2026-12-11: PR 로 머지한다(사용자가 고름). PR #1 을 머지했다(main `a1f303b`). 이 항목을 닫는 커밋은 002 의 PR 에 함께 들어간다.

## Final Summary

**바뀐 것**

- `pnpm test`(Vitest, 58개)가 파일 읽기·쓰기, 좌표 없는 생각 놓기, 병합, 폴더 약속을 확인한다.
- `pnpm test:e2e`(Playwright, 15개)가 주요 화면 흐름을 설치된 Chrome 에서 확인한다.
- CI 의 `check` 잡이 두 테스트를 모두 돌린다. CLAUDE.md 의 검증 명령은 `pnpm build && pnpm test`다.
- 저장할 때 파일을 다시 읽어 합친다. 감시가 알아채기 전에 에이전트가 쓴 변경을 자동 저장이 지우던 문제가 없어졌다.
- 대소문자만 바꾸는 지도 이름 바꾸기, 탭 사이 덮어쓰기, 감시를 멈춘 뒤의 알림을 고쳤다.

**리뷰에서 고친 것**

- 첫 리뷰: 🟡 2건(README 의 Node 버전, 메모 옮기기).
- 저장 수정의 리뷰: 새로 만든 문제 6건 중 4건과, 이름을 바꾸는 중에 감시가 돌면 `새 지도` 파일이 생기던 문제.

**미룬 것**

- 카드와 주제에 역할과 이름 붙이기: 002.
- 나머지는 `docs/backlog/README.md`의 메모에 있다.

**그대로 둔 지적과 이유**

- 고치고 0.05초 안에 새로고침하면 폴더 모드에서 그 변경을 잃을 수 있다. localhost 에서만 봤고, 서버 응답이 조금만 늦어도 저장된다.
- 깨진 파일의 알림이 몰리면 읽기가 조금 밀린다. 코드로만 봤다.
- 새로 만든 id 가 파일의 다른 id 와 겹치는 경우. 고치면 모르는 노드를 그대로 남긴다는 약속을 어긴다.

**사용자가 바로잡은 것**

- 찾은 문제를 메모에만 남기지 말고, 정말 필요한 것은 이 항목에서 고친다.
- 머지는 로컬이 아니라 PR 로 한다.
