<script lang="ts">
  type Props = {
    /** text: one line · block: free box · circle · row: avatar + 2 lines · stat: StatCard body */
    variant?: 'text' | 'block' | 'circle' | 'row' | 'stat';
    width?: string | number;
    height?: string | number;
    lines?: number; // text only
  };
  let { variant = 'text', width, height, lines = 1 }: Props = $props();
  const px = (v?: string | number) => (typeof v === 'number' ? `${v}px` : v);
</script>

<!-- Decorative. Put aria-busy="true" on the loading region, not here. -->
{#if variant === 'row'}
  <div class="row" aria-hidden="true"><span class="sk circle" style="width:40px;height:40px"></span>
    <div class="col"><span class="sk"></span><span class="sk" style="width:60%"></span></div></div>
{:else if variant === 'stat'}
  <div class="col" aria-hidden="true"><span class="sk" style="width:60%;height:28px"></span><span class="sk" style="width:40%"></span></div>
{:else if variant === 'text'}
  <div class="col" aria-hidden="true">
    {#each Array(lines) as _, i}<span class="sk" style="width:{i === lines - 1 && lines > 1 ? '60%' : (px(width) ?? '100%')}"></span>{/each}
  </div>
{:else}
  <span class="sk" class:circle={variant === 'circle'} style="display:block;width:{px(width) ?? '100%'};height:{px(height) ?? '16px'}" aria-hidden="true"></span>
{/if}

<style>
  .sk { display: block; height: 14px; border-radius: 8px; background: linear-gradient(90deg, var(--color-neutral-100), var(--color-neutral-50), var(--color-neutral-100)); background-size: 200% 100%; animation: shimmer var(--duration-loop) linear infinite; }
  .circle { border-radius: 50%; }
  .row { display: flex; gap: 12px; align-items: center; } .col { display: flex; flex-direction: column; gap: 8px; flex: 1; }
  @keyframes shimmer { to { background-position: -200% 0; } }
  @media (prefers-reduced-motion: reduce) { .sk { animation: none; } }
</style>
