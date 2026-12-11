---
id: '002'
title: 변경 명령을 core 로 꺼내고 화면을 Svelte 5 로 옮기기
status: In Progress
labels: [core, ui]
priority: high
dependencies: ['001']
created_date: 2026-12-10
updated_date: 2026-12-11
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
- [ ] #15 카드와 주제에 역할과 접근 가능한 이름이 있고, E2E 가 카드와 주제를 화면 글자 대신 그것으로 잡는다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 CLAUDE.md 의 검증 명령 통과
- [ ] #2 UI 가 바뀌었으면 브라우저에서 확인함

<!-- DOD:END -->

## Implementation Plan

무엇을 하나: 문서를 바꾸는 일을 core 의 순수 함수로, 지도 열기·저장을 `src/session/`으로 꺼내고, 화면을 Svelte 5 로 다시 써서 `src/ui/editor.ts`를 없앤다. 화면 모양과 파일 형식은 바꾸지 않는다.

플레이북: refactoring. 동작을 고정하는 장치는 001 의 단위 테스트 58개와 E2E 15개다. E2E 는 새 화면에서 고치지 않은 채로 먼저 통과시키고(#11), 그다음에 선택자를 바꾼다(#15).

### 모양

```
core/model.ts      Doc 과 그 부품. 만든 뒤에는 바꾸지 않는다
core/geometry.ts   주제 상자, 선, 빈자리. 카드 높이(Heights)를 인자로 받는다
core/commands.ts   (doc, 인자) => doc. 바뀐 것이 없으면 같은 doc 을 돌려준다
core/store.ts      DocStore: 지금 doc, 되돌리기, 구독
core/format.ts     파일 읽기와 쓰기. serializeCanvas(doc, heights)
core/merge.ts      세 갈래 병합
session/session.ts Session: 폴더, 지도 열기, 저장 예약, 감시, 병합, 잠금. 화면에는 사건(event)으로 알린다
canvas/camera.ts   카메라 계산
canvas/gestures.ts 포인터를 누르기, 끌기, 두 손가락으로 가른다. DOM 을 모른다
canvas/keymap.ts   키 하나를 할 일(Action) 하나로
app/editor.svelte.ts  Editor: 선택, 편집, 카메라, 재생, 잰 높이
app/*.svelte          화면
```

- **적는 중, 끄는 중인 것은 문서가 아니다.** `Editor.preview`가 "끝나면 이렇게 될 문서"를 들고, 화면은 `preview ?? doc`을 그린다. 끝날 때 `DocStore.apply`를 한 번 부른다. 그래서 명령 하나, 끌기 한 번, 카드 하나 적기가 저절로 되돌리기 한 단계가 되고, 빈 카드나 끌다 만 위치가 파일에 쓰이지 않는다.
- 옆 패널에서 적는 글만 적을 때마다 저장하고 한 단계로 묶는다. `apply(doc, step)`에 같은 `step`을 주면 앞 단계에 합친다.
- 새 id 는 명령이 받은 `newId`로 만든다. 문서에 있는 id 와 겹치면 다시 만든다.

### 순서

걸음마다 `pnpm build && pnpm test`와 E2E 가 통과한 뒤 커밋한다.

1. 도구: svelte, @sveltejs/vite-plugin-svelte, svelte-check. `pnpm build`를 `svelte-check && vite build`로.
2. core: `geometry.ts`, `merge.ts`로 나누고 `H`를 없앤다(#4). `commands.ts`와 `store.ts`, 그 테스트(#1, #2).
3. `canvas/`: 카메라, 키, 손짓과 그 테스트(#7).
4. `session/`과 테스트(#6).
5. `app/`과 `main.ts`. `editor.ts`, `index.html`의 화면 마크업, `data-i18n` 처리를 지운다(#8, #9).
6. 층 검사 테스트(#5). E2E 선택자(#15).
7. 300장 끌기 다시 재기(#13), 데스크톱 빌드와 확인(#10, #14), `docs/architecture.md` 고치기.

### 성공 기준

- #1~#7, #9: `pnpm test`의 테스트 이름. #9 는 E2E 도.
- #8: `src/ui/editor.ts`가 없고, 층 검사 테스트가 통과한다.
- #10: `pnpm build`, `pnpm tauri build` 출력.
- #11, #15: `pnpm test:e2e` 출력. #11 은 선택자를 바꾸기 전의 E2E 로 본다.
- #12: `frontend-evaluator` 에이전트(데스크톱, 375×812).
- #13: `node e2e/drag-frames.mjs before=<main 빌드> after=<이 브랜치 빌드>`.
- #14: 데스크톱 앱을 따로 만든 폴더로 열어 확인한다. 사용자의 지도 폴더는 건드리지 않는다.

## Implementation Notes

### Baseline

- `pnpm build` 통과, `pnpm test` 58개 통과, `pnpm test:e2e` 15개 통과(2026-12-11, main `a1f303b`).

### 사용자가 정한 것

- 2026-12-11: 카드와 주제에 역할과 이름을 붙이는 일을 이 항목에서 한다(#15).

### 정한 것

- TypeScript 를 7.0.2 에서 6 으로 내린다 — `svelte-check`가 지금 정식 TypeScript 7.0 을 모른다(공식 문서: TypeScript 5·6, 또는 아직 시험판인 7.1 이상). 내리지 않으면 `.svelte` 파일의 타입을 확인할 수 없다 — 7.1 이 정식으로 나오면 다시 올린다. 그때까지 타입 검사가 조금 느리다.
- 이름과 파일 나누기는 필요한 것만 한다. `Section`을 `Topic`으로 바꾸지 않고, `format.ts`를 넷으로 쪼개지 않는다 — 읽는 부담이 줄지 않는다(principle-laziness-protocol) — `docs/architecture.md`의 그림을 지금 파일에 맞춘다.
- DESIGN.md 는 만들지 않는다 — 있는 화면을 그대로 옮기는 항목이라 새로 정할 디자인이 없다 — 나중에 화면을 새로 만들 때 만들면 된다.

## Final Summary
