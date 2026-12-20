# Amana UI Conventions (read this before writing any screen)

Status: A1 v1.1 + A2 signed off. Decisions D1–D9 are locked. This file is the contract between the component library and every screen agent.
Stack: SvelteKit 2 + Svelte 5 (runes) + TypeScript. Icons: `@lucide/svelte`. Font: Outfit (self-hosted via Fontsource).

## 1. Folder structure (do not invent new top-level folders)

```
src/
├── app.css                        global entry (tokens + base). Imported once in routes/+layout.svelte
├── routes/
│   ├── +layout.svelte             fonts, global css, view transitions, <ToastHost/>   (don't touch)
│   ├── (marketing)/+page.svelte   Landing                      [B8]
│   ├── (auth)/welcome/            Passkey onboarding / sign-in [B2]
│   ├── (app)/                     everything inside AppShell
│   │   ├── +layout.svelte         wraps pages in <AppShell>    (don't touch)
│   │   ├── dashboard/             [B3]
│   │   ├── invoices/              list [B5]  ·  new/ [B4]  ·  [id]/ detail [B5]
│   │   ├── savings/               [B6]
│   │   ├── activity/              [B8]
│   │   └── settings/              [B8]
│   ├── (public)/pay/[id]/         client payment page + release, NO app shell [B7]
│   └── dev/components/            component gallery (dev only)
└── lib/
    ├── components/
    │   ├── ui/                    A2 primitives. OWNED BY THE UI LIBRARY. Import from the barrel only.
    │   ├── layout/                AppShell, PageHeader
    │   └── features/<area>/       screen-specific compositions: dashboard/ invoices/ savings/ pay/ onboarding/ landing/ settings/ activity/
    ├── config/navigation.ts       `routes` helpers + `navItems`
    ├── fixtures/sample.ts         design sample content (dev/tests only)
    ├── stores/                    toast.svelte.ts, pageHeader.svelte.ts   (+ new stores for data)
    ├── styles/                    tokens.css, base.css
    ├── assets/illustrations/      illustration-<name>.svg
    ├── utils/                     format.ts, motion.ts
    └── types.ts                   InvoiceStatus, Invoice, IllustrationName …
```

**Ownership.** Screen agents write ONLY in `routes/**` and `lib/components/features/<their area>/`. Do not edit `ui/`, `layout/`, `styles/`, `config/`, `stores/toast*`, `utils/format.ts`.
If you need a change or a missing component, do NOT fork it. Add a line to `docs/COMPONENT-REQUESTS.md` (what, where it's needed, the state it must cover) and use the closest existing component meanwhile.

**Logo.** In the app use `<Logo/>` (variant full|mark, tone primary|on-dark|mono|white). Files in `static/brand/` (`amana-logo*.svg`, `amana-mark.svg`, `app-icon.svg`, `favicon.svg`) are for places that need a URL, such as `/brand/amana-logo.svg`. `static/favicon.ico` is the browser icon. Never redraw, recolour or retype the logo (LOGO-SPEC).

## 2. Import rules

```ts
import { Button, Input, MoneyText, StatusBadge, toast } from '$lib/components/ui';   // ✅ always the barrel
import { AppShell, PageHeader } from '$lib/components/layout';
import { routes } from '$lib/config/navigation';
import { formatMoney, formatDateTime } from '$lib/utils/format';
import Plus from '@lucide/svelte/icons/plus';                                         // ✅ per-icon path, never `import { Plus } from '@lucide/svelte'`
```
❌ `import Button from '$lib/components/ui/Button.svelte'` (deep import) · ❌ relative `../../ui/..` · ❌ any other icon library · ❌ writing paths by hand (`/invoices/${id}` → `routes.invoice(id)`).

## 3. Page skeleton (every page inside `(app)`)

```svelte
<script lang="ts">
  import { PageHeader } from '$lib/components/layout';
  import { Button, EmptyState, ErrorState, Skeleton } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';
  import Plus from '@lucide/svelte/icons/plus';
</script>

<PageHeader title="Invoices">
  {#snippet action()}<Button href={routes.newInvoice} iconLeft={Plus}>Create invoice</Button>{/snippet}
</PageHeader>

{#if status === 'loading'}      <!-- loading: skeletons, wrapper has aria-busy="true" -->
{:else if status === 'error'}   <ErrorState onretry={load} />
{:else if items.length === 0}   <EmptyState illustration="empty-invoices" title="No invoices yet" description="Invoices you create will show up here.">…</EmptyState>
{:else}                         <!-- populated -->
{/if}
```
**Every screen implements four states: loading, empty, error, success.** Pages never render their own `<h1>` top bar: `PageHeader` fills the shell. One primary action per screen, always the teal primary Button.

## 4. Component API cheat-sheet

| Component | Key props | Notes |
|---|---|---|
| `Button` | `variant` primary·secondary·ghost·destructive · `size` sm·md·lg · `loading` · `fullWidth` · `iconLeft/iconRight` (Lucide component) · `iconOnly` (needs `aria-label`) · `href` (renders `<a>`) | loading keeps label, shows spinner, blocks clicks |
| `Input` | `label`* · `bind:value` · `variant` text·money·secret · `helper` · `error` · `prefix/suffix` · `counter`+`maxlength` | money = decimal keypad, 2dp, "USDC" suffix. Setting `error` puts it in error state |
| `MoneyText` | `value`* · `size` sm·md·lg·xl · `tone` default·yield·muted · `showSign` · `decimals` · `currency` | yield tone ⇒ 4dp + yield-700. Everything else 2dp |
| `StatusBadge` | `status`: `'Created'\|'Funded'\|'Released'\|'Cancelled'` | exact names, never lowercase |
| `YieldBadge` | `amount` | "+0.0000 USDC earned" |
| `Card` | `padding` sm·md·lg · `href`/`onclick` (interactive) · `as` | |
| `StatCard` | `label`* · `value` · `format` money·count · `valueSize` lg·xl · `trend` · `icon` · `yieldAmount` · `loading` | |
| `SaveRatioControl` | `amount` · `bind:value` (0–100, default 20) | preview text is exact: "You receive $800.00 liquid · $200.00 goes to savings" |
| `CopyButton` | `value`* · `label` · `iconOnly`+`ariaLabel` | "Copied!" holds 2s |
| `AddressDisplay` | `address`* | C… / W… / 0x… truncated chip + copy |
| `NetworkSelector` | `bind:value` · `options` · `disabled` | Base · Arbitrum · Ethereum |
| `Timeline` | `events: {status,time,note?}[]` | pass `time` through `formatDateTime()` |
| `EmptyState` | `title`* · `description` · `illustration` · `action` snippet | ONE action |
| `ErrorState` | `title` · `description` · `onretry` · `supportHref` | |
| `Skeleton` | `variant` text·block·circle·row·stat · `lines` · `width/height` | |
| `Modal` | `bind:open` · `title`* · `dismissible` · `actions` snippet | bottom sheet <640px, centred modal above |
| `Tabs` | `tabs {id,label,count?}[]` · `bind:value` · `onchange` · `idPrefix` | give the panel `id="{idPrefix}-panel" role="tabpanel" aria-labelledby="{idPrefix}-tab-{value}"` |
| `Avatar` | `name`* · `size` 32·40·56 | |
| `Logo` | `variant` full·mark · `tone` primary·on-dark·mono·white · `height` | never recolour/retype. White on teal/photos |
| `Illustration` | `name` | 8 names in `IllustrationName`; decorative (alt="") |
| `toast` | `toast.success(msg)` `.error()` `.info()` | 4.5s auto-dismiss, pauses on hover |

## 5. Tokens (never hard-code a colour, radius, shadow, font or px spacing outside the 4px scale)

- **Roles** (preferred): `--bg-page --bg-surface --bg-subtle --bg-selected · --text-primary --text-secondary --text-tertiary · --border --border-subtle · --focus-ring · --action --action-hover --action-pressed`
- **Palette**: `--color-primary-{50,500,600,700,900}` `--color-neutral-{50,100,300,500,700,950}` `--color-{success,yield,warning,error,info}-*` `--color-money-bg`
- **Text-colour rules (D1):** `-500` shades of primary/yield/success/warning/info are for fills & icons ONLY. Yield/success/warning/info *text* uses the `-700` shade.
- **Shape/depth:** `--radius-{input,btn,card,modal,full}` (10/12/16/20/pill) · `--shadow-card` · `--shadow-raised`
- **Spacing:** `--space-1…24` (4 8 12 16 20 24 32 40 48 64 80 96)
- **Motion:** `--ease` · `--duration-fast` 150ms · `--duration-base` 250ms · `--duration-loop` 1.6s
- **Type classes:** `.text-display .text-h1 .text-h2 .text-h3 .text-body .text-small .text-label .tabular` · layout: `.reading-column` (680) `.pay-column` (560, client page) `.sr-only`
- **Breakpoints:** mobile <640 · tablet 640–1023 · desktop ≥1024 · wide ≥1280. Design mobile first.

## 6. Rules that fail review

**Money & dates:** always via `MoneyText` / `formatMoney`. 2 decimals; 4 only for accrued yield. Currency code is beside the number, never inside. Dates `formatDateTime()` → "5 Dec 2026, 14:20".
**Copy:** sentence case, plain language. Never show *Soroban, muxed, CCTP, bToken* in primary UI. Freelancers never see "Connect wallet" (clients may). Use "Payment link", "Claim secret", "Release milestone", "Auto-save". Error text is specific and actionable (see UI-DESIGN-SPEC 7.3).
**Claim secret:** shown only on invoice-created and Invoice Detail (masked by default via `Input variant="secret"`); never in lists, logs or toasts; never on the client pay page.
**Status colours:** only via `StatusBadge`/`Timeline`. Colour is always paired with icon + label.
**Accessibility:** every input has a visible label (use `Input`); interactive targets ≥44px; focus ring is global, don't `outline: none`; error text is tied to its field (`Input error=`); page has one `<h1>` (from `PageHeader`); icons are `aria-hidden` unless icon-only buttons with `aria-label`.
**Motion:** only what Section 6 defines (fades, 8px rises, sheet slide, skeleton, yield tick). No bounce/shake/confetti/parallax. Every animation must have a `@media (prefers-reduced-motion: reduce)` fallback (opacity only / static). The library components already do.
**Light only (D7).** No dark-mode work in v1; use role tokens so it can be added later.

## 7. Definition of done for a screen

- [ ] Imports only from the barrels; no copied or forked components; no new colours/radii/fonts
- [ ] Loading, empty, error, success all implemented, with real microcopy
- [ ] Verified at 375, 768 and 1280 wide (no horizontal scroll; bottom nav doesn't cover content)
- [ ] Keyboard-only run-through works; focus ring visible; no unlabeled controls
- [ ] Money/dates use the format utils; sample content matches `fixtures/sample.ts` while mocking
- [ ] Routes use `routes.*`; page title via `<PageHeader>`
- [ ] `pnpm check` (svelte-check) and lint pass

## 8. Known gaps (from the signed-off A2 review)

- No 768px component sheets were designed (only AppShell tablet). Tablet = mobile components in wider containers; the sidebar collapses (72) ↔ expands (248).
- Illustrations have no animation. EmptyState actions are passed as a snippet.
- If you hit a state the design didn't cover, choose the most conservative option from the spec and record it in `docs/COMPONENT-REQUESTS.md` under "Deviations".
