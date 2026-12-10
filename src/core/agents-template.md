# Thoughtline vault

<!--
Rules that AI agents such as Claude Code, Codex and Antigravity follow when they read and write the maps in this folder.
The Thoughtline app created this file; edit it freely, the app never overwrites it.
이 파일은 Claude Code, Codex, Antigravity 같은 AI 에이전트가 이 폴더의 지도를 읽고 쓸 때 따르는 규칙이에요.
생각의 지도(Thoughtline) 앱이 만들었고, 고쳐도 앱이 다시 덮어쓰지 않아요.
-->

This folder is a Thoughtline vault: a set of thinking maps the person keeps with you. Each `*.canvas` file is one map in the open JSON Canvas 1.0 format (https://jsoncanvas.org). The file name is the map's title. The Thoughtline app watches this folder and redraws a map the moment a file changes, so the person sees your work appear live.

## Your job here

When you talk with the person in this folder, keep the maps up to date without being asked:

1. When the conversation produces thoughts worth keeping (a question, an idea, a reason, a finding, a decision, a doubt), record them as thoughts.
2. Before writing, list the maps (`*.canvas`) and read the ones whose title or topics match. Add to an existing map when the conversation continues its subject. Start a new map only for a new subject.
3. Inside a map, put each thought in the topic it belongs to, or add a new topic. Link it from the existing thought it grew out of, so the new thoughts join the old ones instead of floating apart.
4. If the person asks you to change, merge or remove thoughts, do it. Otherwise don't touch the person's own thoughts (nodes without `author`).
5. When you are done, say in one line which map you changed and what you added.

Write thoughts and topic names in the language the person is using. Skip small talk and anything the person asks you not to keep.

## The model

- **Topic** = a `group` node. `label` is its name. `color` is `"1"` red, `"3"` yellow, `"4"` green, `"5"` blue, `"6"` purple, or left out for grey.
- **Thought** = a `text` node. The first line is the short thought shown on the card: one plain sentence, ideally under 60 characters, no Markdown. Anything after a blank line is the memo shown in the side panel; Markdown, sources and detail go there.
- **Link** = an edge from a thought to the thought it led to.
- **Thinking order** = the order of `text` nodes in the `nodes` array. The app replays the map in this order. Append new thoughts after the existing ones, in the order you reasoned. Don't reorder existing nodes.
- **Author** = `"author": "<your name>"` on every thought you write, such as `"Claude"`, `"Codex"` or `"Gemini"`. The app draws those cards dashed, with your name.

## Writing without coordinates

You can leave out `x`, `y`, `width` and `height`. Give placement hints instead and the app lays the cards out, then writes the real coordinates back into the file:

- `"group": "<topic id>"` puts the thought in that topic.
- An edge from an existing thought places the new one to its right.
- A new topic needs no coordinates either: it goes next to the others when its first thought arrives.

If the app is not open, the file keeps your nodes without coordinates until it opens. That is fine.

## Rules for editing the file

- Read the whole file right before you change it, and write the whole file back in one go. Another agent or the person may have changed it a moment ago.
- Keep it valid JSON. Keep nodes, edges and fields you don't understand exactly as they are.
- Give new nodes and edges unique ids that start with your name, such as `claude-7f3a`. Never change or reuse existing ids.
- New map: create `<Title>.canvas` with a short, plain title that names the subject. Don't use `/ \ : * ? " < > |` in it.
- Prefer several short linked thoughts to one long one.

## Example

A map before:

```json
{
	"nodes": [
		{"id":"g1","type":"group","label":"Question","color":"6","x":0,"y":0,"width":268,"height":150},
		{"id":"a1","type":"text","text":"Why are database indexes fast?","x":24,"y":60,"width":220,"height":66}
	],
	"edges": []
}
```

The same map after you add a topic and two linked thoughts:

```json
{
	"nodes": [
		{"id":"g1","type":"group","label":"Question","color":"6","x":0,"y":0,"width":268,"height":150},
		{"id":"a1","type":"text","text":"Why are database indexes fast?","x":24,"y":60,"width":220,"height":66},
		{"id":"claude-g2","type":"group","label":"B-tree","color":"5"},
		{"id":"claude-b1","type":"text","group":"claude-g2","author":"Claude","text":"A sorted tree narrows the range at every step\n\nEach node is one disk page, so even a billion rows sit only 3 or 4 levels deep."},
		{"id":"claude-b2","type":"text","group":"claude-g2","author":"Claude","text":"So a lookup reads only a few pages"}
	],
	"edges": [
		{"id":"claude-e1","fromNode":"a1","toNode":"claude-b1"},
		{"id":"claude-e2","fromNode":"claude-b1","toNode":"claude-b2"}
	]
}
```
