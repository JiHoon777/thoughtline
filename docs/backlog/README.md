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
| `ui` | 화면: `src/app`, `index.html` |
| `infra` | 빌드, CI, 릴리스, 데스크톱 껍데기(`src-tauri`) |

## 아직 항목으로 만들지 않은 메모

- 지도 이름 정리(`cleanName`, `src/core/vault.ts:38-46`)가 Windows 예약 이름(CON, NUL 등)과 끝 점, 끝 공백을 다루지 않는다. 데스크톱에서 그런 이름으로 저장하면 실패할 수 있다. 실행해 보지 않았다.
- `anchors`와 `sides`(`src/core/geometry.ts`)가 같은 문턱 `W+20`을 따로 구현한다. 하나만 고치면 화면의 선 방향과 파일의 `fromSide`, `toSide`가 어긋난다.
- 001 에서 본 것(고치지 않음). "돌려 봤다"가 없는 것은 코드로만 확인했다.
  - 파일을 읽을 때 id 가 없는 노드에 붙이는 id 가 파일의 다른 id 와 겹치는지 보지 않는다(`src/core/format.ts`). 기본 `uid`로는 사실상 겹치지 않는다. 사람이 만드는 것은 002 의 명령이 겹침을 본다. 돌려 봤다.
  - 파일 맨 위의 `nodes`, `edges` 밖 키는 저장하면 사라진다.
  - Esc 로 적기를 끝내면 그 카드가 고른 채로 남아 옆 패널이 열린다. 돌려 봤다.
  - 카드의 `card.next`·`card.side` 손잡이는 `tabindex=-1`이라 키보드로 닿지 않는다. Tab·Enter 단축키가 같은 일을 한다.
  - 지도 파일이 바깥에서 지워지거나 이름이 바뀐 것을 알아채기 전에 저장하면 옛 이름으로 다시 만들어진다(`src/session/session.ts`의 `save`). 코드로만 확인했다.
  - 저장이 실패하면 다음에 고치거나 앱을 닫을 때까지 다시 시도하지 않는다(`src/session/session.ts`의 `save`). 코드로만 확인했다.
- 002 의 리뷰에서 전부터 있던 문제가 약 30건 나왔다(글을 잃는 것, 데스크톱 앱 권한, 휴대폰과 키보드). 목록은 `docs/done/002-ui-svelte-migration.md`의 "리뷰"에 있다.
- GitHub 의 `ubuntu-22.04` 러너가 2027-04-17 에 없어진다([runner-images#14254](https://github.com/actions/runner-images/issues/14254)). 그 전 3~4월에는 일부러 실패시키는 날이 네 번 있다. `ci.yml`과 `release.yml`이 쓴다. Linux 설치 파일이 요구하는 glibc 가 올라가므로 데스크톱을 같이 확인해야 한다.
