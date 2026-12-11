<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { ordered, sectionOf, thoughtOf, type Thought } from '../core/model';
  import Icon from './Icon.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor, thought }: { editor: Editor; thought: Thought } = $props();

  const doc = $derived(editor.shown);
  const topic = $derived(sectionOf(doc, thought.sid));
  const place = $derived({ total: doc.thoughts.length, n: ordered(doc).indexOf(thought) + 1 });
  const found = (ids: string[]) => ids.map((id) => thoughtOf(doc, id)).filter((th) => !!th);
  const prev = $derived(found(doc.links.filter((l) => l.to === thought.id).map((l) => l.from)));
  const next = $derived(found(doc.links.filter((l) => l.from === thought.id).map((l) => l.to)));

  let step = {}; // what is typed until the person goes elsewhere is undone at once

  // As tall as its text. While the person types, what they typed stays even if the file changes.
  const holding = (text: string): Attachment<HTMLTextAreaElement> => (el) => {
    if (document.activeElement !== el) el.value = text;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  };
</script>

{#snippet chip(th: Thought)}
  <button class="dli" type="button" onclick={() => editor.jump(th.id)}><i class="s{editor.colorOf(th.sid)}"></i><span>{th.text || t('thought.empty')}</span></button>
{/snippet}

{#snippet field(name: 'text' | 'note', kind: string, label: string, placeholder?: string)}
  <textarea
    class={kind}
    rows="1"
    aria-label={label}
    {placeholder}
    onfocus={() => (step = {})}
    oninput={(e) => editor.writeDetail(thought.id, name, e.currentTarget.value, step)}
    {@attach holding(thought[name])}
  ></textarea>
{/snippet}

<aside id="panel" class="float" aria-label={t('panel.aria')}>
  <div class="ph">
    {#if topic}<span class="psec s{topic.c}"><i></i><span>{topic.title || t('topic.default')}</span></span>{/if}
    <span class="pno">{t('panel.count', place)}</span>
    <span class="sp"></span>
    <button class="ib sm" type="button" aria-label={t('panel.delete')} title={t('panel.deleteTip')} onclick={() => editor.remove()}><Icon name="trash" /></button>
    <button class="ib sm" type="button" aria-label={t('panel.close')} title={t('panel.closeTip')} onclick={() => editor.deselect()}><Icon name="close" /></button>
  </div>
  <div class="pbody">
    {@render field('text', 'ptx', t('panel.text'))}
    {#if thought.by}<div class="pby">{t('panel.by', { name: thought.by })}</div>{/if}
    {@render field('note', 'pnote', t('panel.note'), t('panel.notePh'))}
    <div class="pl">{t('panel.prev')}</div>
    <div class="rl">
      {#each prev as th (th.id)}{@render chip(th)}{:else}<div class="none">{t('panel.first')}</div>{/each}
    </div>
    <div class="pl">{t('panel.next')}</div>
    <div class="rl">
      {#each next as th (th.id)}{@render chip(th)}{/each}
      <button class="dli add" type="button" onclick={() => editor.addToSelected()}><Icon name="plus" />{t('panel.addNext')}</button>
    </div>
  </div>
</aside>
