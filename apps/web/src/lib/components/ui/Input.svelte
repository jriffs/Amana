<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';
  import Eye from '@lucide/svelte/icons/eye';
  import EyeOff from '@lucide/svelte/icons/eye-off';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';

  type Props = Omit<HTMLInputAttributes, 'prefix' | 'size' | 'value' | 'type' | 'class'> & {
    label: string;
    value?: string;
    /** text | money (decimal keypad, tabular, USDC suffix) | secret (masked, show/hide toggle) */
    variant?: 'text' | 'money' | 'secret';
    helper?: string;
    /** When set, the field is in the error state and this message is announced and tied to the input. */
    error?: string;
    prefix?: string;
    suffix?: string;
    /** Shows "n/maxlength" on the helper line. Requires maxlength. */
    counter?: boolean;
    class?: string;
  };

  let { label, value = $bindable(''), variant = 'text', helper, error, prefix, suffix, counter = false,
    disabled = false, maxlength, class: klass = '', ...rest }: Props = $props();

  const id = $props.id();
  let reveal = $state(false);
  const suffixText = $derived(suffix ?? (variant === 'money' ? 'USDC' : undefined));
  const describedBy = $derived(error ? `${id}-err` : helper || counter ? `${id}-hint` : undefined);

  function oninput(e: Event & { currentTarget: HTMLInputElement }) {
    let v = e.currentTarget.value;
    if (variant === 'money') {
      v = v.replace(/[^\d.]/g, '');
      const [int, ...dec] = v.split('.');
      v = dec.length ? `${int}.${dec.join('').slice(0, 2)}` : int; // 2 decimals (D5)
      e.currentTarget.value = v;
    }
    value = v;
  }
</script>

<div class="field {klass}">
  <label class="label" for={id}>{label}</label>
  <div class="box" class:error={!!error} class:disabled>
    {#if prefix}<span class="affix">{prefix}</span>{/if}
    <input
      {id} {value} {disabled} {maxlength} {oninput}
      type={variant === 'secret' && !reveal ? 'password' : 'text'}
      inputmode={variant === 'money' ? 'decimal' : undefined}
      autocomplete={variant === 'secret' ? 'off' : undefined}
      spellcheck={variant === 'secret' ? false : undefined}
      class:money={variant === 'money'}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      {...rest}
    />
    {#if variant === 'secret'}
      <button type="button" class="toggle" onclick={() => (reveal = !reveal)} aria-pressed={reveal}
        aria-label={reveal ? 'Hide claim secret' : 'Show claim secret'} {disabled}>
        {#if reveal}<EyeOff size={20} aria-hidden="true" />{:else}<Eye size={20} aria-hidden="true" />{/if}
      </button>
    {/if}
    {#if suffixText}<span class="affix">{suffixText}</span>{/if}
  </div>
  {#if error}
    <p class="msg err" id="{id}-err" aria-live="polite"><CircleAlert size={16} strokeWidth={2} aria-hidden="true" />{error}</p>
  {:else if helper || counter}
    <p class="msg" id="{id}-hint">
      <span>{helper ?? ''}</span>
      {#if counter && maxlength}<span class="count tabular">{value.length}/{maxlength}</span>{/if}
    </p>
  {/if}
</div>

<style>
  .field { display: flex; flex-direction: column; gap: 6px; width: 100%; }
  .label { font-size: 13px; font-weight: 500; color: var(--text-secondary); }
  .box { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 14px; background: var(--bg-surface);
    border: 1px solid var(--border); border-radius: var(--radius-input); transition: border-color var(--duration-fast) var(--ease); }
  .box:hover:not(.disabled):not(.error) { border-color: var(--color-neutral-500); }
  .box:focus-within { border-color: var(--color-primary-600); outline: 2px solid var(--focus-ring); outline-offset: 2px; }
  .box.error { border-color: var(--color-error-600); }
  .box.disabled { background: var(--bg-subtle); color: var(--text-tertiary); }
  input { flex: 1; min-width: 0; height: 42px; border: 0; background: transparent; outline: none; font: 400 16px var(--font-sans); color: inherit; }
  input::placeholder { color: var(--text-tertiary); }
  input.money { font-weight: 600; font-variant-numeric: tabular-nums; }
  .affix { font-size: 13px; font-weight: 500; color: var(--text-tertiary); white-space: nowrap; }
  .toggle { display: grid; place-items: center; width: 44px; height: 44px; margin-right: -14px; background: none; border: 0; color: var(--text-tertiary); cursor: pointer; border-radius: var(--radius-input); }
  .msg { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; color: var(--text-tertiary); }
  .err { justify-content: flex-start; align-items: center; gap: 6px; color: var(--color-error-600); }
  .count { margin-left: auto; }
</style>
