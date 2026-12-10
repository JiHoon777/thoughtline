---
id: '003'
title: 변경 명령과 되돌리기를 core 로 꺼내기
status: To Do
labels: [core]
priority: high
dependencies: ['001', '002']
created_date: 2026-12-10
updated_date: 2026-12-10
---

## Description

문서를 바꾸는 코드(생각 추가, 옮기기, 잇기, 지우기)가 `src/ui/editor.ts` 안에서 그리기 호출, 화면 크기 읽기와 섞여 있다. 되돌리기 단계를 정하는 `snap()` 호출은 14곳에 흩어져 있다. 그리는 코드가 잰 카드 높이를 core 전역 `H`에 넣어, 같은 문서도 화면에 따라 다른 파일 글로 저장된다(`src/ui/editor.ts:225-231`, `src/core/format.ts:230`). 문서의 주인을 core 하나로 두고, 명령 하나가 되돌리기 한 단계가 되게 한다.

근거: `docs/backlog/references/2026-12-10-canvas-architecture.md`의 후보 3. 구조: `docs/architecture.md`의 "상태와 주인", "사람이 고칠 때", "바깥에서 파일이 바뀔 때" 절.

빼는 것: 화면을 Svelte 로 옮기는 일(004, 005), 지도 열기·저장을 `session/`으로 꺼내는 일(004).

## Acceptance Criteria

<!-- AC:BEGIN -->

- [ ] #1 생각 추가(오른쪽, 아래, 주제 안, 빈 곳), 주제 추가, 옮기기, 잇기, 글·메모·주제 이름·색 바꾸기, 지우기가 `src/core/commands.ts`의 함수이고, 함수마다 테스트가 있다.
- [ ] #2 명령 하나가 되돌리기 한 단계이고, 카드를 한 번 끌어 옮긴 것도 한 단계다. 테스트로 확인한다.
- [ ] #3 바깥 변경이 들어온 뒤 Ctrl+Z 를 누르면 그 바깥 변경이 되돌려지고 파일에도 반영된다(지금 동작 유지).
- [ ] #4 core 전역 카드 높이 캐시 `H`가 없다. 같은 문서와 같은 카드 높이를 넣으면 `serializeCanvas`가 늘 같은 글을 낸다.
- [ ] #5 `src/core` 아래 파일이 `document`, `window`, `svelte`, `@tauri-apps`를 쓰지 않는다는 검사가 테스트로 돈다.
- [ ] #6 002 의 E2E 가 모두 통과한다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 `pnpm build`와 `pnpm test` 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

<!-- DOD:END -->

## Implementation Plan

## Implementation Notes

## Final Summary
