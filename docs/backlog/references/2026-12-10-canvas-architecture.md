# 서베이: 캔버스 편집기 구조 개편 (core 테스트, Svelte 5 이전)

확인 날짜: 2026-12-10. 표기: [직접]은 원문을 열어 읽고 판정 에이전트가 다시 대조한 것, [검색]은 검색 요약만 본 것이다. 바깥 원문은 WebFetch 로 읽어 요약 모델을 거친 인용이다.

메모: `.claude/.local/survey/2026-12-10-canvas-architecture/`(internal.md, tldraw.md, excalidraw-blocksuite.md, xyflow-svelte.md, candidates.md)
설계: `docs/architecture.md`

## 결론

- 목표: core 에 테스트를 넣고, 화면을 Svelte 5 로 옮겨 문서 모델, 변경 명령, 그리기가 나뉜 구조로 바꾼다.
- 참고한 네 프로젝트(tldraw, Excalidraw, xyflow, BlockSuite)는 모두 문서 모델 층이 화면 프레임워크를 import 하지 않는다. tldraw 와 Excalidraw 는 명령 단위로 되돌리기 단계를 정하고, 둘 다 Vitest 로 화면 없이 에디터 로직을 테스트한다.
- Thoughtline 은 `core`와 `platform`이 이미 화면과 떨어져 있다. 문제는 `src/ui/editor.ts` 한 파일에 상태 15가지와 결합 14군데가 몰린 것, 그리고 테스트가 0개인 것이다.
- 순서는 판정 에이전트의 지적대로 잡았다. 테스트 두 겹(core, 화면 흐름)을 먼저 깔고, 명령을 core 로 꺼낸 뒤, 화면을 껍데기와 캔버스 두 번에 나눠 옮긴다.
- Svelte Flow 를 캔버스로 쓰는 안은 고르지 않았다. 이유는 아래 "제안하지 않는 것"에 있다.

## 후보

| # | 문제·필요 | 해법 한 줄 | 근거 | 크기 | 목표에 닿는 정도 |
| --- | --- | --- | --- | --- | --- |
| 1 | core 로직에 테스트가 없어, 에이전트가 쓴 파일이 들어오는 입구를 타입 검사만 지킨다 | Vitest 를 넣고 파일 형식, 좌표 없는 노드 배치, 병합, 기하, 이름 정리, FolderFS 약속을 테스트한다 | 저장소: `package.json:8-13`(test 없음), `ci.yml:37-50`, `README.md:56`(배치·보존 약속), `format.ts:264-271`(사람이 지운 카드는 디스크 수정보다 우선), `format.ts:244`(생각을 지우면 걸린 모르는 엣지도 사라짐) [직접]. 바깥: tldraw AGENTS.md "*.test.ts alongside source" [직접], Svelte 테스트 문서의 Vitest 권장 [직접], JSON Canvas 1.0 에 모르는 필드 규정 없음 [직접] | 근거 8곳, 저장소와 바깥 3곳 | 직접. 사용자가 고른 첫째 일 |
| 2 | 화면을 옮기는 동안 사용 흐름이 깨지는 것을 잡을 자동 확인이 없다. 지금 동작이 `commitEdit` 9곳의 호출 순서와 `snap` 14곳의 위치에 기대고 있다 | Playwright 로 웹 빌드의 주요 흐름을 확인한다 | 저장소: internal 5절(자동 검사는 tsc, build, cargo check 뿐), 1-2의 5번·6번 [직접]. 바깥: xyflow `tests/playwright` [직접], tldraw `apps/examples/e2e` [직접]. **근거 약함**: 흐름이 깨진 실제 사례는 없고, 바깥 근거는 관행뿐이다 | 근거 5곳 | 간접. 3~5번을 안전하게 하는 장치 |
| 3 | 문서를 바꾸는 코드와 되돌리기 단위가 화면 코드에 흩어져 있고, 화면 측정이 파일 출력을 바꾼다 | 변경 명령, 히스토리, DocStore 를 core 로 꺼내고 core 전역 카드 높이 캐시 `H`를 없앤다 | 저장소: `editor.ts:225-231`과 `format.ts:230`(측정 높이가 저장값이 됨), render 를 부르는 명령 6곳, `viewCenter` 의존, snap 14곳 [직접]. 바깥: tldraw history 문서(mark, run, remote 기록 안 함) [직접], Excalidraw `Scene.ts`(React 모름), `captureUpdate.ts`(NEVER), history 의 역방향 차이 적용 [직접] | 근거 12곳 | 직접. 구조 개편의 중심 |
| 4 | 앱 껍데기와 지도 열기·저장 로직이 `main.ts`에서 DOM 조작과 섞여 있고, 문서 주인이 editor 와 main 둘로 갈려 있다 | 지도 열기, 저장, 바깥 변경 처리를 `session/`으로 꺼내고 메뉴, 폴더 고르기, 빈 화면, 오류 카드, 알림을 Svelte 5 로 옮긴다 | 저장소: `editor.ts:44`와 `main.ts:28-37`(문서 소유 둘), `editor.ts:554, 610`(toast, closePops 를 editor 가 내보냄), `main.ts:84`(H.clear) [직접]. 바깥: Tauri SvelteKit 조건과 Vite 안내 [직접], Svelte `$state` 문서 [직접] | 근거 7곳 | 직접. Svelte 이전의 첫 단계 |
| 5 | 캔버스 화면의 상태 15가지가 모듈 전역 변수이고, 재생, 드래그, 패널 상태가 모든 그리기 함수에 분기로 퍼져 있다 | 카메라, 포인터, 키 계산을 `canvas/`로 꺼내고 그리기를 Svelte 5 로 옮긴 뒤 `src/ui/editor.ts`를 지운다 | 저장소: internal 1-1 책임 표, 1-2의 7·8·10번 [직접]. 바깥: tldraw `Shape.tsx`(위치는 transform, 내용만 다시 그림) [직접], xyflow system 폴더 구성(폴더 이름까지만) [직접], `$state.raw`와 큰 배열 [직접] | 근거 7곳 | 직접. 사용자가 고른 둘째 일 |

순서와 의존: 1, 2 는 서로 기대지 않는다. 3 은 1·2 뒤, 4 는 3 뒤, 5 는 4 뒤다.

### 1. core 테스트 넣기의 Acceptance Criteria 초안

- [ ] #1 `pnpm test`가 Vitest 로 돌고 통과한다.
- [ ] #2 예시 지도, Obsidian 이 만든 형식의 파일(file·link 노드와 모르는 필드 포함), 좌표 없이 에이전트가 쓴 파일을 `parseCanvas`, `serializeCanvas`, 다시 `parseCanvas`로 돌리면 같은 문서와 같은 모르는 노드·엣지·필드가 나온다.
- [ ] #3 `parseCanvas`의 경계 경우마다 테스트가 있다: 깨진 JSON, 빈 파일, `nodes`가 배열이 아님, id 없음과 중복, 좌표 없음, 있는 주제와 없는 주제를 가리키는 `group` 힌트, 자기 자신으로 가는 엣지.
- [ ] #4 좌표 없는 노드를 놓는 다섯 경우(부모 옆, 주제의 다른 생각 아래, 빈 주제 안, 다른 주제에서 자라난 첫 생각, 아무것도 없을 때)마다 테스트가 있고, 놓인 카드끼리 겹치지 않는다.
- [ ] #5 `merge`의 경우마다 테스트가 있다: 사람만 고침, 둘 다 같은 카드를 고침, 사람이 고친 카드를 디스크에서 지움, 사람이 지운 카드를 디스크에서 고침, 양쪽에서 추가.
- [ ] #6 같은 `FolderFS` 약속 테스트 묶음이 `MemoryFolder`와 가짜 핸들을 넣은 `BrowserFolder`에서 돈다.
- [ ] #7 core 가 id 생성기를 주입받아, 테스트 결과가 실행마다 같다.
- [ ] #8 CI(`.github/workflows/ci.yml`)가 테스트를 돌리고, CLAUDE.md 의 검증 명령에 테스트가 들어간다.

### 2. 주요 화면 흐름 E2E 테스트의 Acceptance Criteria 초안

- [ ] #1 `pnpm test:e2e`가 웹 빌드를 띄워 Chromium 에서 Playwright 로 돈다.
- [ ] #2 이 흐름마다 테스트가 있다: 처음 열면 예시 지도가 보임, 새 지도 만들고 이름 바꾸기, 주제 만들고 Tab·Enter 로 생각 잇기, 카드 끌어 옮기기와 다른 카드에 잇기, Ctrl+Z 와 Ctrl+Shift+Z, 언어 바꾸기, 바깥에서 지도가 바뀌면 새 카드가 보이고 Ctrl+Z 로 사라짐, 깨진 파일이면 지도가 잠김.
- [ ] #3 선택자가 DOM id 나 클래스 대신 역할과 접근 가능한 이름을 쓴다.
- [ ] #4 CI 에서 돈다.

### 3. 변경 명령과 되돌리기를 core 로 꺼내기의 Acceptance Criteria 초안

- [ ] #1 생각 추가(오른쪽, 아래, 주제 안, 빈 곳), 주제 추가, 옮기기, 잇기, 글·메모·주제 이름·색 바꾸기, 지우기가 `src/core/commands.ts`의 함수이고, 함수마다 테스트가 있다.
- [ ] #2 명령 하나가 되돌리기 한 단계이고, 카드를 한 번 끌어 옮긴 것도 한 단계다. 테스트로 확인한다.
- [ ] #3 바깥 변경이 들어온 뒤 Ctrl+Z 를 누르면 그 바깥 변경이 되돌려지고 파일에도 반영된다(지금 동작 유지).
- [ ] #4 core 전역 카드 높이 캐시 `H`가 없다. 같은 문서와 같은 카드 높이를 넣으면 `serializeCanvas`가 늘 같은 글을 낸다.
- [ ] #5 `src/core` 아래 파일이 `document`, `window`, `svelte`, `@tauri-apps`를 쓰지 않는다는 검사가 테스트로 돈다.
- [ ] #6 2번 항목의 E2E 가 모두 통과한다.

### 4. 앱 껍데기를 Svelte 5 로, 지도 열기·저장을 session 으로의 Acceptance Criteria 초안

- [ ] #1 Svelte 5 가 들어가고 `pnpm build`와 `pnpm tauri build`가 된다.
- [ ] #2 지도 메뉴(목록, 새 지도, 폴더 경로, 폴더 바꾸기, 언어), 폴더 고르기 화면, 빈 화면, 오류 카드, 알림이 Svelte 컴포넌트다.
- [ ] #3 지도 열기, 저장 예약, 감시, 병합, 바쁠 때 미루기, 깨진 파일 잠금이 `src/session/`에 있고 DOM 을 쓰지 않는다. `MemoryFolder`로 이 동작마다 테스트가 있다.
- [ ] #4 언어를 바꾸면 껍데기의 글자가 새로고침 없이 바뀐다.
- [ ] #5 2번 항목의 E2E 가 모두 통과하고, 데스크톱 앱에서 지도 열기, 고치기, 바깥 변경 반영을 손으로 확인한다.

### 5. 캔버스를 Svelte 5 로 옮기고 editor.ts 지우기의 Acceptance Criteria 초안

- [ ] #1 `src/ui/editor.ts`가 없고, `.svelte` 파일과 룬은 `src/app` 안에만 있다.
- [ ] #2 카메라 계산(좌표 바꾸기, 맞추기, 따라가기)과 키 매핑이 `src/canvas/`의 함수이고 테스트가 있다.
- [ ] #3 2번 항목의 E2E 가 모두 통과한다.
- [ ] #4 흐름 재생, 50% 아래 원거리 보기, 상세 패널, 맥락 도구막대, 375px 폭의 아래 시트를 브라우저에서 확인한다.
- [ ] #5 카드 300장짜리 지도에서 카드를 끌 때, Chrome 성능 기록의 평균 프레임 시간이 지금 편집기보다 길지 않다. 같은 기계에서 잰 두 수치를 Implementation Notes 에 적는다.
- [ ] #6 데스크톱 앱에서 열기, 고치기, 바깥 변경 반영을 손으로 확인한다.

## 제안하지 않는 것

| 무엇 | 이유 | 근거 |
| --- | --- | --- |
| Svelte Flow 를 캔버스로 쓰기 | `bind:nodes`로 컴포넌트가 노드 배열을 직접 바꿔, 문서 주인을 하나로 두려면 되돌려 바꾸는 층이 필요하다. 그룹 자식은 부모 기준 상대 좌표인데 JSON Canvas 에는 부모 필드가 없다. system 1.0.0 이 "16 Nov", svelte 2.0.3 이 "23 Nov"에 나왔다(연도는 화면에 없음) | svelteflow.dev building-a-flow, sub-flows, jsoncanvas.org spec 1.0, xyflow releases [직접] |
| tldraw SDK 를 가져다 쓰기 | 기본 라이선스는 운영 환경 사용을 금한다 | tldraw LICENSE.md "Not to use the Software in Production Environments." [직접] |
| Yjs 같은 CRDT | 실시간 협업이 목표가 아니다. BlockSuite 는 협업 편집기 도구라서 Yjs 를 쓴다 | BlockSuite README [직접] |
| 지금 바로 화면 밖 카드 숨기기 | 성능 문제를 보여 주는 측정이나 기록이 없다 | tldraw culling 문서에 문턱 수치 없음 [직접], 저장소에 기록 없음 |
| SvelteKit | 라우팅이 없다. Tauri 는 SvelteKit 에 정적 어댑터와 `ssr = false`를 요구한다 | v2.tauri.app sveltekit [직접] |
| Excalidraw 처럼 바깥 변경을 되돌리기에서 빼기 | 에이전트가 쓴 것을 Ctrl+Z 로 물리는 것이 README 의 약속이다. 바깥 변경도 기록하면 히스토리가 한 줄이라 문서 참조만 쌓아도 된다 | `README.md:10`, Excalidraw `captureUpdate.ts` [직접] |

## 메모와 문서에서 바로잡은 것

1. internal.md 3-3 이 보존 약속의 근거로 든 주석은 `format.ts:44-47`이 아니라 `model.ts:44-47`에 있다.
2. internal.md 1-2 의 11번: `render()` 183-191줄이 만지는 DOM id 는 9개다. 약 26개는 `renderPanel`, `renderCtx`, `renderPlayer`까지 합친 수다.
3. `snap` 14곳은 명령 함수 안 8곳, 입력 처리기 안 5곳, `setDoc` 1곳이다. 설계 문서를 고쳤다.
4. tldraw store 설명 원문은 "reactive client-side database, persistence, and migrations"다.
5. Svelte 문서는 E2E 도구로 Playwright 를 권하지 않고 예시로 든다(Cypress, NightwatchJS 도 함께 든다).
6. 설계 문서의 "수백 장" 문턱은 출처가 없어 지웠다.

## 읽지 못한 것

- Excalidraw `mutateElement.ts`와 루트 `package.json`: 판정 에이전트가 다시 열지 못해 수집 메모의 [직접]을 따랐다.
- Excalidraw 의 정적·상호작용 캔버스 분리와 `actions/` 구조, BlockSuite 하위 패키지의 의존 방향.
- tldraw 의 `mergeRemoteChanges` 원문, 스키마 마이그레이션 구조, Vitest DOM 환경.
- @xyflow/system 각 폴더 안의 코드, Svelte Flow 의 접근성·성능 문서 원문([검색]만), xyflow 릴리스 연도.

## 저장소에서 본 것 (이번 목표 밖, 메모로 남길 것)

- `cleanName`이 Windows 예약 이름(CON, NUL 등)과 끝 점·끝 공백을 다루지 않는다(`vault.ts:38-46`). 데스크톱에서 그런 이름으로 저장하면 실패할 수 있다. 실행해 보지 않았다.
- 데스크톱 `rename`은 대소문자만 바뀐 이름을 따로 처리하지 않는다(`desktop.ts:29-31`). 브라우저 구현은 처리한다(`browser.ts:61-64`).
- `anchors`와 `sides`가 같은 문턱 `W+20`을 따로 구현한다(`model.ts:114-127`). 하나만 고치면 화면 화살표와 파일의 `fromSide`/`toSide`가 어긋난다.

## 항목으로 만든 것

사용자가 후보 다섯 개를 둘로 합쳤다. 후보 1·2 는 `001-test-core-e2e.md`, 후보 3·4·5 는 `002-ui-svelte-migration.md`다.
