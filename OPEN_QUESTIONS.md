# OPEN_QUESTIONS.md

Unanswered questions and what each one blocks. Move answered items to `DECISIONS.md` with the date.

---

## Block Phase 1 (Foundation: design, catalog, auth, browsing)

| # | Question | Blocks |
|---|----------|--------|
| ~~1~~ | ~~**Hosting:** Vercel + MongoDB Atlas, a VPS/container, or something else?~~ | **Resolved 2026-10-20:** Helicarrier (see DECISIONS.md). Smoke deploy live at `https://sapphire-store.on.helicarrier.xyz`. |

Resolved since first drafted (see DECISIONS.md): admin auth approach (#2), seed
content (#3), tagline wording (#4) and placeholder wordmark (#5) were answered in
the Phase 1 plan approval. Nothing else blocks Phase 1.

## Block Phase 2 (Commerce)

| # | Question | Blocks |
|---|----------|--------|
| ~~1~~ | ~~**Hosting** still undecided (carried from Phase 1).~~ | **Resolved 2026-10-20:** Helicarrier (DECISIONS.md). Env vars and the DB reference are configured on the service; the BACHS webhook endpoint (#21) can now be registered against the live URL. |
| 6 | **BACHS gateway:** documentation link, supported currencies, fees, integration method, sandbox/live credentials? | BACHS payment integration (ProductReq.md §23.1, risk §19). |
| 7 | **Paystack:** account and API keys (test and live)? | Paystack integration. |
| 13 | **IP geolocation provider** for default-currency detection (§7.3). | Default currency on first visit (USD until the visitor switches). |
| 14 | **Email provider** for transactional emails (§11.2). | **Resolved 2026-10-18:** **Gmail SMTP** via nodemailer (App Password; client picked it for the free tier). Remaining: client to enable 2-Step Verification on the sending Google account and create an App Password, then set `GMAIL_USER`/`GMAIL_APP_PASSWORD`. Order/shipping/pre-order email templates themselves are still Phase 3 work. |

Resolved since Phase 2 planning (see DECISIONS.md): base currency USD (#8),
per-product pre-order payment full/deposit (#9), per-shipment delivery fees
(#11), guest checkout only (#12 — superseded 2026-10-18 by optional customer
accounts), deferring the payment gateways, and the admin gateway toggle UI
(#20 — built 2026-10-19 in Settings).

## Block Phase 3–4

| # | Question | Blocks |
|---|----------|--------|
| 15 | **Returns, refunds and pre-order cancellation policy** (§23.6, §23.10). | Policy pages, refund workflow, UAT. |
| 16 | **Sizing:** multiple sizes with separate stock counts, or one size per listing? (§23.9) | Data model detail, size selector, stock logic. |
| 17 | **Brand name, logo, gold hex, typefaces, image ratio, status colors, sparkle motif, gateway logos, photography, dark mode** — the ten items in DESIGN.md §13. | Final visual sign-off before launch. |
| 18 | **Google OAuth credentials** — client must create the OAuth client ID in Google Cloud Console (guide given 2026-10-18) and add `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` to `.env.local`. | Google sign-in going live. Email/password auth works without it; the button stays hidden until keys exist. |
| 19 | **Size guide scope** — ProductReq.md §22 lists "Ring size guide" as a *future enhancement*, and DESIGN.md §7.13 only permits a Size guide link when a guide exists. Do we build the `/know-my-size` page + product-page link now, or defer? | The Size guide link on the product page and the `/know-my-size` page (both planned, currently held). |
| 21 | **BACHS webhook endpoint** — `BACHS_WEBHOOK_SECRET` is empty in `.env.local` and on the Helicarrier service, and no endpoint is registered with BACHS, so no webhook ever reaches the app; fulfilment currently rides on the return-page poller. Hosting is resolved (2026-10-20): the stable URL is `https://sapphire-store.on.helicarrier.xyz/api/payments/webhook`. | Client must create the endpoint in the BACHS Developer Portal pointing at that URL and paste the signing secret into the service env. |

## Non-blocking (noted for later)

- **BACHS dev return now has a stable URL.** Hosting resolved 2026-10-20:
  set `APP_URL=https://sapphire-store.on.helicarrier.xyz` on the service (done)
  for BACHS `success_url`. Local development against BACHS can either point at
  the live URL or keep using a cloudflared quick tunnel (ephemeral — update
  `.env.local` and restart when it changes). Paystack returns to
  `APP_URL`/`checkout/return` too, so it follows the same setting.

- **Deploys are manual.** The service has `autoDeploy: true`, but a push to
  `origin/main` did not trigger a deployment (2026-10-20); deploys were issued
  with the MCP `deploy_service` tool. Confirm whether push-to-deploy works
  before relying on it, or disable the flag to avoid confusion.
- **Release (pre-deploy) command cannot seed this app.** Helicarrier's
  standalone runtime image contains no `scripts/`, no `tsx` and no source, so
  `npm run seed` fails there (`tsx: not found`). The production seed was run
  once through the MCP `db_query` tool instead
  (`scripts/seed.prod-query.js`, mirrors `scripts/seed.ts` and is
  idempotent). The service's release command is currently **empty** — re-run
  the query after any database reset instead of restoring `npm run seed`.
- **Stray file `--full-page`** (481 KB) is committed in the repo root (added in
  `82e4d1c "deployment readiness"`) — an accidental screenshot capture (looks
  like `playwright screenshot --full-page` output with the filename dropped).
  Confirm it can be deleted.

- **Storefront caching:** DB-reading storefront routes render at request time
  (`await connection()`), so no page is statically cached. Decide whether to move
  catalog reads to `"use cache"` + `revalidateTag` (invalidated from admin
  writes) for speed — a freshness-vs-performance trade-off.
- **Unused file:** `src/components/storefront/size-selector.tsx` is no longer
  imported (`PurchasePanel` replaced it). Confirm it can be deleted, or keep it.
- **Dummy seed data:** the delivery locations + fees in `scripts/seed.ts` (Lagos,
  Abuja, Port Harcourt, Accra, London, New York City) are placeholders and must
  be replaced with the client's real locations and fees before launch.
- **Placeholder product images:** seed rings point at self-drawn SVGs in
  `public/seed/rings` (generated by `npm run images`). These are dev-only and
  must be replaced with the client's real photography. Where production uploads
  are stored/served (Cloudinary is configured in `.env.local` but no upload flow
  is built) is still open — AGENTS.md §4.3.
- **Stock on cancel/refund:** stock is only decremented when an order is
  fulfilled (paid), not when checkout starts. Cancelling or refunding an order
  therefore does **not** return rings to stock yet. Decide whether refunds should
  restock automatically (and whether that applies to pre-orders).
- **Shipment-level status and tracking:** admin order status is order-level
  (`paid → processing → shipped → delivered`). ProductReq.md §8.4 describes
  per-shipment status and tracking numbers; those fields do not exist in the
  order schema yet. Confirm whether to add them before launch.
- **Payment audit trail:** payment status/reference/amount live on the order.
  Raw gateway responses and webhook delivery logs are not stored, so the payment
  detail page cannot show a gateway event history. Decide whether a
  webhook/event log is required (§6.8, §10.7).
- **Low-stock threshold:** the dashboard uses a fixed threshold of **2 rings
  total** (sum across sizes, published in-stock products). ProductReq.md §6.3
  calls for a configurable threshold — confirm the value and whether it needs an
  admin setting.
- **Seed data verified live** (local MongoDB): `npm run seed`, the storefront
  APIs, delivery estimates, free-delivery, deposit split and order placement were
  run against a live database on 2026-10-17. Admin CRUD is still only
  type/build-checked, not exercised through the UI.
- Analytics/error-monitoring tool choice (ProductReq.md §13.2).
- Lint/format conventions beyond the ESLint defaults (AGENTS.md §9).
- Commit message style and branching workflow (AGENTS.md §9).
- Who signs off at the end of each phase (AGENTS.md §4.18).
- **Admin password management:** additional admins exist and can be removed, but
  there is no invite-by-email flow, no self-service "change my password", and no
  password reset for admin accounts. Confirm whether any of these are needed
  before launch (ProductReq.md lists "Admin users and roles (later)"; roles are
  still unused).
- **Remove your own admin account:** the last admin and self-removal are blocked,
  but an admin cannot delete or deactivate their own account by any route yet.
  Confirm whether self-service account closure is required.
- **Competing `html { zoom }` rules:** `globals.css` sets `zoom: 0.95` in
  `@layer base` (the "Global 5% scale-down") **and** an unlayered
  `zoom: 0.97; font-size: 97.087%` further down, so the effective zoom is
  **0.97** everywhere (unlayered wins). Chrome fills the screen under root zoom,
  so nothing looks broken — but the documented 5% reduction is actually 3%.
  Confirm the intended value; one rule should be removed. (Found during the
  2026-10-20 mobile pass; left untouched.)
- **Mobile artwork for the end-of-year sale banner (non-blocking):** the
  supplied 1280×640 artwork is shown on phones as a right-focused square
  crop, which keeps "SALE · 10% OFF" prominent but trims part of the
  "SAPPHIRE STONES" wordmark. Ask the client whether to upload a dedicated
  square mobile image (the Promotions form supports one) or keep the
  automatic crop.
