// The map a new vault starts with: a short tour of the app, in the person's language.

import { emptyDoc, type Doc } from './model';

type T = [key: string, text: string, x: number, y: number, note?: string, by?: string];
type Tour = { name: string; topics: [id: string, title: string, c: number, thoughts: T[]][] };

const TOURS: Record<'ko' | 'en', Tour> = {
  ko: {
    name: '처음 써 보기',
    topics: [
      ['how', '이렇게 써요', 1, [
        ['a', '주제 안에 생각을 하나씩 적어요', 0, 0],
        ['b', 'Tab은 이어지는 생각을 오른쪽에', 300, 0],
        ['c', 'Enter는 나란한 생각을 아래에', 300, 140],
        ['d', '카드를 누르면 메모와 앞뒤 생각이 열려요', 0, 140, '메모에는 근거, 예시, 링크처럼 카드에 다 못 적은 것을 적어요.'],
      ]],
      ['flow', '흐름 재생', 2, [
        ['e', '생각한 순서가 그대로 남아요', 680, 0],
        ['f', '흐름 재생으로 한 장씩 다시 따라가요', 980, 0, '← → 키로 넘기고 Space로 멈춰요.'],
      ]],
      ['files', '파일과 AI', 0, [
        ['g', '지도 하나가 .canvas 파일 하나예요', 0, 380, 'JSON Canvas 형식이라 Obsidian에서도 열려요.\n파일 이름이 곧 지도 이름이에요.'],
        ['h', '이 폴더에서 AI 에이전트와 이야기하면 지도에 생각을 적어 줘요', 300, 380, 'Claude Code, Codex, Antigravity는 폴더의 AGENTS.md를 읽고 그 규칙대로 적어요.\nClaude Code는 CLAUDE.md를 거쳐 같은 규칙을 읽어요.'],
        ['i', 'AI가 적은 생각은 점선 카드로 보여요', 600, 380, '파일이 바깥에서 바뀌면 바로 다시 그리고, 새로 생긴 카드를 잠깐 빛내요.', 'Claude'],
        ['j', '마음에 안 들면 Ctrl+Z로 되돌려요', 600, 530, undefined, 'Claude'],
      ]],
    ],
  },
  en: {
    name: 'Getting started',
    topics: [
      ['how', 'How it works', 1, [
        ['a', 'Write thoughts one by one inside a topic', 0, 0],
        ['b', 'Tab adds the next thought to the right', 300, 0],
        ['c', 'Enter adds a sibling thought below', 300, 140],
        ['d', 'Click a card to see its memo and neighbours', 0, 140, 'Use the memo for reasons, examples and links that don’t fit on the card.'],
      ]],
      ['flow', 'Replay', 2, [
        ['e', 'The order you thought in is kept', 680, 0],
        ['f', 'Replay walks through it card by card', 980, 0, 'Use ← → to step and Space to pause.'],
      ]],
      ['files', 'Files and AI', 0, [
        ['g', 'Each map is one .canvas file', 0, 380, 'It is JSON Canvas, so Obsidian opens it too.\nThe file name is the map name.'],
        ['h', 'Talk with an AI agent in this folder and it writes thoughts into your maps', 300, 380, 'Claude Code, Codex and Antigravity read AGENTS.md in the folder and follow its rules.\nClaude Code reads the same rules through CLAUDE.md.'],
        ['i', 'Thoughts written by AI show as dashed cards', 600, 380, 'When a file changes outside the app, the map redraws at once and new cards glow for a moment.', 'Claude'],
        ['j', 'Don’t like it? Ctrl+Z undoes it', 600, 530, undefined, 'Claude'],
      ]],
    ],
  },
};
const LINKS = 'a>b b>c a>d b>e e>f d>g g>h h>i i>j';

export function sample(lang: 'ko' | 'en'): { name: string; doc: Doc } {
  const tour = TOURS[lang], m = emptyDoc();
  for (const [sid, title, c, ts] of tour.topics) {
    for (const [k, text, x, y, note, by] of ts)
      m.thoughts.push({ id: 'tour-' + k, sid, text, note: note ?? '', x, y, by: by ?? null, n: m.thoughts.length + 1 });
    m.sections.push({ id: sid, title, c, x: Math.min(...ts.map((t) => t[2])) - 24, y: Math.min(...ts.map((t) => t[3])) - 60 });
  }
  for (const p of LINKS.split(' ')) {
    const [a, b] = p.split('>');
    m.links.push({ id: `tour-${a}${b}`, from: 'tour-' + a, to: 'tour-' + b });
  }
  m.seq = m.thoughts.length;
  return { name: tour.name, doc: m };
}
