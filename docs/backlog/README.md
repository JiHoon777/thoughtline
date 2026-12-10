# 백로그

할 일을 항목 파일 하나로 적는다. 형식은 [Backlog.md](https://github.com/MrLesk/Backlog.md) 에이전트 지침을 따른다. `/backlog`가 항목을 만들고, `/start <번호>`가 구현해 끝낸다. 끝난 항목은 `docs/done/`으로 옮긴다.

## 규칙

| 부분 | 규칙 |
| --- | --- |
| 파일 이름 | `<번호>-<라벨>-<짧은-영어-이름>.md`. 번호는 세 자리이고 모든 브랜치를 통틀어 겹치지 않는다 |
| `title` | 할 일을 요약하는 짧은 제목 |
| Description | 목적과 배경. 구현 방법은 쓰지 않고, 이번에 빼는 것을 적는다 |
| Acceptance Criteria | 방법이 아니라 결과. 하나하나 명령, 화면, 수치로 확인할 수 있어야 한다 |
| 크기 | 한 번에 리뷰하고 머지할 만큼. 크면 나누고 순서를 `dependencies`에 적는다 |
| 의존성 | 번호가 더 작은 항목만 |
| Implementation Plan | 만들 때 비워 둔다. `/start`가 계획을 적는다 |

서베이 보고서와 근거 자료는 `references/`에 둔다. 새 항목은 `_template.md`를 복사해 쓴다.

## 라벨

| 라벨 | 쓰는 곳 |
| --- | --- |
| `test` | 테스트와 자동 확인 장치 |
| `core` | 화면 밖 로직: `src/core`, `src/session`, `src/canvas` |
| `ui` | 화면: `src/app`(옮기기 전에는 `src/ui`), `index.html`, 스타일 |
| `infra` | 빌드, CI, 릴리스, 데스크톱 껍데기(`src-tauri`) |

## 아직 항목으로 만들지 않은 메모

- 지도 이름 정리(`cleanName`, `src/core/vault.ts:38-46`)가 Windows 예약 이름(CON, NUL 등)과 끝 점, 끝 공백을 다루지 않는다. 데스크톱에서 그런 이름으로 저장하면 실패할 수 있다. 실행해 보지 않았다.
- 데스크톱 `rename`(`src/platform/desktop.ts:29-31`)은 대소문자만 바뀐 이름을 따로 처리하지 않는다. 브라우저 구현(`src/platform/browser.ts:62-65`)은 처리한다.
- `anchors`와 `sides`(`src/core/model.ts:114-127`)가 같은 문턱 `W+20`을 따로 구현한다. 하나만 고치면 화면의 선 방향과 파일의 `fromSide`, `toSide`가 어긋난다.
- 001 에서 본 것(고치지 않음). "돌려 봤다"가 없는 것은 코드로만 확인했다.
  - id 가 겹칠 때 text 노드가 먼저 나오고 같은 id 의 file·link 노드가 뒤에 오면, 둘 다 같은 id 로 남고 저장을 부르지 않는다. 엣지는 text 카드에 붙는다(`src/core/format.ts:94`). 돌려 봤다.
  - 새로 만든 id 가 파일의 다른 명시 id 와 겹치는지 보지 않는다(`src/core/format.ts:98`, `:146`). 기본 `uid`로는 사실상 겹치지 않지만, 002 에서 명령이 주입한 생성기로 id 를 만들기 전에 풀어야 한다. 돌려 봤다.
  - 파일 맨 위의 `nodes`, `edges` 밖 키는 저장하면 사라진다.
  - Esc 로 적기를 끝내면 그 카드가 고른 채로 남아 옆 패널이 열린다. 돌려 봤다.
  - 옆 패널을 닫아도 앞·뒤 생각 목록이 DOM 에 숨은 채 남는다. 돌려 봤다.
  - 카드의 `card.next`·`card.side` 손잡이는 `tabindex=-1`이라 키보드로 닿지 않는다. Tab·Enter 단축키가 같은 일을 한다.
  - `MemoryFolder.save()`가 이 탭의 스냅숏 전체를 쓴다. 다른 탭의 변경을 받기 전에 저장이 돌면 그 변경을 덮어쓴다(`src/platform/memory.ts:24-26`).
  - `MemoryFolder.watch`를 둘 이상 구독하면 두 번째 구독자는 바뀐 파일을 못 본다(`src/platform/memory.ts:47-53`). 지금 앱은 하나만 구독한다.
  - `BrowserFolder`에서 대소문자만 바꾸는 이름 바꾸기의 두 번째 이동이 실패하면 지도가 임시 이름(`.이름.canvas.xxxx`)으로 남아 목록에서 사라진다(`src/platform/browser.ts:62-65`, `src/core/vault.ts:7`).
  - `BrowserFolder.watch`를 멈춰도 이미 돌던 폴링이 한 번 더 `onChange`를 부른다(`src/platform/browser.ts:71-82`).
  - `e2e/`와 `playwright.config.ts`는 타입 검사를 받지 않는다(`tsconfig.json`의 `include`가 `src`뿐). 넣으려면 `@types/node`가 필요하다.
  - `pnpm test:e2e`가 `dist/`를 다시 빌드한다. CI 에서는 빌드가 두 번이고, 같은 폴더에서 `pnpm build`와 동시에 돌리면 서로 덮어쓴다.
