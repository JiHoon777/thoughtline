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
- 데스크톱 `rename`(`src/platform/desktop.ts:29-31`)은 대소문자만 바뀐 이름을 따로 처리하지 않는다. 브라우저 구현(`src/platform/browser.ts:61-64`)은 처리한다.
- `anchors`와 `sides`(`src/core/model.ts:114-127`)가 같은 문턱 `W+20`을 따로 구현한다. 하나만 고치면 화면의 선 방향과 파일의 `fromSide`, `toSide`가 어긋난다.
