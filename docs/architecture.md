# 구조

이 문서는 Thoughtline 코드를 어떤 층으로 나누고 왜 그렇게 나누는지 설명한다.

근거로 쓴 조사는 `docs/backlog/references/2026-12-10-canvas-architecture.md`에 있다. 그 보고서가 tldraw, Excalidraw, xyflow(Svelte Flow), BlockSuite, JSON Canvas 스펙, Svelte 5와 Tauri 2 공식 문서를 읽은 기록이다.

## 참고한 프로젝트에서 가져온 원칙

1. 문서 모델은 화면 프레임워크를 모른다. tldraw의 `@tldraw/store`와 `@tldraw/state`는 React에 의존하지 않고, React 연결은 `@tldraw/state-react`로 따로 둔다. Excalidraw의 `Scene`은 React를 import하지 않고 `onUpdate` 구독만 내놓는다.
2. 문서를 바꾸는 길은 명령 하나다. 명령 하나가 되돌리기 한 단계다. tldraw는 표시(mark) 사이의 변경을 한 단계로 되돌리고, 여러 변경을 `editor.run`으로 묶는다.
3. 상호작용 계산은 프레임워크와 떼어 둔다. xyflow는 패닝, 줌, 드래그, 연결 핸들을 `@xyflow/system`에 두고, React, Svelte, Vue 바인딩이 그것을 함께 쓴다.
4. 그리기는 상태를 읽기만 한다. tldraw는 셰이프 위치를 CSS transform으로 쓰고, 셰이프 내용은 내용이 바뀔 때만 다시 그린다.
5. 핵심 로직은 화면 없이 테스트한다. tldraw의 `TestEditor`는 DOM 그림 대신 에디터 상태와 카메라 값을 단언하고, 글자 측정을 근사값으로 바꿔 결과를 결정적으로 만든다.

## 층과 의존 방향

화살표는 "왼쪽이 오른쪽을 import한다"는 뜻이다.

```mermaid
flowchart LR
  main["main.ts"] --> app
  main --> platform
  app["app/<br>Svelte 5 화면"] --> canvas
  app --> session
  app --> core
  app --> i18n["i18n/"]
  canvas["canvas/<br>카메라, 포인터, 키 계산"] --> core
  session["session/<br>지도 열기, 저장, 바깥 변경"] --> core
  platform["platform/<br>FolderFS 구현"] --> core["core/<br>문서, 명령, 되돌리기, 파일 형식"]
```

- `core`는 아무것도 import하지 않는다. DOM, Svelte, Tauri를 모른다.
- `session`과 `canvas`도 DOM을 쓰지 않는다. `session`은 `FolderFS` 인터페이스만 안다.
- `.svelte` 파일과 룬(`$state`)은 `app` 안에만 있다.
- `platform`의 구현은 `main.ts`가 `App`에 넘긴다. `app`은 `shell.svelte.ts`의 `Platform` 인터페이스만 안다.

`src/layers.test.ts`가 이 규칙을 검사한다. 층을 더하거나 방향을 바꾸면 그 파일의 표도 고친다.

```
src/
  core/
    model.ts          Doc과 그 부품(Section, Thought, Link). 만든 뒤에는 바꾸지 않는다
    geometry.ts       주제 상자, 선의 양끝과 방향, 빈자리 찾기. 카드 높이는 인자로 받는다
    commands.ts       사람이 지도에 하는 일. (doc, 인자) => doc 순수 함수
    store.ts          DocStore: 지금 문서, 되돌리기 기록, 구독
    format.ts         .canvas 파일 읽기와 쓰기
    merge.ts          세 갈래 병합
    folder.ts, vault.ts, sample.ts, agents-template.md
  session/session.ts  폴더 열기, 지도 열기, 저장 예약, 감시, 병합
  canvas/             camera.ts(좌표 바꾸기, 맞추기, 따라가기), gestures.ts(누르기, 끌기, 두 손가락), keymap.ts(키를 할 일로)
  platform/           브라우저, 데스크톱, 메모리의 FolderFS
  i18n/               화면 글자
  app/
    shell.svelte.ts   Shell: 열린 폴더와 지도, 팝업, 알림. Session과 Editor를 잇는다
    editor.svelte.ts  Editor: 선택, 적기, 끌기, 카메라, 재생
    *.svelte          화면
  main.ts             App을 붙인다
```

## 상태와 주인

상태마다 주인을 하나 둔다. tldraw는 record를 document(저장하고 동기화), session(이 화면에만), presence 범위로 나눈다. Thoughtline도 같은 기준으로 나눈다.

| 상태 | 주인 | 저장 |
| --- | --- | --- |
| 지도 문서(주제, 생각, 잇기, 순서) | `core/store.ts`의 `DocStore` | 파일에 쓴다 |
| 되돌리기 기록 | `DocStore` | 쓰지 않는다 |
| 열린 폴더와 지도, 디스크에 있는 문서(`base`), 마지막으로 읽거나 쓴 글, 미뤄 둔 바깥 변경 | `session/session.ts`의 `Session` | 쓰지 않는다 |
| 선택, 적거나 끄는 중인 것, 카메라, 재생 위치, 잰 카드 높이 | `app/editor.svelte.ts`의 `Editor` | 쓰지 않는다 |
| 열린 팝업, 알림, 폴더를 물을지 | `app/shell.svelte.ts`의 `Shell` | 쓰지 않는다 |

- 문서는 바꾸지 않는 값이다. 명령은 새 문서를 돌려주고, 바뀌지 않은 주제와 생각 객체는 그대로 공유한다. 바뀐 것이 없으면 받은 문서를 그대로 돌려준다.
- 적거나 끄는 중인 것은 문서가 아니다. `Editor.preview`가 "끝나면 이렇게 될 문서"를 들고, 화면은 `preview`가 있으면 그것을 그린다. 끝날 때 `DocStore.apply`를 한 번 부른다. 그래서 명령 하나, 끌기 한 번, 카드 하나 적기가 되돌리기 한 단계가 되고, 빈 카드나 끌다 만 위치는 파일에 쓰이지 않는다.
- 잰 카드 높이는 화면의 상태다. `serializeCanvas`와 기하 함수는 높이를 인자로 받는다.

## 사람이 고칠 때

1. 사람이 카드를 고르고 <kbd>Tab</kbd>을 누른다.
2. `canvas/keymap.ts`가 키를 할 일 `add`로 바꾸고, `App`이 `Editor.addToSelected`를 부른다.
3. `Editor`가 `addNext` 명령으로 만든 새 문서를 `preview`에 두고 글 칸을 연다.
4. 사람이 적기를 끝내면 `DocStore.apply`가 새 문서를 되돌리기 한 단계로 남긴다. 변경의 출처는 `person`이다.
5. `Editor`가 구독으로 새 문서를 받아 `$state.raw`에 넣는다. Svelte가 바뀐 카드만 다시 그린다.
6. `Session`이 저장을 예약하고, 300ms 뒤 `serializeCanvas` 결과를 `FolderFS.write`로 쓴다. 쓰기 직전에 파일을 다시 읽어, 감시가 아직 알리지 않은 바깥 변경이 있으면 먼저 합친다. 빈 파일은 쓰다 만 것으로 보고 합치지 않는다. 저장, 다시 읽기, 지도 열기, 이름 바꾸기는 한 번에 하나씩 한다.

옆 패널의 글과 메모는 글자를 칠 때마다 문서에 넣어 저장한다. `apply`에 같은 `undoGroup`을 넘기면 앞 단계에 합쳐지므로, 한 칸에 이어 적은 것은 한 번에 되돌려진다.

## 바깥에서 파일이 바뀔 때

1. 에이전트가 `.canvas` 파일을 쓴다.
2. `FolderFS.watch`가 바뀐 파일 이름을 알린다.
3. `Session`이 파일을 읽어 `parseCanvas`로 풀고, `merge(base, 지금 문서, 디스크 문서)`로 합친다.
4. 사람이 적거나 끌거나 재생하는 중이면(`Screen.isBusy`) 끝날 때까지 미룬다.
5. `DocStore.apply`가 결과를 출처 `outside`로 넣는다. `Session`이 사건 `outside`로 새 카드의 id를 알리고, `Editor`가 그 카드를 잠깐 빛낸다.

tldraw와 Excalidraw는 다른 사람이 보낸 변경을 되돌리기 기록에 넣지 않는다. Excalidraw는 이런 변경을 `CaptureUpdateAction.NEVER`로 넣고, 로컬 undo는 내 변경의 역방향 차이만 최신 상태 위에 적용한다. Thoughtline은 바깥 변경도 한 단계로 남긴다. 에이전트가 쓴 것을 사람이 <kbd>Ctrl</kbd>+<kbd>Z</kbd>로 물리는 것이 README가 약속한 기능이기 때문이다. 바깥 변경도 기록하면 히스토리가 한 줄로 이어지므로, 차이(delta) 대신 문서 참조를 쌓아도 된다.

## 그리기

- `Editor`는 문서를 `$state.raw`로 둔다. Svelte 문서에 따르면 `$state`는 배열의 모든 속성을 깊게 프록시하고, `$state.raw`는 다시 넣을 때만 반응해 큰 배열에 빠르다. Svelte Flow도 노드 배열을 `$state.raw`로 둔다.
- 카드, 주제, 선은 id를 키로 둔 `{#each}` 블록으로 그린다. 위치는 `style:transform` 하나로 쓴다.
- 적는 글 칸(`TextField.svelte`)은 적을 때마다 새로 만든다. 브라우저가 contenteditable 안의 DOM을 바꾸어도 Svelte가 그리는 글과 만나지 않는다. 커서를 두는 일과 카드 높이를 재는 일은 `{@attach}`가 한다.
- 포인터 이벤트는 `Canvas.svelte`가 받아 `canvas/gestures.ts`에 넘기고, `Gestures`가 `Editor`의 `press`, `tap`, `drag`, `drop`, `pinch`를 부른다.
- 화면 밖 카드 숨기기(culling)는 하지 않는다. 카드 300장에서 끌기가 화면 주사율을 따라가기 때문이다(`docs/done/002-ui-svelte-migration.md`). 더 많은 카드에서 느려지면 더한다. tldraw는 숨길 셰이프를 DOM에 남긴 채 `display: none`으로 둔다.

## 테스트

- 러너는 Vitest다. Svelte 문서가 Vite 프로젝트에 권하고, tldraw와 Excalidraw도 쓴다.
- 테스트 파일은 소스 옆에 `*.test.ts`로 둔다. 룬을 쓰는 테스트는 `*.svelte.test.ts`로 두고 happy-dom에서 돌린다.
- core 테스트는 id 생성기와 카드 높이를 주입해 결과를 결정적으로 만든다.
- 파일 형식은 왕복으로 확인한다. `parseCanvas`, `serializeCanvas`, 다시 `parseCanvas`를 거쳐도 문서, 모르는 노드, 모르는 엣지, 모르는 필드가 같아야 한다. JSON Canvas 1.0 스펙은 모르는 필드를 어떻게 다룰지 정하지 않는다. 그래서 보존 규칙은 Thoughtline이 정하고 테스트로 고정한다.
- `FolderFS` 약속(없는 파일은 `null`, 쓴 파일은 목록에 보임, 이름을 바꾸면 옛 이름은 `null`)은 같은 테스트 묶음을 `MemoryFolder`와 가짜 핸들을 넣은 `BrowserFolder`에 돌려 확인한다.
- 화면 흐름은 Playwright로 웹 빌드를 띄워 확인한다. xyflow 저장소에도 `tests/playwright`가 있다. 선택자는 DOM id 대신 역할과 화면 글자로 잡는다. 카드는 `article`, 주제는 `group`이다.
- Tauri 파일 접근과 감시는 자동 테스트 밖이다. 릴리스 전에 데스크톱 앱에서 손으로 확인한다.

## 정한 것

| 정한 것 | 이유 | 틀렸을 때 비용 |
| --- | --- | --- |
| 캔버스를 직접 만들고 Svelte Flow는 쓰지 않는다 | Svelte Flow는 `bind:nodes`로 컴포넌트가 노드 배열을 직접 바꾼다. 문서의 주인을 `DocStore` 하나로 두려면 그 변경을 다시 명령으로 바꾸는 층이 필요하다. 또 그룹 안 노드를 부모 기준 상대 좌표로 두는데, JSON Canvas에는 부모 필드가 없고 소속을 좌표로만 정한다. `@xyflow/system` 1.0과 `@xyflow/svelte` 2.0이 막 나와 API가 바뀌는 중이다 | 미니맵, 키보드 접근성 같은 기능을 직접 만든다. core가 화면과 떨어져 있으니 나중에 바꿔 끼울 수 있다 |
| tldraw SDK는 구조만 참고한다 | tldraw License는 운영 환경 사용에 라이선스 키를 요구한다 | 없다 |
| SvelteKit 없이 Vite와 Svelte만 쓴다 | 화면이 하나이고 라우팅이 없다. Tauri는 SvelteKit을 쓸 때 정적 어댑터와 `ssr = false`를 요구한다 | 라우팅이 필요해지면 SvelteKit으로 옮긴다 |
| 실시간 협업용 CRDT(Yjs)를 쓰지 않는다 | 파일이 원본이고, 바깥 변경은 세 갈래 병합으로 합친다. BlockSuite는 실시간 협업 때문에 Yjs를 쓴다 | 여러 사람이 동시에 같은 지도를 고치게 되면 문서 모델을 다시 짠다 |
| 바깥 변경도 되돌리기 기록에 넣는다 | README가 약속한 기능이다 | 실시간 협업을 넣으면 Excalidraw처럼 바깥 변경을 기록에서 빼고 차이 기반 undo로 바꾼다 |
