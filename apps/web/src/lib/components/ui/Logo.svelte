<script lang="ts">
  /** Locked "Layer A" logo (LOGO-SPEC). Do not recolour, stretch or retype the wordmark.
   *  Use tone="white" on photos / primary-600, "on-dark" on near-black, "mono" for one-colour print. */
  type Props = { variant?: 'full' | 'mark'; tone?: 'primary' | 'on-dark' | 'mono' | 'white'; height?: number; label?: string };
  let { variant = 'full', tone = 'primary', height = 32, label = 'Amana' }: Props = $props();
  const T = { primary: ['#10B981', '#14B8A6', '#115E59', '#134E4A'], 'on-dark': ['#10B981', '#14B8A6', '#0F766E', '#FAFAFA'],
    mono: ['#134E4A', '#134E4A', '#134E4A', '#134E4A'], white: ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF'] } as const;
  const c = $derived(T[tone]);
  const full = $derived(variant === 'full');
</script>

<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label={label} viewBox={full ? '0 0 300 64' : '0 0 64 64'} {height} width={full ? (height * 300) / 64 : height}>
  <g stroke-linejoin="round" stroke-width="1.6">
    <polygon points="32,6 41,24 23,24" fill={c[0]} stroke={c[0]} />
    <polygon points="21,28 43,28 49,40 15,40" fill={c[1]} stroke={c[1]} />
    <polygon points="13,44 51,44 58,58 39,58 39,52 25,52 25,58 6,58" fill={c[2]} stroke={c[2]} />
  </g>
  {#if full}
    <g transform="translate(78 -13.6) scale(1.6)" fill="none" stroke={c[3]} stroke-width="5.5" stroke-linecap="butt" stroke-linejoin="round">
      <circle cx="9" cy="29" r="9" />
      <path d="M18 17.5V40M27 17.5V40M27 26C27 20 31 17 35 17C40 17 42 21 42 26V40M42 26C42 20 46 17 50 17C55 17 57 21 57 26V40" />
      <circle cx="71" cy="29" r="9" />
      <path d="M80 17.5V40M91 17.5V40M91 26C91 20 95 17 99 17C104 17 106 21 106 26V40" />
      <circle cx="123" cy="29" r="9" />
      <path d="M132 17.5V40" />
    </g>
  {/if}
</svg>
