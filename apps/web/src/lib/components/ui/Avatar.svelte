<script lang="ts">
  import { initials } from '$lib/utils/format';
  let { name, size = 40 }: { name: string; size?: 32 | 40 | 56 } = $props();
</script>

<span class="avatar" style="width:{size}px;height:{size}px;font-size:{Math.round(size / 2.7)}px" role="img" aria-label={name}>{initials(name)}</span>

<style>
  .avatar { display: inline-grid; place-items: center; flex: none; border-radius: var(--radius-full); background: var(--color-primary-50); color: var(--color-primary-700); font-weight: 600; }
</style>
