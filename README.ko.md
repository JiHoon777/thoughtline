# 생각의 지도 (Thoughtline)

[English](README.md) · **한국어**

주제별로 생각을 이어 가는 로컬 우선 캔버스예요. 지도 하나하나가 내가 고른 폴더 안의 [JSON Canvas](https://jsoncanvas.org) 파일이라서, 나와 Obsidian, Claude Code·Codex·Antigravity 같은 AI 에이전트가 같은 지도를 함께 고칠 수 있어요.

- **주제와 생각의 줄기.** 주제는 색 영역, 생각은 하나씩 이어지는 카드예요. <kbd>Tab</kbd>은 이어지는 생각, <kbd>Enter</kbd>는 아래에 나란한 생각을 만들어요.
- **생각한 순서가 남아요.** 흐름 재생으로 한 장씩 다시 따라가요.
- **데이터베이스가 아니라 파일.** 지도 하나가 `.canvas` 파일 하나예요. 파일 이름이 곧 지도 이름이고, Obsidian에서도 같은 파일이 열려요.
- **에이전트와 같이 생각하도록.** 앱이 폴더에 `AGENTS.md`를 넣어 둬요. 그 폴더에서 에이전트 세션을 열고 이야기하면, 에이전트가 기존 지도에 이어 붙이거나 새 지도를 만들고, 앱은 그걸 바로 다시 그려요. 에이전트가 적은 카드는 점선과 이름으로 보이고, 바깥에서 바뀐 것도 <kbd>Ctrl</kbd>+<kbd>Z</kbd>로 되돌려요.
- **데스크톱과 브라우저.** 데스크톱 앱(Windows, macOS, Linux)과 웹이 같은 코드로 돌아가요. Chrome·Edge에서는 웹에서도 진짜 폴더를 열고, 다른 브라우저는 브라우저 저장소에 지도를 둬요.

## 내려받기

설치 파일은 [Releases](https://github.com/JiHoon777/thoughtline/releases) 페이지에 있어요.

| 운영체제 | 파일 |
| --- | --- |
| Windows | `Thoughtline_<버전>_x64-setup.exe` (또는 `.msi`) |
| macOS (Apple 실리콘, Intel 공용) | `Thoughtline_<버전>_universal.dmg` |
| Linux | `.AppImage`, `.deb`, `.rpm` 중 하나 |

아직 코드 서명을 하지 않은 앱이라 처음 열 때 경고가 떠요.

- **Windows:** SmartScreen이 "Windows의 PC 보호" 창을 띄우면 **추가 정보**를 누르고 **실행**을 눌러요.
- **macOS:** Gatekeeper가 앱을 열지 않으면 **시스템 설정 → 개인정보 보호 및 보안**에서 **그래도 열기**를 눌러요. 앱이 손상됐다고 나오면 터미널에서 `xattr -cr /Applications/Thoughtline.app`을 한 번 실행해요.

## AI 에이전트와 같이 생각하기

1. 생각의 지도를 열어요. 지도 메뉴에서 다른 폴더를 고르지 않으면 `문서/Thoughtline` 폴더를 써요.
2. 그 폴더에서 에이전트를 시작해요.
   ```sh
   cd ~/Documents/Thoughtline
   claude        # 또는 codex
   ```
   Antigravity는 그 폴더를 작업 공간으로 열어요.
3. 평소처럼 이야기해요. 에이전트는 `AGENTS.md`를 읽고(Claude Code는 `CLAUDE.md`를 거쳐 읽어요), 남길 만한 생각을 적어서 이미 있는 생각에 이어 붙여요. 새 카드는 앱에서 잠깐 빛나며 나타나요.

여러 에이전트가 한 폴더에서 동시에 일해도 돼요. 쓰기 직전에 파일을 다시 읽고, id 앞에 자기 이름을 붙이고, 시키지 않으면 사람이 적은 생각은 건드리지 않아요. 앱에 아직 저장 안 된 변경이 있을 때 파일이 바뀌면 둘을 합치고, 같은 카드를 둘 다 고쳤으면 사람 쪽이 이겨요.

에이전트가 따르는 규칙은 [`src/core/agents-template.md`](src/core/agents-template.md)에 있어요. 앱은 이걸 폴더에 한 번만 복사해요. 에이전트가 적는 방식을 바꾸고 싶으면 폴더에 있는 사본을 고치면 되고, 앱이 다시 덮어쓰지 않아요.

## 파일 형식

JSON Canvas 1.0에 선택 필드 두 개를 더했어요.

| 생각의 지도 | JSON Canvas |
| --- | --- |
| 주제 | `group` 노드: `label`, `color` |
| 생각 | `text` 노드. 첫 문단이 카드, 빈 줄 뒤는 메모 |
| 잇기 | 텍스트 노드 사이의 edge |
| 생각한 순서 | `nodes` 안 텍스트 노드의 순서 |
| 적은 사람 | 텍스트 노드의 `author` (선택) |
| 주제 힌트 | 좌표 없는 텍스트 노드의 `group` (선택, 한 번 쓰고 지움) |

에이전트는 `x`, `y`, `width`, `height`를 빼고 적어도 돼요. 앱이 앞 생각 옆이나 주제 안에 카드를 놓고 좌표를 파일에 다시 써요. 파일·링크 노드처럼 앱이 쓰지 않는 노드와 필드는 그대로 남겨요. JSON이 깨진 파일은 덮어쓰지 않고, 무엇이 잘못됐는지 보여 주다가 파일이 고쳐지면 다시 열어요.

## 개발

Node 22.12 이상과 pnpm이 필요해요. 데스크톱 앱은 Rust와 [Tauri 준비물](https://tauri.app/start/prerequisites/)도 필요해요.

```sh
pnpm install
pnpm dev          # 웹: http://localhost:1420
pnpm tauri dev    # 데스크톱 앱
pnpm build        # 웹 빌드 (dist/)
pnpm test         # 단위 테스트
pnpm test:e2e     # 브라우저 테스트 (설치된 Google Chrome으로 돌려요)
pnpm tauri build  # 데스크톱 설치 파일
```

```
src/
  core/      모델, 지도를 고치는 명령, 되돌리기, JSON Canvas 읽기·쓰기, 병합, AGENTS.md 원본
  session/   지도 열기, 저장, 바깥 변경 따라가기
  canvas/    카메라, 손짓과 키 계산
  platform/  폴더 접근: desktop.ts (Tauri), browser.ts (File System Access API), memory.ts (브라우저 저장소)
  app/       화면(Svelte 5)과 스타일
  i18n/      한국어, 영어
  main.ts    앱을 화면에 붙임
e2e/         브라우저 테스트
src-tauri/   데스크톱 껍데기
```

`src/platform` 위의 코드는 모두 `src/core/folder.ts`의 `FolderFS` 인터페이스만 써서, 브라우저와 데스크톱 앱에서 같은 코드가 돌아가요. Tauri 코드는 데스크톱 앱 안에서만 불러와요.

언어를 더하려면 `src/i18n/en.ts`를 복사해 번역하고 `src/i18n/index.ts`의 `LANGS`에 넣어요.

## 라이선스

[MIT](LICENSE)
