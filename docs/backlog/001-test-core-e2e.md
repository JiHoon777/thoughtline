---
id: '001'
title: core 테스트와 주요 화면 흐름 E2E 테스트 넣기
status: In Progress
labels: [test]
priority: high
dependencies: []
created_date: 2026-12-10
updated_date: 2026-12-10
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

- [ ] #1 `pnpm test`가 Vitest 로 돌고 통과한다.
- [ ] #2 예시 지도, Obsidian 이 만든 형식의 파일(file·link 노드와 모르는 필드 포함), 좌표 없이 에이전트가 쓴 파일을 `parseCanvas`, `serializeCanvas`, 다시 `parseCanvas`로 돌리면 같은 문서와 같은 모르는 노드·엣지·필드가 나온다.
- [ ] #3 `parseCanvas`의 경계 경우마다 테스트가 있다: 깨진 JSON, 빈 파일, `nodes`가 배열이 아님, id 없음과 중복, 좌표 없음, 있는 주제와 없는 주제를 가리키는 `group` 힌트, 자기 자신으로 가는 엣지.
- [ ] #4 좌표 없는 노드를 놓는 다섯 경우(부모 옆, 주제의 다른 생각 아래, 빈 주제 안, 다른 주제에서 자라난 첫 생각, 아무것도 없을 때)마다 테스트가 있고, 놓인 카드끼리 겹치지 않는다.
- [ ] #5 `merge`의 경우마다 테스트가 있다: 사람만 고침, 둘 다 같은 카드를 고침, 사람이 고친 카드를 디스크에서 지움, 사람이 지운 카드를 디스크에서 고침, 양쪽에서 추가.
- [ ] #6 같은 `FolderFS` 약속 테스트 묶음이 `MemoryFolder`와 가짜 핸들을 넣은 `BrowserFolder`에서 돈다.
- [ ] #7 core 가 id 생성기를 주입받아, 테스트 결과가 실행마다 같다.
- [ ] #8 `pnpm test:e2e`가 웹 빌드를 띄워 Chromium 에서 Playwright 로 돈다.
- [ ] #9 이 흐름마다 E2E 테스트가 있다: 처음 열면 예시 지도가 보임, 새 지도 만들고 이름 바꾸기, 주제 만들고 Tab·Enter 로 생각 잇기, 카드 끌어 옮기기와 다른 카드에 잇기, Ctrl+Z 와 Ctrl+Shift+Z, 언어 바꾸기, 바깥에서 지도가 바뀌면 새 카드가 보이고 Ctrl+Z 로 사라짐, 깨진 파일이면 지도가 잠김.
- [ ] #10 E2E 선택자가 DOM id 나 클래스 대신 역할과 접근 가능한 이름을 쓴다.
- [ ] #11 CI(`.github/workflows/ci.yml`)가 두 테스트를 모두 돌리고, CLAUDE.md 의 검증 명령에 `pnpm test`가 들어간다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 CLAUDE.md 의 검증 명령 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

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

### 정한 것

- core 테스트는 node 환경, `src/platform` 테스트만 happy-dom — core 는 화면 없이 돌아야 하는 층이다(`docs/architecture.md`), platform 은 브라우저 저장소가 필요하다(principle-boundary-discipline) — 틀리면 platform 테스트 환경 한 줄 바꿈.
- id 생성기는 `parseCanvas`의 두 번째 인자로 받고 기본값은 지금의 `uid` — 전역 설정 함수보다 작고 숨은 상태가 없다(principle-laziness-protocol, principle-minimize-reader-load) — 002 에서 명령이 id 를 만들 때 같은 방식으로 넓혀야 한다.
- 배치는 `placeMissing`을 내보내지 않고 `parseCanvas`로 테스트한다 — 보이는 동작을 단언한다(principle-test-behavior-not-implementation) — 틀리면 테스트가 길어질 뿐이다.
- 왕복의 "같은 문서"는 저장에 쓰는 필드(id, 주제, 글, 메모, 좌표, 작성자, 순서, 모르는 필드)를 견주고, 두 번째 저장 글이 첫 번째와 같은지도 본다. 카드 높이와 주제 상자 크기는 견주지 않는다 — 첫 읽기에 없던 값을 저장할 때 채우기 때문이다 — 높이를 잃는 버그는 이 테스트가 못 잡는다.
- BrowserFolder 의 가짜 디렉터리는 대소문자를 가리지 않게 만든다 — Windows·macOS 파일 시스템이 그렇고, `rename`의 임시 이름 처리가 그래서 있다 — 틀리면 가짜 하나 고침.
- E2E 는 설치된 Google Chrome(`channel: 'chrome'`)으로 돈다 — Playwright 가 받는 Chromium 은 프로젝트 밖(%LOCALAPPDATA%)에 깔려 설치 규칙 밖이다. Chrome 은 Chromium 계열이고 GitHub 의 ubuntu-22.04 러너에 깔려 있다 — CI 러너에 Chrome 이 없으면 설치 단계 하나를 더한다.
- E2E 선택자는 역할과 이름이 있는 요소는 `getByRole`, 역할이 없는 카드·주제는 화면 글자(`getByText`)로 잡고, 이름은 `src/i18n/ko.ts`에서 읽는다. 카드 안 버튼은 카드 글자의 부모에서 찾는다 — 카드에 역할을 붙이는 것은 화면 변경이라 이 항목 밖이다 — 002 에서 카드 구조가 바뀌면 그 한 곳을 고친다.
- 바깥 변경 E2E 는 같은 브라우저의 둘째 탭에서 `localStorage`를 고쳐 진짜 `storage` 이벤트로 보낸다 — 개발용 `window.thoughtline`은 빌드에 없다 — 틀리면 테스트 도우미 하나 고침.
- E2E 서버는 `vite preview --port 4173 --strictPort`, 떠 있는 서버를 다시 쓰지 않는다 — 다른 워크트리의 서버를 잘못 쓰지 않게 — 포트가 차 있으면 실패로 드러난다.
- 검증 명령은 `pnpm build && pnpm test`, E2E 는 넣지 않고 CI 에서 돈다 — AC #11 이 `pnpm test`만 요구하고 E2E 는 빌드와 브라우저가 필요해 느리다 — E2E 를 빠뜨리고 머지할 수 있다.


## Final Summary
