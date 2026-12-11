---
name: thoughtline-screen-explainer
description: 생각의 지도(Thoughtline) 앱의 화면을 찍어 문제나 바뀐 자리에 표시 상자를 얹고, 건마다 쉬운 말로 설명한 아티팩트 페이지를 만든다. 이 저장소에서 "화면으로 설명해 줘", "스샷 찍어서 보여 줘", "이 항목(버그, PR)이 먼 말이야", "그림으로 정리해 줘", "바뀐 걸 화면으로 보여 줘" 같은 말을 하면 쓴다. 이 저장소에서는 개인 스킬 screen-explainer 대신 이 스킬을 쓴다.
---

# 생각의 지도 화면 설명 페이지

그림과 쉬운 말로 설명해, 읽는 사람이 앱을 열거나 코드를 보지 않아도 무슨 일인지 알게 한다.

- `scripts/app.mjs`: 앱을 빌드해 Chrome 으로 열고, 찍고, 표시 상자의 자리를 계산한다.
- `template.html`: 페이지 틀. 스타일은 고치지 않고 내용만 채운다. 틀에 없는 모양이 필요하면 `<style>`을 하나 더 둔다.
- `scripts/check.mjs`: 올리기 전에 페이지를 검사한다.

## 1. 담을 건 정하기

요청이 가리키는 것을 먼저 읽는다: 백로그 항목(`docs/backlog/`), 끝난 항목의 "리뷰"(`docs/done/`), PR, 지금 브랜치의 변경. 건마다 세 칸에 넣을 말을 적는다.

| 설명할 것 | 세 칸 |
| --- | --- |
| 고칠 문제 | 이렇게 하면 / 이렇게 돼요 / 고치면 |
| 바뀐 것 | 어디서 / 전 / 후 |
| 정할 것 | 어디서 / 왜 정해야 하는지 / 고를 것 |

**문제는 앱에서 직접 일으켜 본 뒤에 쓴다.** 항목에 적힌 설명이 실제보다 넓을 때가 있다. 예를 들어 "이름의 대소문자만 다른 지도를 덮는다"는 일으켜 보니 영어 화면에서만 생겼다. 누가 겪는지(누구나, 휴대폰에서, 영어 화면에서)도 이때 정해진다. 일으키지 못했거나 코드로만 본 것은 페이지 아래에 그렇게 적는다.

## 2. 찍기

폴더 `.claude/.local/artifacts/<이름>/`을 만든다. git 에 올라가지 않는 곳이다. 거기에 `shots.mjs`를 쓰고 저장소 루트에서 `node .claude/.local/artifacts/<이름>/shots.mjs`로 돌린다. Node 22.18 이상이 있어야 한다.

```js
import { shoot } from '../../../skills/thoughtline-screen-explainer/scripts/app.mjs';

const trip = {
  nodes: [
    { id: 's1', type: 'group', label: '제주 여행', x: -24, y: -64, width: 290, height: 268, color: '5' },
    { id: 'a', type: 'text', text: '비행기 표는 화요일에 사기', x: 0, y: 0, width: 240, height: 60 },
    { id: 'b', type: 'text', text: '숙소는 바다 가까운 곳으로', x: 0, y: 120, width: 240, height: 60 },
  ],
  edges: [{ id: 'e', fromNode: 'a', toNode: 'b' }],
};

await shoot(import.meta.dirname, async ({ open, shot }) => {
  const page = await open('phone', { '여름 휴가': trip });
  const flight = page.getByRole('article', { name: '비행기 표는 화요일에 사기' });
  await flight.tap();
  await shot(page, 'phone-a', { mark: { '고른 카드': flight }, pin: { '1': flight } });
});
```

- `open(기기, 지도, { lang, dark })`: 기기는 `'computer'`나 `'phone'`, `lang`은 `'ko'`(기본)나 `'en'`. 이름순으로 첫 지도가 열린다. 지도를 넘기지 않으면 앱의 예시 지도가 열린다. 열 때마다 빈 브라우저라서 사용자의 지도는 나오지 않는다.
- `shot(page, 이름, { mark, soft, pin, clip })`: `img/<이름>.png`를 찍고, 페이지에 붙여 넣을 것을 `figures.html`에 모은다. `mark`는 실선 상자, `soft`는 점선 상자(견주어 볼 자리), `pin`은 번호다. 값은 Playwright locator 나 `{ x, y, width, height }`. 화면 밖이면 오류로 알린다. 그림의 일부만 쓸 때는 `clip: { x, y, width, height }`.
- `saved(page, 지도 이름)`: 저장된 지도. 글이 정말 사라졌는지처럼 화면만으로 모르는 것을 확인할 때 쓴다.

앱의 것은 이렇게 찾는다. 카드는 `getByRole('article', { name: 글 })`, 주제는 `getByRole('group', { name: 이름 })`, 단추는 `getByRole('button', { name })`이고 이름은 `src/i18n/ko.ts`에 있다. 조작 방법의 예는 `e2e/flows.spec.ts`, 지도 파일의 형식은 `src/core/agents-template.md`를 본다.

지도는 건을 보여 주는 데 필요한 카드만, 누구나 아는 이야기(여행, 장보기)로 만든다. 카드가 다섯을 넘으면 글이 작아져 읽기 어렵다. 휴대폰 그림에서는 카드를 세로로 쌓는다.

**바뀐 것의 "전"**은 기준 브랜치의 소스를 풀어서 찍는다. `root`로 그 폴더를 넘긴다.

```bash
mkdir -p .claude/.local/before
git archive -o .claude/.local/before.tar origin/main
tar -xf .claude/.local/before.tar -C .claude/.local/before
```

```js
await shoot(import.meta.dirname, before, { root: '.claude/.local/before' });
await shoot(import.meta.dirname, after);
```

다 찍으면 `.claude/.local/before`와 `before.tar`를 지운다. 다음에 낡은 소스를 찍지 않기 위해서다.

**화면에 없는 것**(데스크톱 앱의 권한, 폴더 고르기)은 찍을 수 없다. 설정이나 코드를 보고 HTML 로 간단한 그림을 그린 다음, 그렸다고 페이지 아래에 적는다.

찍은 그림은 하나씩 열어 본다. 설명하려는 순간이 맞는지, 상자가 글자를 가리지 않는지 본다.

## 3. 쓰기

`template.html`을 같은 폴더의 `index.html`로 복사해 채운다. `figures.html`의 그림을 붙이고 `alt`를 쓴다. 컴퓨터 그림은 휴대폰에서 뭉개지지 않고 옆으로 밀리도록 이미 감싸져 있다.

글은 앱을 쓰는 사람의 말로 쓴다.

- 해요체, 짧은 문장. 파일 이름, 함수 이름, "CSP" 같은 말은 꼭 필요할 때만 뜻과 함께 쓴다.
- 앱의 것은 화면에 적힌 이름으로 부른다(카드, 주제, 지도, 「생각」 단추).
- 첫 문단에 결론을 쓴다. 건이 여럿이면 무엇부터 하면 좋은지, 이 사람이 실제로 겪을 만한 것이 무엇인지 알린다.
- 겪는 사람이 적거나 없으면 그렇다고 쓴다. 크게 들리게 쓰지 않는다.

## 4. 검사하고 올리기

```bash
node .claude/skills/thoughtline-screen-explainer/scripts/check.mjs .claude/.local/artifacts/<이름>
```

넘치는 폭, 안 뜨는 그림, 빠진 설명, 틀에 남은 `[…]`, 끊긴 번호 링크를 알려 준다. `check/`에 폭마다 찍은 그림도 열어 본다.

올릴 때는 `claude-artifacts`의 `publish_files`로 `index.html`과 `img/*.png`를 함께 올린다. 그 세션에서 처음이면 `guide`를 `intent: other`로 부르고 `pages`를 읽는다. 결과의 `slug`와 `url`을 `artifact.json`에 적는다. 다음에 고칠 때 같은 주소로 올리기 위해서다. 아티팩트 도구가 없는 세션이면 `index.html`의 경로를 알린다.

이 저장소는 공개돼 있다. 아티팩트 주소는 커밋, PR, 이슈에 적지 않는다.

## 5. 알리기

주소, 페이지가 무엇을 보여 주는지 한 문장, 직접 확인하지 못한 것이 있으면 그것. 지금은 사용자만 볼 수 있고 공유는 페이지 오른쪽 위에서 한다는 것.
