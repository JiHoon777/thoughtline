# Thoughtline (생각의 지도)

주제별로 생각을 잇는 로컬 우선 캔버스다. 지도는 폴더 안의 JSON Canvas `.canvas` 파일이고, 같은 코드가 웹과 데스크톱(Tauri 2)에서 돈다. 구조와 파일 형식은 README.md 에 있다.

- 폴더 접근은 `src/core/folder.ts`의 `FolderFS`만 거친다. 플랫폼마다 다른 코드는 `src/platform/`에만 둔다. Tauri 코드는 동적 import 로 데스크톱에서만 불러온다.
- 화면 글자는 `src/i18n/`의 키로만 쓴다. 키를 더하거나 고치면 `ko.ts`와 `en.ts`를 같이 고친다.
- `src/core/agents-template.md`는 이 저장소가 아니라 사용자의 지도 폴더에 들어가는 에이전트 규칙이다. 파일 형식을 바꾸면 이 문서와 README 두 개의 형식 표를 같이 고친다.
- 커밋 작성자는 저장소 로컬 git 설정을 쓴다. 전역 설정은 건드리지 않는다.

## 작업 설정
- stack: frontend
- 기준 브랜치: main
- 검증 명령: `pnpm build && pnpm test` (타입 검사, 웹 빌드, 단위 테스트)
- `src-tauri/`를 고쳤으면 `cargo check --manifest-path src-tauri/Cargo.toml`도 돌린다
- 문서 언어: 한국어
- 아키텍처 문서: `docs/architecture.md`. 층이나 상태의 주인을 바꾸면 이 문서도 같이 고친다
