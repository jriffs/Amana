<!-- Success moment (Section 6): check strokes in over 300 ms. Static under reduced motion. -->
<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path class="check" d="M20 6 9 17l-5-5" />
</svg>

<style>
  .check { stroke-dasharray: 24; stroke-dashoffset: 0; animation: draw 300ms var(--ease) both; }
  @keyframes draw { from { stroke-dashoffset: 24; } to { stroke-dashoffset: 0; } }
  @media (prefers-reduced-motion: reduce) { .check { animation: none; } }
</style>
