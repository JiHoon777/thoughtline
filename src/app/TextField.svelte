<script lang="ts">
  // The text being written on a card or a topic. It is made anew for each writing, so what
  // the browser does to the text inside never meets what Svelte draws there.

  import type { Editor } from './editor.svelte';

  let { editor, class: kind, text, placeholder }: { editor: Editor; class: string; text: string; placeholder: string } = $props();

  function takeCaret(el: HTMLElement) {
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true'; // a browser that does not know plaintext-only
    el.focus({ preventScroll: true }); // the camera brings it into view
    const end = document.createRange(), selection = getSelection()!;
    end.selectNodeContents(el);
    end.collapse(false);
    selection.removeAllRanges();
    selection.addRange(end);
  }

  // Switching to another window takes the focus too, but the writing goes on when the person is back.
  // Going away because the writing ended takes it as well.
  function onblur(e: FocusEvent & { currentTarget: HTMLElement }) {
    const el = e.currentTarget;
    setTimeout(() => {
      if (el.isConnected && document.activeElement !== el) editor.finish();
    });
  }
</script>

<div
  class={kind}
  role="textbox"
  tabindex="0"
  aria-label={placeholder}
  aria-multiline={kind === 'tx'}
  contenteditable="plaintext-only"
  data-ph={placeholder}
  oninput={(e) => editor.typed(e.currentTarget.innerText)}
  {onblur}
  {@attach takeCaret}
>{text}</div>
