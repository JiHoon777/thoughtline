---
id: '001'
title: core 테스트 넣기
status: To Do
labels: [test]
priority: high
dependencies: []
created_date: 2026-12-10
updated_date: 2026-12-10
---

## Description

에이전트와 Obsidian 이 쓴 `.canvas` 파일은 `parseCanvas`, 좌표 없는 노드 배치, `merge`를 거쳐 앱에 들어온다. 지금 이 입구를 지키는 것은 타입 검사뿐이고 테스트 파일은 0개다. README 는 좌표 없이 적은 노드를 앱이 놓아 주고, 모르는 노드와 필드를 그대로 남긴다고 약속한다(`README.md:56`). 이 약속과 병합 규칙을 테스트로 고정해, 뒤의 구조 개편(003~005)이 동작을 바꾸면 바로 드러나게 한다.

근거: `docs/backlog/references/2026-12-10-canvas-architecture.md`의 후보 1. 구조: `docs/architecture.md`의 "테스트" 절.

빼는 것:

- 테스트를 넣다가 찾은 잘못된 동작은 이 항목에서 고치지 않는다. Implementation Notes 와 `docs/backlog/README.md`의 메모에 남긴다.
- 화면 흐름 테스트는 002, 변경 명령과 되돌리기 테스트는 003 이 맡는다.

## Acceptance Criteria

<!-- AC:BEGIN -->

- [ ] #1 `pnpm test`가 Vitest 로 돌고 통과한다.
- [ ] #2 예시 지도, Obsidian 이 만든 형식의 파일(file·link 노드와 모르는 필드 포함), 좌표 없이 에이전트가 쓴 파일을 `parseCanvas`, `serializeCanvas`, 다시 `parseCanvas`로 돌리면 같은 문서와 같은 모르는 노드·엣지·필드가 나온다.
- [ ] #3 `parseCanvas`의 경계 경우마다 테스트가 있다: 깨진 JSON, 빈 파일, `nodes`가 배열이 아님, id 없음과 중복, 좌표 없음, 있는 주제와 없는 주제를 가리키는 `group` 힌트, 자기 자신으로 가는 엣지.
- [ ] #4 좌표 없는 노드를 놓는 다섯 경우(부모 옆, 주제의 다른 생각 아래, 빈 주제 안, 다른 주제에서 자라난 첫 생각, 아무것도 없을 때)마다 테스트가 있고, 놓인 카드끼리 겹치지 않는다.
- [ ] #5 `merge`의 경우마다 테스트가 있다: 사람만 고침, 둘 다 같은 카드를 고침, 사람이 고친 카드를 디스크에서 지움, 사람이 지운 카드를 디스크에서 고침, 양쪽에서 추가.
- [ ] #6 같은 `FolderFS` 약속 테스트 묶음이 `MemoryFolder`와 가짜 핸들을 넣은 `BrowserFolder`에서 돈다.
- [ ] #7 core 가 id 생성기를 주입받아, 테스트 결과가 실행마다 같다.
- [ ] #8 CI(`.github/workflows/ci.yml`)가 테스트를 돌리고, CLAUDE.md 의 검증 명령에 테스트가 들어간다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 `pnpm build` 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

<!-- DOD:END -->

## Implementation Plan

## Implementation Notes

## Final Summary
