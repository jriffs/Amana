<script lang="ts">
  /** Current step dot pulses 100% ↔ 60% (Processing, 1.6 s loop). Static under reduced motion. */
  let { steps, current = 0 }: { steps: string[]; current?: number } = $props();
</script>

<ol class="steps" aria-label="Progress">
  {#each steps as label, i}
    <li aria-current={i === current ? 'step' : undefined} class={{ now: i === current }}>
      <span class={['dot', i === current && 'pulse']} aria-hidden="true"></span>{label}
    </li>
  {/each}
</ol>

<style>
  .steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; width: 100%; text-align: left; font-size: 14px; color: var(--text-secondary); }
  .now { color: var(--text-primary); }
  li { display: flex; align-items: center; gap: 12px; }
  .dot { width: 14px; height: 14px; border-radius: var(--radius-full); background: var(--color-neutral-300); flex: none; }
  .now .dot { background: var(--color-primary-600); }
  .pulse { animation: pulse var(--duration-loop) var(--ease) infinite; }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
  @media (prefers-reduced-motion: reduce) { .pulse { animation: none; } }
</style>
