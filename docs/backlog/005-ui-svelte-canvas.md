---
id: '005'
title: 캔버스를 Svelte 5 로 옮기고 editor.ts 지우기
status: To Do
labels: [ui]
priority: medium
dependencies: ['004']
created_date: 2026-12-10
updated_date: 2026-12-10
---

## Description

캔버스 화면의 상태 15가지(문서, 선택, 편집, 카메라, 히스토리, 재생, 드래그 등)가 `src/ui/editor.ts`의 모듈 전역 변수다(`src/ui/editor.ts:43-56`). 재생, 드래그, 패널 상태는 모든 그리기 함수에 분기로 퍼져 있고, 패널이 열렸는지를 DOM 속성으로 읽어 카메라 계산에 쓴다. 카메라, 포인터, 키 계산을 화면 프레임워크와 떼어 두고, 그리기를 Svelte 5 로 옮겨 `editor.ts`를 없앤다.

근거: `docs/backlog/references/2026-12-10-canvas-architecture.md`의 후보 5. 구조: `docs/architecture.md`의 "그리기" 절.

빼는 것:

- 화면 밖 카드 숨기기(culling). 카드가 많은 지도에서 끌기가 느리다는 측정이 생기면 따로 항목으로 만든다.
- Svelte Flow 도입. 고르지 않은 이유는 근거 보고서의 "제안하지 않는 것"에 있다.

## Acceptance Criteria

<!-- AC:BEGIN -->

- [ ] #1 `src/ui/editor.ts`가 없고, `.svelte` 파일과 룬은 `src/app` 안에만 있다.
- [ ] #2 카메라 계산(좌표 바꾸기, 맞추기, 따라가기)과 키 매핑이 `src/canvas/`의 함수이고 테스트가 있다.
- [ ] #3 002 의 E2E 가 모두 통과한다.
- [ ] #4 흐름 재생, 50% 아래 원거리 보기, 상세 패널, 맥락 도구막대, 375px 폭의 아래 시트를 브라우저에서 확인한다.
- [ ] #5 카드 300장짜리 지도에서 카드를 끌 때, Chrome 성능 기록의 평균 프레임 시간이 지금 편집기보다 길지 않다. 같은 기계에서 잰 두 수치를 Implementation Notes 에 적는다.
- [ ] #6 데스크톱 앱에서 열기, 고치기, 바깥 변경 반영을 손으로 확인한다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 `pnpm build`와 `pnpm test` 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

<!-- DOD:END -->

## Implementation Plan

## Implementation Notes

## Final Summary
