<script lang="ts" module>
  const PATHS = {
    again: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5',
    arrow: 'M4 12h16M14 6l6 6-6 6',
    check: 'm5 12 5 5 9-10',
    close: 'M6 6l12 12M18 6 6 18',
    cut: 'M4 12h5M15 12h5M10 8l4 8',
    down: 'm6 9 6 6 6-6',
    fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    left: 'm15 18-6-6 6-6',
    minus: 'M5 12h14',
    note: 'M5 7h14M5 12h14M5 17h9',
    pause: 'M8.5 5v14M15.5 5v14',
    play: 'M8 5v14l11-7z',
    plus: 'M12 5v14M5 12h14',
    redo: 'm15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
    replay: 'M7 4.5v15l12-7.5z',
    right: 'm9 18 6-6-6-6',
    thought: 'M5.5 6.5h8A2.5 2.5 0 0 1 16 9v6a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15V9a2.5 2.5 0 0 1 2.5-2.5zM20 9v6M17 12h6',
    topic: 'M7 4h10a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zM7 9h6',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
    undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  };
</script>

<script lang="ts">
  let { name }: { name: keyof typeof PATHS } = $props();
</script>

<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
