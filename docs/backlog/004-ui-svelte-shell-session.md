---
id: '004'
title: 앱 껍데기를 Svelte 5 로, 지도 열기·저장을 session 으로
status: To Do
labels: [ui]
priority: medium
dependencies: ['003']
created_date: 2026-12-10
updated_date: 2026-12-10
---

## Description

지도 열기, 저장 예약, 바깥 변경 병합이 `src/main.ts`에서 지도 메뉴와 폴더 고르기 화면의 DOM 조작과 섞여 있다. 문서 주인도 editor 전역 `doc`과 main 전역 `base`로 갈려 있다(`src/ui/editor.ts:44`, `src/main.ts:28-37`). 알림(`toast`)과 팝업 닫기(`closePops`)는 앱 껍데기의 일인데 editor 가 내보낸다(`src/ui/editor.ts:554, 610`). 이 항목에서 Svelte 5 를 처음 들이고, 껍데기 화면과 지도 열기·저장 로직부터 옮긴다. 캔버스는 지금 편집기를 그대로 붙여 쓴다.

근거: `docs/backlog/references/2026-12-10-canvas-architecture.md`의 후보 4. 구조: `docs/architecture.md`의 "층과 의존 방향" 절.

알아 둘 것:

- 빈 화면(`#empty`)은 지금 editor 의 `render()`가 보일지 정하고, 입력 폼이 editor 명령을 부른다(`src/ui/editor.ts:183`, `1026-1036`).
- editor 안에서도 `toast`와 `closePops`를 부른다(`src/ui/editor.ts:551, 566, 745, 970`과 `570, 634, 801, 910, 1039`).

가정: SvelteKit 없이 Vite 와 Svelte 만 쓴다. 화면이 하나이고 라우팅이 없어서다(`docs/architecture.md`의 "정한 것").

빼는 것: 캔버스, 상세 패널, 흐름 재생, 맥락 도구막대(005).

## Acceptance Criteria

<!-- AC:BEGIN -->

- [ ] #1 Svelte 5 가 들어가고 `pnpm build`와 `pnpm tauri build`가 된다.
- [ ] #2 지도 메뉴(목록, 새 지도, 폴더 경로, 폴더 바꾸기, 언어), 폴더 고르기 화면, 빈 화면, 오류 카드, 알림이 Svelte 컴포넌트다.
- [ ] #3 지도 열기, 저장 예약, 감시, 병합, 바쁠 때 미루기, 깨진 파일 잠금이 `src/session/`에 있고 DOM 을 쓰지 않는다. `MemoryFolder`로 이 동작마다 테스트가 있다.
- [ ] #4 언어를 바꾸면 껍데기의 글자가 새로고침 없이 바뀐다.
- [ ] #5 002 의 E2E 가 모두 통과하고, 데스크톱 앱에서 지도 열기, 고치기, 바깥 변경 반영을 손으로 확인한다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 `pnpm build`와 `pnpm test` 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

<!-- DOD:END -->

## Implementation Plan

## Implementation Notes

## Final Summary
