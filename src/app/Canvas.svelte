<script lang="ts">
  import type { Target } from '../canvas/gestures';
  import CardView from './CardView.svelte';
  import Links from './Links.svelte';
  import TopicView from './TopicView.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor }: { editor: Editor } = $props();

  const RESIZED_AFTER_MS = 150;
  const GRID_PX = 22, LINE_PX = 24;

  let stage: HTMLElement;
  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const grid = $derived(GRID_PX * editor.cam.z * (editor.far ? 2 : 1));

  function at(e: MouseEvent) {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function targetOf(el: Element): Target {
    if (el.closest('[contenteditable]')) return { k: 'text' };
    const card = el.closest<HTMLElement>('.card')?.dataset.id, handle = el.closest<HTMLElement>('.qa')?.dataset.mode;
    if (card && handle) return { k: 'handle', id: card, mode: handle as 'next' | 'beside' };
    if (card) return { k: 'card', id: card };
    const topic = el.closest('.st')?.closest<HTMLElement>('.sec')?.dataset.id;
    if (topic) return { k: 'topic', id: topic };
    const link = el.closest<SVGElement>('.hit')?.dataset.id;
    return link ? { k: 'link', id: link } : { k: 'blank' };
  }

  function onpointerdown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    editor.gestures.down(e.pointerId, at(e), targetOf(e.target as Element));
  }

  function onwheel(e: WheelEvent) {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) return editor.wheel(at(e), 0, e.deltaY, true);
    const k = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE_PX : 1;
    if (e.shiftKey) editor.wheel(at(e), (e.deltaX || e.deltaY) * k, 0, false);
    else editor.wheel(at(e), e.deltaX * k, e.deltaY * k, false);
  }

  function onresize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => editor.resized(), RESIZED_AFTER_MS);
  }
</script>

<svelte:window
  onpointermove={(e) => editor.gestures.move(e.pointerId, at(e))}
  onpointerup={(e) => editor.gestures.up(e.pointerId, at(e), performance.now())}
  onpointercancel={(e) => editor.gestures.cancel(e.pointerId)}
  {onresize}
/>

<div
  id="stage"
  role="application"
  aria-label={t('stage.aria')}
  class={{ ro: editor.readOnly, playing: editor.replay, far: editor.far, glide: editor.gliding, panning: editor.dragging === 'view' }}
  style:background-size="{grid}px {grid}px"
  style:background-position="{editor.cam.x}px {editor.cam.y}px"
  bind:this={stage}
  bind:clientWidth={editor.width}
  bind:clientHeight={editor.height}
  {onpointerdown}
  {onwheel}
>
  <div id="world" style:transform="translate({editor.cam.x}px,{editor.cam.y}px) scale({editor.cam.z})" style:--z={editor.cam.z}>
    <div id="secs">
      {#each editor.shown.sections as section (section.id)}<TopicView {editor} {section} />{/each}
    </div>
    <Links {editor} />
    <div id="cards">
      {#each editor.shown.thoughts as thought (thought.id)}<CardView {editor} {thought} />{/each}
    </div>
    <div id="labs">
      {#each editor.shown.sections as { id, title, c } (id)}
        {@const box = editor.boxes.get(id)!}
        <div class={['lab', `s${c}`, !editor.isReached(id) && 'gone']} style:transform="translate({box.x}px,{box.y}px)" style:width="{box.w}px" style:height="{box.h}px"><span>{title || t('topic.default')}</span></div>
      {/each}
    </div>
  </div>
</div>
