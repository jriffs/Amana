<script lang="ts">
  import Button from './Button.svelte';
  import Illustration from './Illustration.svelte';
  type Props = { title?: string; description?: string; onretry?: () => void; supportHref?: string; showIllustration?: boolean };
  let { title = 'We couldn’t load this', description = 'Check your connection and try again.', onretry, supportHref, showIllustration = true }: Props = $props();
</script>

<div class="err" role="alert">
  {#if showIllustration}<Illustration name="error" />{/if}
  <h2 class="title">{title}</h2>
  <p class="desc">{description}</p>
  <div class="actions">
    {#if onretry}<Button onclick={onretry}>Retry</Button>{/if}
    {#if supportHref}<Button variant="ghost" href={supportHref}>Contact support</Button>{/if}
  </div>
</div>

<style>
  .err { display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 320px; margin-inline: auto; padding: 24px 16px; text-align: center; }
  .title { font-size: 20px; line-height: 1.3; font-weight: 600; } .desc { font-size: 14px; color: var(--text-secondary); }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 8px; }
</style>
