# Amana: Agent Playbook (how to dispatch parallel screen agents)

Goal: Agents build 7 screen flows at the same time and the result looks and behaves like one product.
Two mechanisms make that work: (1) a **single rulebook** every agent must read (`docs/UI-CONVENTIONS.md`), and (2) **no agent ever builds something another agent also needs**. Shared pieces live in a protected "shared kit" that agents only import.

Package manager: **npm** (`npm install`, `npm run dev`, `npm run check`, `npm run build`).

---

## Part 1. Pre-flight (you, once, before any agent starts)

**Step 1. Make the base green.** In `apps/web`: `npm install`, `npm run check`, `npm run build`, then open `/dev/components` at 375 / 768 / 1280 px. Fix anything broken. *Do not dispatch agents on a base that doesn't compile.* (The library was written without a compiler.)

**Step 2. Put the reference docs in the repo** so agents can read them (agents can't see your chat):
```
docs/PROJECT-OVERVIEW.md          docs/UI-CONVENTIONS.md      (from amana-ui/docs)
docs/UI-DESIGN-SPEC.md            docs/COMPONENT-REQUESTS.md  (from amana-ui/docs)
docs/FOUNDATIONAL-DESIGN.md       (the PDF converted to Markdown; agents read .md far better than PDF)
docs/AGENT-PLAYBOOK.md            (this file)
docs/design/B2-onboarding.html  B3-dashboard.html  B4-create-invoice.html  B5-invoices.html
            B6-savings.html     B7-pay-release.html   B8-landing-settings-activity.html
            (the approved design output of each task)
```
The design HTML files are **pictures for review, not code**. Agents rebuild them with library components and must not copy their markup or CSS.

**Step 3. Add the shared kit** (ask me to generate it; the prompts below assume it exists). It removes every cross-agent dependency:

| Shared piece | Path | Contract |
|---|---|---|
| Mock services (async, so loading/error states are real) | `$lib/services` | see below |
| `InvoiceListItem` | `$lib/components/shared` | `{ invoice: Invoice }`: row ≥640px, card <640px, links to `routes.invoice(id)`; shows amount, `StatusBadge`, save ratio, created date, `YieldBadge` if Funded |
| `PaymentLinkPanel` | `$lib/components/shared` | `{ invoiceId: string }`: link + `CopyButton` |
| `ClaimSecretPanel` | `$lib/components/shared` | `{ secret: string }`: masked, reveal + copy, warning "Share only with your client" |
| `YieldTick` | `$lib/components/shared` | `{ value: number }`: 4dp yield, last two digits cross-fade, ≤ every 5 s, pauses when tab hidden, static under reduced motion |

Services contract (mock now, real contract/relayer later; screens never know the difference):
```ts
import { invoices, savings, session, pay } from '$lib/services';
invoices.list(): Promise<Invoice[]>
invoices.get(id): Promise<Invoice | null>
invoices.create({ amount, saveRatio, description?, clientNote? }): Promise<{ invoice: Invoice; payLink: string; claimSecret: string }>
invoices.cancel(id): Promise<void>                       // only valid for Created
savings.get(): Promise<{ liquid; savings; savingsYield; lifetimeYield }>
savings.history(): Promise<SavingsMovement[]>
savings.withdraw(amount): Promise<void>                  // rejects if amount > savings
session.current(): Promise<{ name; device } | null>
session.createPasskey() / session.signIn() / session.signOut(): Promise<void>
pay.getInvoice(id): Promise<PublicInvoice | null>
pay.pay(id, network): Promise<void>
pay.release(id, { via: 'passkey' | 'secret'; secret?: string }): Promise<ReleaseResult>
```
Mock behaviour must include slow responses (~600 ms) and an `?fail=1` query flag that forces errors, so agents can demo loading and error states.

**Step 4. Protect the shared code.** Add this script as `scripts/check-protected.sh` and run it on every branch before merge. Output must be empty:
```bash
git diff --name-only main...HEAD | grep -E '^apps/web/(src/lib/(components/(ui|layout|shared)|styles|config|services|stores|utils)|src/app\.css|src/routes/(\+layout\.svelte|\(app\)/\+layout\.svelte)|static)/' || true
```

**Step 5. One worktree and branch per agent** (so they never touch each other's files):
```bash
git worktree add ../amana-B4 -b feat/B4-create-invoice   # repeat per task; run `npm install` in each
```
Branch names: `feat/B2-onboarding`, `B3-dashboard`, `B4-create-invoice`, `B5-invoices`, `B6-savings`, `B7-pay-release`, `B8-landing-settings-activity`.

**Step 6. Tag the baseline:** `git tag ui-base-v1` after Steps 1–4.

---

## Part 2. Ownership map (give each agent only its own row)

| Task | Routes (create) | Feature folder (create) | Shared kit it uses |
|---|---|---|---|
| B2 Onboarding | `(auth)/welcome/` | `features/onboarding/` | services.session |
| B3 Dashboard | `(app)/dashboard/` | `features/dashboard/` | InvoiceListItem, YieldTick, services.invoices/savings |
| B4 Create invoice | `(app)/invoices/new/` | `features/invoices/create/` | PaymentLinkPanel, ClaimSecretPanel, services.invoices |
| B5 Invoices | `(app)/invoices/` and `(app)/invoices/[id]/` | `features/invoices/` (not `create/`) | InvoiceListItem, PaymentLinkPanel, ClaimSecretPanel, YieldTick |
| B6 Savings | `(app)/savings/` | `features/savings/` | YieldTick, services.savings |
| B7 Pay and release | `(public)/pay/[id]/` and `(public)/pay/[id]/release/` | `features/pay/` | services.pay |
| B8 Landing, Settings, Activity | `(marketing)/`, `(app)/settings/`, `(app)/activity/` | `features/landing/`, `settings/`, `activity/` | services.session, services.invoices |

Merge order does not matter, because nobody imports anyone else's feature folder. Merge in any order, and after each merge run `npm run check && npm run build`.

---

## Part 3. The master prompt (paste at the top of EVERY agent)

```
You are a senior frontend engineer on Amana, a cross-border freelance invoicing and escrow app on Stellar.
Stack: SvelteKit 2, Svelte 5 (runes), TypeScript, npm. Work only inside apps/web.
You are one of several agents building different screens IN PARALLEL in the same repo.
Your job is a screen that is indistinguishable in quality and style from the others. Consistency beats cleverness.

READ, IN THIS ORDER, BEFORE WRITING ANY CODE:
1. docs/UI-CONVENTIONS.md   binding rules: folders, imports, tokens, component API, copy, a11y, definition of done
2. docs/UI-DESIGN-SPEC.md   sections 4.2 (your screens), 6 (motion), 7 (microcopy)
3. docs/FOUNDATIONAL-DESIGN.md   sections 4-8 and the brief for YOUR task
4. Your approved design: docs/design/<file given in your task>. It is a VISUAL REFERENCE ONLY. Rebuild it with library components. Never copy its markup or CSS.
5. Run the app and open /dev/components to see every available component and state.

HARD RULES (a violation means the work is rejected):
- Import UI only from the barrels: '$lib/components/ui', '$lib/components/layout', '$lib/components/shared'. No deep imports, no relative imports into those folders.
- Do NOT edit or add files in: src/lib/components/{ui,layout,shared}, src/lib/{styles,config,services,stores,utils}, src/app.css, any +layout.svelte, static/. Write only in YOUR routes and YOUR features folder (given in the task).
- Do NOT fork, copy or re-create a library component. If something is missing, append a row to docs/COMPONENT-REQUESTS.md, use the closest existing component, and keep going.
- No new colours, radii, shadows, fonts, or px values outside the 4px scale. Use CSS variables from tokens.css. Never hard-code hex.
- No new npm dependencies. If you think you need one, stop and ask.
- Data: ONLY through '$lib/services' (never import fixtures in screens, never create your own mock data).
- Links: ONLY via routes.* from '$lib/config/navigation'.
- Money via MoneyText / formatMoney (2 decimals; 4 only for accrued yield). Dates via formatDateTime(). Status only via StatusBadge/Timeline with exact names Created, Funded, Released, Cancelled.
- Every screen implements FOUR states: loading (skeletons, aria-busy), empty, error (ErrorState with retry), success. Plus every state listed in your task.
- Copy: sentence case, plain language, exactly the microcopy in the spec/brief. Never show Soroban, muxed, CCTP, bToken. Freelancer screens never say "Connect wallet" (only the client pay page may).
- The claim secret appears only where your task says. Never in lists, logs, toasts or URLs.
- Accessibility: every control labelled, targets >= 44px, keyboard-only works, focus ring never removed, one h1 per page (from PageHeader inside (app)).
- Motion: only what spec section 6 allows. Every animation has a prefers-reduced-motion fallback.
- Mobile first: verify 375, 768 and 1280 widths. No horizontal scroll.
- Light mode only.

WORKFLOW:
a. Create branch feat/<task>. Commit in small steps.
b. Build. Then run: npm run check && npm run build   (both must pass with 0 errors)
c. Self-review against the checklist at the end of docs/UI-CONVENTIONS.md section 7.
d. Output a HANDOFF NOTE (format below). Do not merge; the integrator merges.

HANDOFF NOTE FORMAT:
Task | Routes created | Files created | States covered (list each) | Library/shared components used | Components requested (docs/COMPONENT-REQUESTS.md rows) | Motion used | Deviations from design/spec (and why) | Open questions | Results of npm run check / build | How I verified 375/768/1280

If anything in the docs conflicts, precedence is: UI-CONVENTIONS > UI-DESIGN-SPEC > FOUNDATIONAL-DESIGN > the design HTML file. When still unclear, take the most conservative option and record it under Deviations.
```

---

## Part 4. Task prompts (paste the master prompt first, then ONE of these)

### B2: Onboarding
```
TASK B2: Passkey onboarding and sign-in. Design: docs/design/B2-onboarding.html
Routes: src/routes/(auth)/welcome/+page.svelte   Features folder: src/lib/components/features/onboarding/
Build: Welcome (primary "Create account with Passkey", secondary "Sign in with Passkey"), the waiting state around the native biometric prompt, success, failure.
One-line benefit, exactly: "No passwords. No seed phrase. Just your fingerprint or face."
Use <Illustration name="onboarding-hero" />. No AppShell on this route.
States: idle, waiting, success (then goto routes.dashboard), cancelled, unsupported (clear fallback explanation), network error.
Data: session.createPasskey(), session.signIn() (mock). Never show "Connect wallet".
```

### B3: Dashboard
```
TASK B3: Dashboard. Design: docs/design/B3-dashboard.html
Routes: src/routes/(app)/dashboard/+page.svelte   Features folder: src/lib/components/features/dashboard/
Build: four StatCards (Liquid balance, Savings with YieldBadge, Active invoices as a count, Estimated yield this period); Recent invoices (max 5, use InvoiceListItem); Savings snapshot with a "Withdraw" button (link to routes.savings).
PageHeader action: "Create invoice" (routes.newInvoice). Balances use MoneyText size xl; yield text uses tone="yield".
"Your money is earning while you work" appears exactly ONCE, near the savings card. Use <YieldTick> for the accruing savings yield.
States: loading (skeleton stats and rows), empty ("You're ready. Create your first invoice." + EmptyState illustration="empty-dashboard" + button), error with retry, populated.
Data: invoices.list(), savings.get().
```

### B4: Create invoice and success
```
TASK B4: Create invoice and success screen. Design: docs/design/B4-create-invoice.html
Routes: src/routes/(app)/invoices/new/+page.svelte   Features folder: src/lib/components/features/invoices/create/
Form: Amount (Input variant="money", currency locked to USDC as a static chip), <SaveRatioControl> default 20, Description (maxlength 80 with counter), Client note, collapsed "Advanced". On mobile add a review step before submitting.
Live preview text is produced by SaveRatioControl: "You receive $800.00 liquid · $200.00 goes to savings". Do not re-implement it.
Success screen: Invoice ID, <PaymentLinkPanel>, <ClaimSecretPanel>, QR placeholder box, buttons "View invoice" (routes.invoice) and "Create another". Include the Success moment motion (check strokes in inside a primary-50 ring, then next-step text fades in: 300 ms + 150 ms stagger; static under reduced motion).
States: idle, validation errors (amount of zero or less; description too long), submitting (Button loading), success, submission error: "We couldn't create this invoice. Nothing was charged. Try again."
Data: invoices.create(...). The claim secret is shown here and in Invoice Detail only.
```

### B5: Invoice list and detail
```
TASK B5: Invoice List and Invoice Detail. Design: docs/design/B5-invoices.html
Routes: src/routes/(app)/invoices/+page.svelte and src/routes/(app)/invoices/[id]/+page.svelte   Features folder: src/lib/components/features/invoices/ (NOT the create/ subfolder)
List: <Tabs> All / Created / Funded / Released / Cancelled with counts, search (id or description), results rendered with <InvoiceListItem>. PageHeader action "Create invoice".
Detail: status header with last update, amount and split breakdown, yield panel for Funded (use <YieldTick>), <PaymentLinkPanel>, <ClaimSecretPanel>, <Timeline>, status-specific actions:
  Created: Copy link, Share, Cancel (confirmation <Modal>). Cancel exists ONLY for Created.
  Funded: read-only text "Waiting for your client to release". No freelancer action.
  Released: show savings contribution. Cancelled: read-only.
States: loading, empty (global AND per filter), no search results, error, all four statuses, not found (invoices.get returns null).
Data: invoices.list(), invoices.get(id), invoices.cancel(id).
```

### B6: Savings
```
TASK B6: Savings. Design: docs/design/B6-savings.html
Routes: src/routes/(app)/savings/+page.svelte   Features folder: src/lib/components/features/savings/
Build: balance hero (principal plus yield via <YieldTick>, lifetime earnings), the line "Your savings stay in a yield vault until you withdraw.", withdraw form (Input variant="money", "Max" button, destination preview, confirm <Modal>), history list of savings movements.
The Naira off-ramp appears ONLY as a disabled row: "Cash out to Naira — coming soon".
States: loading, empty (no savings yet; EmptyState illustration="empty-savings" explaining auto-save), withdraw validation ("That's more than your available savings"), submitting, success (toast.success + updated balance), error, pending ("Payment is being processed — this can take a minute.").
Data: savings.get(), savings.history(), savings.withdraw(amount).
```

### B7: Client payment page and release flow
```
TASK B7: Client payment page and release flow. Design: docs/design/B7-pay-release.html
Routes: src/routes/(public)/pay/[id]/+page.svelte and .../release/+page.svelte   Features folder: src/lib/components/features/pay/
NO AppShell. One column: wrap in class "pay-column" (560 px max), large type, no jargon, short reassurance lines.
Header: <Logo> and "Secure payment". Summary: amount due, freelancer display name, description. <NetworkSelector>. Buttons: "Connect wallet" (clients may see this wording) then "Pay with USDC". Processing progress with the Processing motion (current step dot pulses 100% to 60%, 1.6 s loop, static under reduced motion).
Release flow: Passkey path and claim-secret path (<Input variant="secret">), confirmation <Modal> stating the amount and the split, success summary. NEVER display the claim secret itself.
States: loading, valid Created, wrong network, wallet connecting, insufficient balance, processing, Funded success, already paid (illustration="already-paid"), cancelled or invalid, release success, invalid or used secret ("Claim secret is invalid or already used").
Data: pay.getInvoice(id), pay.pay(id, network), pay.release(...). Wallet connection is a mock; do not add wallet libraries.
```

### B8: Landing, Settings, Activity
```
TASK B8: Landing, Settings, Activity. Design: docs/design/B8-landing-settings-activity.html
Routes: src/routes/(marketing)/+page.svelte (served at "/"), src/routes/(app)/settings/+page.svelte, src/routes/(app)/activity/+page.svelte   Features: features/landing/, features/settings/, features/activity/
Landing: hero ("Get paid across borders. Earn while you work.", primary "Start with Passkey" -> routes.welcome, secondary "How it works"), problem-to-solution in three columns, four-step how-it-works, benefits, final CTA band, minimal footer. Use <Logo>, illustration="landing-globe". Display text caps at 32 px on mobile, 48 px on desktop (.text-display).
Settings: Passkey device info, language and currency (disabled, future), notifications (disabled, future), Sign out with confirm.
Activity: unified chronological list of invoice and savings events with type filters (<Tabs>), plus empty and loading states.
Remove the temporary src/routes/+page.ts redirect if it exists (the integrator does this at merge; do not edit it yourself).
```

---

## Part 5. Integration (you or one "integrator" agent)

1. After an agent finishes, check the protected-path script returns nothing.
2. Read the handoff note; check Deviations and COMPONENT-REQUESTS rows.
3. Merge into `main` and run `npm run check && npm run build`; open the route at 375/768/1280.
4. Decide each COMPONENT-REQUESTS row: fix in the library (one owner, one commit) and tell affected agents to rebase, or reject.
5. When all seven are merged, run the design-review pass (C2 equivalent): same-component drift, copy rules, a11y, reduced motion, four states per screen.

**Integrator prompt (for a review agent):**
```
You are the integration reviewer for Amana. For the branch <branch>, review the diff against main.
Check against docs/UI-CONVENTIONS.md (rules in sections 2, 5, 6, 7) and the task brief in docs/FOUNDATIONAL-DESIGN.md.
Report as a table: Rule | Pass/Fail | file:line evidence. Specifically flag: deep imports, hard-coded colours/px, edited protected paths,
forked components, missing states (loading/empty/error/success + task states), banned copy ("Connect wallet" on freelancer screens, Soroban/muxed/CCTP/bToken),
money not via MoneyText/formatMoney, claim secret shown outside allowed places, missing aria-labels, missing reduced-motion fallbacks.
Do not fix code. List fixes needed, ordered by severity.
```

## Part 6. If an agent gets stuck or drifts

- Needs a component that doesn't exist: it adds a row to `docs/COMPONENT-REQUESTS.md` and continues with the closest component. You decide later.
- Docs conflict: precedence is UI-CONVENTIONS > UI-DESIGN-SPEC > FOUNDATIONAL-DESIGN > design HTML.
- Agent wants a new dependency, a new colour, or to edit a protected file: the answer is no unless you approve it and make the change yourself in a separate commit on `main`.
- Agent returns work that ignores the rules: send back the exact failing rule and file, not a general complaint.
