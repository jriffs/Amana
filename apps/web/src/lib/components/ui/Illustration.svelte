<script lang="ts">
  import type { IllustrationName } from '$lib/types';
  // Files live in src/lib/assets/illustrations/illustration-<name>.svg
  const files = import.meta.glob('../../assets/illustrations/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const urls: Record<string, string> = {};
  for (const [path, url] of Object.entries(files)) urls[path.match(/illustration-(.+)\.svg$/)![1]] = url;

  /** Decorative by default (the title/description beside it carry the meaning). Max 240 × 180. */
  let { name, width = 240, height = 180 }: { name: IllustrationName; width?: number; height?: number } = $props();
</script>

<img src={urls[name]} alt="" {width} {height} aria-hidden="true" style="max-width:100%;height:auto" />
