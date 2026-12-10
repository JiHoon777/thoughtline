---
id: '002'
title: 주요 화면 흐름 E2E 테스트
status: To Do
labels: [test]
priority: high
dependencies: []
created_date: 2026-12-10
updated_date: 2026-12-10
---

## Description

003~005 는 화면 코드를 core 로 꺼내고 Svelte 5 로 옮긴다. 지금 자동 검사는 `tsc`, `vite build`, `cargo check`뿐이라, 이 동안 사용 흐름이 깨져도 잡히지 않는다. 지금 동작은 `commitEdit`을 부르는 9곳의 순서와 `snap`을 부르는 14곳의 위치에 기대고 있어, 코드를 옮기면 흐름이 소리 없이 바뀔 수 있다. 주요 흐름을 브라우저에서 자동으로 확인해 003~005 의 안전장치로 쓴다.

근거: `docs/backlog/references/2026-12-10-canvas-architecture.md`의 후보 2. 판정은 근거 약함이다. 흐름이 실제로 깨진 사례는 아직 없다.

알아 둘 것:

- Chromium 에서는 폴더 고르기 화면에서 시작한다(`src/platform/index.ts:17-21`).
- 바깥 변경을 흉내 낼 때 쓰던 `window.thoughtline`은 개발 모드에서만 붙는다(`src/main.ts:348`).

빼는 것: 데스크톱 앱(Tauri) E2E, Chromium 밖의 브라우저.

## Acceptance Criteria

<!-- AC:BEGIN -->

- [ ] #1 `pnpm test:e2e`가 웹 빌드를 띄워 Chromium 에서 Playwright 로 돈다.
- [ ] #2 이 흐름마다 테스트가 있다: 처음 열면 예시 지도가 보임, 새 지도 만들고 이름 바꾸기, 주제 만들고 Tab·Enter 로 생각 잇기, 카드 끌어 옮기기와 다른 카드에 잇기, Ctrl+Z 와 Ctrl+Shift+Z, 언어 바꾸기, 바깥에서 지도가 바뀌면 새 카드가 보이고 Ctrl+Z 로 사라짐, 깨진 파일이면 지도가 잠김.
- [ ] #3 선택자가 DOM id 나 클래스 대신 역할과 접근 가능한 이름을 쓴다.
- [ ] #4 CI 에서 돈다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 CLAUDE.md 의 검증 명령 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

<!-- DOD:END -->

## Implementation Plan

## Implementation Notes

## Final Summary
