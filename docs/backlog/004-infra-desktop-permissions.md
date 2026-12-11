---
id: '004'
title: 데스크톱 앱이 고른 지도 폴더만 다루게 하기
status: To Do
labels: [infra]
priority: medium
dependencies: []
created_date: 2026-12-11
updated_date: 2026-12-11
---

## Description

데스크톱 앱은 지도 폴더 하나만 쓴다. 그런데 권한 설정은 홈 폴더 전체를 읽고 쓰게 허락한다(`src-tauri/capabilities/default.json:21`). 허용하지 않은 스크립트를 막는 설정인 CSP 도 꺼져 있다(`src-tauri/tauri.conf.json:24`).

앱이 지금 다른 폴더를 건드리는 것은 아니다. 002 의 보안 리뷰에서 새 취약점도 나오지 않았다. 앞으로 취약점이 생겼을 때 지도 폴더 밖의 파일까지 피해를 보지 않게 미리 막는다.

알아 둘 것:

- 앱은 고른 폴더의 경로를 `localStorage`에 적어 두고 다음에 켤 때 그 폴더를 연다(`src/platform/desktop.ts:42-45`). 권한을 줄인 뒤에도 다시 켰을 때 그 폴더를 열 수 있어야 한다.
- 탐색기에서 폴더를 여는 권한도 홈 폴더 전체다(`src-tauri/capabilities/default.json:25`).

가정: Windows 에서 앱을 돌려 확인한다. Linux 는 CI 의 `cargo check`까지만 보고, macOS 는 확인하지 않는다.

빼는 것: 브라우저에서 여는 웹 버전의 CSP.

## Acceptance Criteria

<!-- AC:BEGIN -->

- [ ] #1 데스크톱 앱의 화면 코드에서 지도 폴더 밖의 파일(홈 폴더와 문서 폴더의 다른 파일)을 읽거나 쓰려고 하면 거절된다.
- [ ] #2 지도 폴더를 고르고, 지도를 열고 저장하고, 바깥 변경을 받고, 탐색기에서 폴더를 여는 일이 전과 같이 된다.
- [ ] #3 앱을 껐다 켜면 지난번에 고른 폴더가 다시 열린다. 홈 폴더 밖에 있는 폴더도 그렇다.
- [ ] #4 앱을 처음 켜면 지금처럼 문서 폴더 아래에 `Thoughtline` 폴더가 만들어지고 열린다.
- [ ] #5 데스크톱 앱에서 인라인 스크립트와 바깥 주소의 스크립트가 실행되지 않는다.
- [ ] #6 글꼴, 색, 지도 그리기가 전과 같고, 앱을 쓰는 동안 콘솔에 CSP 오류가 없다.

<!-- AC:END -->

## Definition of Done

<!-- DOD:BEGIN -->

- [ ] #1 CLAUDE.md 의 검증 명령과 `cargo check --manifest-path src-tauri/Cargo.toml` 통과
- [ ] #2 설치 파일로 만든 데스크톱 앱에서 확인함

<!-- DOD:END -->

## Implementation Plan

## Implementation Notes

## Final Summary
