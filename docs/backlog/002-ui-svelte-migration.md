---
id: '002'
title: 변경 명령을 core 로 꺼내고 화면을 Svelte 5 로 옮기기
status: To Do
labels: [core, ui]
priority: high
dependencies: ['001']
created_date: 2026-12-10
updated_date: 2026-12-10
---

## Description

화면 코드 `src/ui/editor.ts`(1,116줄)와 `src/main.ts`에 문서 변경, 그리기, 지도 열기·저장이 섞여 있다.

- 문서를 바꾸는 코드(생각 추가, 옮기기, 잇기, 지우기)가 그리기 호출, 화면 크기 읽기와 섞여 있다. 되돌리기 단계를 정하는 `snap()` 호출은 14곳에 흩어져 있다.
- 그리는 코드가 잰 카드 높이를 core 전역 `H`에 넣어, 같은 문서도 화면에 따라 다른 파일 글로 저장된다(`src/ui/editor.ts:225-231`, `src/core/format.ts:230`).
- 문서 주인이 editor 전역 `doc`과 main 전역 `base`로 갈려 있다(`src/ui/editor.ts:44`, `src/main.ts:28-37`). 알림(`toast`)과 팝업 닫기(`closePops`)는 앱 껍데기의 일인데 editor 가 내보낸다(`src/ui/editor.ts:554, 610`).
- 캔버스 상태 15가지(문서, 선택, 편집, 카메라, 히스토리, 재생, 드래그 등)가 모듈 전역 변수다(`src/ui/editor.ts:43-56`). 재생, 드래그, 패널 상태가 모든 그리기 함수에 분기로 퍼져 있고, 패널이 열렸는지를 DOM 속성으로 읽어 카메라 계산에 쓴다.

문서의 주인을 core 하나로 두고 명령 하나가 되돌리기 한 단계가 되게 한다. 지도 열기·저장을 화면과 떼고, 화면 전체를 Svelte 5 로 옮겨 `editor.ts`를 없앤다. 층과 상태의 주인은 `docs/architecture.md`를 따른다.

근거: `docs/backlog/references/2026-12-10-canvas-architecture.md`의 후보 3, 4, 5. 구조: `docs/architecture.md`의 "층과 의존 방향", "상태와 주인", "사람이 고칠 때", "바깥에서 파일이 바뀔 때", "그리기" 절.

알아 둘 것:

- 빈 화면(`#empty`)은 지금 editor 의 `render()`가 보일지 정하고, 입력 폼이 editor 명령을 부른다(`src/ui/editor.ts:183`, `1026-1036`).
- editor 안에서도 `toast`와 `closePops`를 부른다(`src/ui/editor.ts:551, 566, 745, 970`과 `570, 634, 801, 910, 1039`).

가정: SvelteKit 없이 Vite 와 Svelte 만 쓴다. 화면이 하나이고 라우팅이 없어서다(`docs/architecture.md`의 "정한 것").

빼는 것:

- 화면 밖 카드 숨기기(culling). 카드가 많은 지도에서 끌기가 느리다는 측정이 생기면 따로 항목으로 만든다.
- Svelte Flow 도입. 고르지 않은 이유는 근거 보고서의 "제안하지 않는 것"에 있다.

## Acceptance Criteria

<!-- AC:BEGIN -->

- [ ] #1 생각 추가(오른쪽, 아래, 주제 안, 빈 곳), 주제 추가, 옮기기, 잇기, 글·메모·주제 이름·색 바꾸기, 지우기가 `src/core/commands.ts`의 함수이고, 함수마다 테스트가 있다.
- [ ] #2 명령 하나가 되돌리기 한 단계이고, 카드를 한 번 끌어 옮긴 것도 한 단계다. 테스트로 확인한다.
- [ ] #3 바깥 변경이 들어온 뒤 Ctrl+Z 를 누르면 그 바깥 변경이 되돌려지고 파일에도 반영된다(지금 동작 유지).
- [ ] #4 core 전역 카드 높이 캐시 `H`가 없다. 같은 문서와 같은 카드 높이를 넣으면 `serializeCanvas`가 늘 같은 글을 낸다.
- [ ] #5 `src/core` 아래 파일이 `document`, `window`, `svelte`, `@tauri-apps`를 쓰지 않는다는 검사가 테스트로 돈다.
- [ ] #6 지도 열기, 저장 예약, 감시, 병합, 바쁠 때 미루기, 깨진 파일 잠금이 `src/session/`에 있고 DOM 을 쓰지 않는다. `MemoryFolder`로 이 동작마다 테스트가 있다.
- [ ] #7 카메라 계산(좌표 바꾸기, 맞추기, 따라가기)과 키 매핑이 `src/canvas/`의 함수이고 테스트가 있다.
- [ ] #8 `src/ui/editor.ts`가 없고, `.svelte` 파일과 룬은 `src/app` 안에만 있다.
- [ ] #9 언어를 바꾸면 화면의 글자가 새로고침 없이 바뀐다.
- [ ] #10 `pnpm build`와 `pnpm tauri build`가 된다.
- [ ] #11 001 의 E2E 가 모두 통과한다.
- [ ] #12 흐름 재생, 50% 아래 원거리 보기, 상세 패널, 맥락 도구막대, 375px 폭의 아래 시트를 브라우저에서 확인한다.
- [ ] #13 카드 300장짜리 지도에서 카드를 끌 때, Chrome 성능 기록의 평균 프레임 시간이 지금 편집기보다 길지 않다. 같은 기계에서 잰 두 수치를 Implementation Notes 에 적는다.
- [ ] #14 데스크톱 앱에서 지도 열기, 고치기, 바깥 변경 반영을 손으로 확인한다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 CLAUDE.md 의 검증 명령 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

<!-- DOD:END -->

## Implementation Plan

## Implementation Notes

## Final Summary
