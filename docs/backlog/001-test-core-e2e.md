---
id: '001'
title: core 테스트와 주요 화면 흐름 E2E 테스트 넣기
status: To Do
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

## Implementation Notes

## Final Summary
