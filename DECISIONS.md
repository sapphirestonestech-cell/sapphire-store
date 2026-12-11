# DECISIONS.md

Every decision made by the product owner, with the date and the question it answers.

---

## 2026-10-17 — First session

| # | Question (AGENTS.md §4) | Decision | Notes |
|---|--------------------------|----------|-------|
| 1 | Which frontend framework and language? | **Next.js 16 (App Router) + TypeScript + Tailwind CSS 4** | The existing `create-next-app` scaffold is kept as the final choice. |
| 2 | Which backend, database and hosting? | **Backend: Next.js API routes (route handlers/server actions) + MongoDB (Mongoose). Hosting: undecided.** | Node.js backend lives inside the Next.js app rather than as a separate service. Hosting deliberately deferred (see OPEN_QUESTIONS.md). |
| 3 | Where are images stored and served? | **Cloudinary** | Covers upload, WebP/resize pipeline and CDN delivery required by ProductReq.md §6.3. |
| 4 | IP geolocation and transactional email services? | *Not yet decided* | See OPEN_QUESTIONS.md. |
| 5 | Package manager, lint/format, testing? | **npm + ESLint (eslint-config-next) + Vitest + React Testing Library** | `package-lock.json` already in use; Vitest added when tests are first written. |
| 16 | Brand assets (logo, name, photos, copy)? | **Placeholders for now.** Product images use **neutral ring-glyph tiles**; a placeholder wordmark is used for the brand name. | No stock photos or borrowed assets. Swap for real assets when provided (DESIGN.md §13.1, §13.9). |
| — | DESIGN.md vs ProductReq.md §3.2 accent-color conflict | **DESIGN.md wins: one gold accent only.** Pre-order badge = Gold Wash fill + Deep Gold text; In Stock badge = white fill + hairline. No blush secondary accent, no rose-gold or green badges. | Resolves the contradiction flagged per AGENTS.md §2.1 precedence (DESIGN.md governs how it looks). |

## 2026-10-17 — Phase 1 plan approval ("Please proceed")

Approved implicitly by approving the Phase 1 plan as proposed; each item below was stated as a recommendation in the plan. Change any of these and I will rework.

| # | Question | Decision |
|---|----------|----------|
| — | Typefaces (DESIGN.md §13.4) | **Cormorant Garamond (display) + Inter (body/UI)**, loaded via `next/font`. Both carry the `₦` glyph. |
| — | Brand gold / canvas / ink (DESIGN.md §13.2–13.3) | **Champagne Gold `#C9A24B`, ivory canvas `#FBF8F3`, warm ink `#211D19`** confirmed as proposed. |
| — | Seed content | Default categories (Engagement Rings, Female Rings, Male Rings, Pre-order Collection) plus ~8 invented placeholder ring names/specs used **only as dev fixtures**, clearly sample data, with neutral ring-glyph image tiles. |
| — | Tagline wording | **"Luxurious rings at an affordable price."** treated as final. |
| — | Admin auth (ProductReq.md §6.1) | **Email + password, HMAC-signed httpOnly session cookie, in-memory rate limiting with lockout.** Passwords hashed with bcryptjs. Admin credentials come from env vars via the seed script — no default password baked into the repo. |
| — | Rounding defaults (until §6.5 settings UI exists in Phase 2) | **NGN rounded to nearest 50; USD to 2 decimal places.** Stored as admin-editable settings. |

## 2026-10-17 — Phase 1 build (admin + verification)

Technical decisions taken while building and verifying Phase 1. Each is a
consequence of `next.config.ts` having `cacheComponents: true` (Cache Components).

| # | Question | Decision |
|---|----------|----------|
| — | Where does dynamic data access live? | **Inside `<Suspense>` boundaries.** `searchParams`/`params` are resolved in async children (`ShopSlot`, `ProductDetail`, `RedirectToShop`), not in the page body. |
| — | Admin area prerendering | **`export const instant = false` on the admin panel layout** — it is an auth-gated blocking route (`cookies()` + live DB data) and must never be prerendered or cached. |
| — | Copyright year in the footer | **Computed via a `"use cache"` helper** so the atomic `new Date()` read does not block prerender. Reverts to a per-request value if the year must be exact. |
| — | Saved-currency read (client) | **`useSyncExternalStore`** for the localStorage preference (server snapshot `USD`), avoiding a synchronous `setState` in an effect and any hydration mismatch. |
| — | Seed category names | **"Engagement Rings", "Female Rings", "Male Rings", "Pre-order Collection"** — aligned with the approved seed-content decision above. |
| — | Seed-data safety | Seed is **idempotent** (upserts) and supports `--fresh`; admin credentials come only from `SEED_ADMIN_*` env vars. Fixture rings use `placeholder:` image URLs, never stock photos. |
| — | Extra dev dependency | **`dotenv`** added as a devDependency so `npm run seed` can read `.env.local` outside Next's loader. Dev-only; no runtime impact. |

## 2026-10-17 — Phase 2 (Commerce) rules

Answers given to the Phase 2 blocking questions. These drive cart, checkout,
delivery fees and price display.

| # | Question | Decision |
|---|----------|----------|
| — | Customer accounts at checkout | **Guest checkout only.** No customer accounts; name, email and phone collected at checkout. Account system stays a future enhancement. |
| — | Pre-order payment (full vs deposit) | **Per product.** Each pre-order ring carries `paymentMode` (full or deposit) and, when deposit, its own `depositPercent`. |
| — | Delivery fee model | **Per shipment.** One fee per shipment; in-stock and pre-order form separate shipments, each charged once via its location fee. |
| — | Who pays delivery / free delivery | **Per product, scoped to location.** On the product form the admin ticks "free delivery" and applies it to **all locations** or to **selected locations**. |
| — | Mixed shipment (some rings free, some not) | **Charge unless every ring in the shipment is free** to that location. |
| — | Deposit percentage source | **Per product**, entered next to the payment mode on the product form. |
| — | Payments (Paystack/BACHS) in this build | **Deferred.** Checkout stops at a disabled `Pay now` handoff and creates a `pending_payment` order. Gateways land once env credentials and BACHS docs are available. |

## 2026-10-17 — Phase 2 build (commerce implementation)

Technical decisions taken while building cart, checkout, orders and the new admin
screens.

| # | Question | Decision |
|---|----------|----------|
| — | Money storage on orders | **Integer minor units of the base currency** (`subtotalMinor`, totals, fees). Converted to the order's display currency only at render via `fromMinor` + `priceIn`/`formatPrice`. No floating-point money maths. |
| — | Order number | **`SAP-YYYYMMDD-XXXXXX`** (6 random uppercase hex chars), unique and indexed; it doubles as the guest order-lookup token (`getOrderByNumber` validates `/^SAP-\d{8}-[A-F0-9]{6}$/`). |
| — | Order immutability | **Snapshot at checkout:** product name, size, unit price, availability, arrival date, free-delivery scope, the delivery-location fees, plus the `currency`, `baseCurrency` and `exchangeRate` in force. Later edits never change order history. |
| — | Currency at checkout | **The visitor's active currency is sent to `POST /api/orders`; the stored base-currency amounts are unchanged.** The order records the chosen display currency + rate for later reference. |
| — | Order status on create | **`pending_payment`** until a gateway confirms payment (ProductReq.md §10). No order is ever marked paid from the browser. |
| — | Storefront DB reads under Cache Components | **Force request-time rendering with `await connection()`** before any uncached Mongoose read in the storefront layout and pages. Admin pages likewise call `connection()`. This guarantees admin edits appear immediately; caching with `"use cache"` + tags is deliberately left for a later performance pass (see OPEN_QUESTIONS.md). |
| — | Unused component after Phase 2 | **`src/components/storefront/size-selector.tsx` is superseded by `PurchasePanel`** and left in the repo rather than deleted, pending the product owner's confirmation. |

## 2026-10-17 — Seed images & layout width

| # | Question | Decision |
|---|----------|----------|
| — | Product images for local development | **Self-drawn SVG illustrations**, generated by `npm run images` into `public/seed/rings` and linked by `seed.ts`. No stock photography (AGENTS.md §11). Dev-only fixtures to be replaced by the client's real photography. |
| — | Where seed images live | **`public/seed/rings/<slug>-{cover,left,right,detail}.svg`**, with the shared slugs/views/art in `src/lib/seed-images.ts` so generator and seed cannot drift. The Cloudinary upload flow (the eventual production home for images) is still unbuilt. |
| — | Site container width | **80% of the viewport, centred, no fixed max-width** (client instruction). Supersedes the 1200px cap; DESIGN.md §4.5 and the `--page-width` token updated to match. |
| — | Canvas background | **A very faint champagne-gold dot lattice** (two offset 1.1px dots per 24px tile, ≈18% opacity) on the ivory canvas, page-canvas only — never on cards, content surfaces or dark bands. Started as an art-deco diamond hairline; swapped to the dot lattice on the client's request. DESIGN.md §4.6 amended; a deliberate third exception to the "no decorative shapes" rule. |
| — | Homepage hero | **Editorial split** contained in the page width: left = tagline headline + support line + gold "Shop rings" CTA + pre-order text link; right = one large tilted ring image with a smaller card overlapping its corner and one gold sparkle. Replaced the earlier centered floating-card constellation and a short-lived full-bleed cover the client rejected. DESIGN.md §8.1 rewritten. |
| — | Header nav | Desktop nav is capped at **four links total** ("All rings" + the first three admin categories) and set at `label` size; the mobile sheet lists every category at `body` size. Removed a duplicate `MobileMenu` that rendered two hamburgers. DESIGN.md §7.2 amended. |
| — | Type scale | Client asked to reduce the platform font size; chose **"trim headings only"** (display 48→44, heading-lg 32→28, heading 24→22, subheading 20→18, mobile proportionally). Body 16/14 and label 12 are unchanged and stay at the DESIGN.md §3.3 accessibility floors. |

## 2026-10-18 — Customer authentication (email/password + Google)

Answers to the blocking questions for customer accounts. Supersedes the
"guest checkout only" decision of 2026-10-17 (Phase 2 rules).

| # | Question | Decision |
|---|----------|----------|
| — | Customer accounts vs guest checkout | **Optional accounts.** Guest checkout stays untouched; visitors can sign up/in to get order history, saved addresses and a saved currency. Orders placed while signed in are stamped with `customerId` (server-derived from the session, never from the request body); guest orders still look up by order number alone. |
| — | Auth implementation | **Auth.js (NextAuth) v5** (`next-auth@beta`), JWT sessions, Credentials provider (bcrypt against a `Customer` model) + Google provider. Admin auth stays on the separate HMAC cookie (`src/lib/session.ts`) — the two systems are deliberately not unified. |
| — | Google OAuth credentials | **Built with placeholders.** The Google button only renders when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set; email/password works without them. Client has not yet created the Google Cloud OAuth client. |
| — | Account scope | **Full account:** profile (name, phone, display currency; email is sign-in identity and read-only), order history (matched by `customerId` **or** account email, so pre-signup guest orders with the same email also appear), saved addresses (label, lines, delivery-location picker, default flag; max 10), password reset by email. |
| — | Email provider for password reset | ~~Resend~~ **Gmail SMTP** (client decision, 2026-10-18 — free tier). nodemailer over `smtp.gmail.com:465` with an App Password (`GMAIL_USER` + `GMAIL_APP_PASSWORD`). Without credentials, **console fallback in development** — the reset link is logged to the server terminal so the flow is fully testable before an account exists. `EMAIL_FROM` optional; defaults to the Gmail address. |
| — | Password-reset token design | 32 random bytes, base64url, sent once in the email; only the **SHA-256 hash** is stored, single-use (`usedAt`), TTL 1 hour, Mongo TTL index. Reset also drops any other outstanding tokens for the account. |
| — | Customer sign-in rate limiting | Reuses the in-memory limiter (`src/lib/rate-limit.ts`) with key `customer-login:<email>`; forgot-password sending is throttled the same way with `password-reset:<email>`. |
| — | Auth secret | `AUTH_SECRET` (standard Auth.js env var) added to `.env.example` and generated into `.env.local`. `APP_URL` added for password-reset links. |

Technical notes from the build:

- `?callbackUrl=` on sign-in/sign-up is sanitised to same-origin paths only (`/…`, not `//…`) to prevent open redirects.
- The JWT interface augmentation targets `@auth/core/jwt` (where Auth.js v5 declares it), not `next-auth/jwt` (which only re-exports).
- `/checkout` now reads the session server-side for prefill, so it carries `export const instant = false` (blocking route, never prerendered) per the Cache Components rule.
- Storefront header shows a person icon → `/sign-in` when signed out, first name → `/account` plus a sign-out button when signed in.
- Smoke-tested end to end on local MongoDB: signup, duplicate rejection (409), credentials sign-in, wrong-password rejection, profile read/update, forgot→reset→sign-in-with-new-password, single-use token rejection, address CRUD with 401 for guests, order placement stamped with `customerId`, account order history, signed-out redirect from `/account`.


## 2026-10-18 — Payments: gateway choices

| # | Question | Decision |
|---|----------|----------|
| 6 | BACHS integration | Client supplied the docs (https://docs.bachs.io). **Auth is a single secret key** (`sk_sandbox_…`/`sk_live_…`) sent as `Authorization: Bearer …` — there is no separate API key, so `BACHS_API_KEY` was removed from `.env.example`/`.env.local` (2026-10-18); `BACHS_SECRET_KEY` is the only BACHS variable. Sandbox base URL `https://sandbox-api.bachs.io`, production `https://api.bachs.io`. |
| 7 | Paystack keys | Client has test keys; integration targets test mode first, keys live only in `.env.local`. |
| — | Currency mismatch at checkout (§10.2) | **Hide the gateway that doesn't support the customer's currency, with a short explanation** (client pick over auto-conversion). |
| — | Admin gateway control (§10.2) | **Independent enable/disable toggles per gateway** — not a single-select. Both can be live; the customer chooses one at checkout. BACHS shown as a toggle pending its keys. |

## 2026-10-18 — Payments: charge amounts, BACHS verification & webhook policy

Follows the gateway-choices section above; answers the blocking questions for the BACHS + Paystack build (ProductReq.md §10.2–§10.3).

| # | Question | Decision |
|---|----------|----------|
| — | What currency/amount do we charge? | **Convert the charge to the order's display currency.** The charge amount is due-now (or the total) in base minor units, converted at the order's frozen `exchangeRate` via the existing `priceIn` rules (NGN nearest 50, USD 2dp), stored in `paymentAmountMinor` as **display-currency minor units**. Webhook/poll verification compares against this computed charge — not the base-currency total. |
| — | Pre-order deposit: full payment or deposit? | **Charge due-now only.** `Pay now` charges `amountDueNowMinor` (deposit % + delivery) — exactly the "Due now" figure the customer sees. `amountDueLaterMinor` stays on the order as an outstanding-balance flag for later admin/Phase-3 collection; the order is marked `paid` when the due-now charge verifies. |
| — | BACHS `billing_currency` | **Pin `billing_currency: order.currency`** on checkout create, so the amount the customer is asked to pay matches the quote shown in our UI. |
| — | BACHS statuses `ACCEPTED` / `OVERPAID` | **Never auto-fulfil.** Only a charge that comes back `SUCCEEDED` (or checkout `payment_status` `succeeded`/`paid`) with an exact amount + currency match marks the order paid. `ACCEPTED`/`OVERPAID` (and any mismatch) → HTTP 200 + `console.warn`, order left `pending_payment` for admin reconciliation. (200, not 4xx: docs say non-2xx disables endpoint delivery.) |
| — | BACHS verification | **Webhook signature from `BACHS_WEBHOOK_SECRET`** (per-endpoint signing secret from the Developer Portal — not the API key; verification fails closed until it's set). Dual detection: `X-Bachs-Signature-V2` (`t=…,v1=…`, accept any `v1` match, ±300s skew) with `X-Bachs-Signature` + `X-Bachs-Timestamp` as the v1 fallback. **Plus poll verify:** store `checkout_id` as `paymentCheckoutId`; the `[reference]` route polls `GET /v1/checkout-sessions/{id}` and fulfils on `payment_status === 'succeeded'` + amount/currency match (the return-page poller drives this). |
| — | Return-page cancellation | **Handle `cancel=1`** (our own `cancelUrl` sets it): show a "payment cancelled" state with a link back to the order instead of polling forever. Poll fetch now passes `?order=` so `[reference]` can find orders whose reference rotated. |

## 2026-10-19 — Product page: size + quantity row, direct checkout

| # | Question | Decision |
|---|----------|----------|
| — | Two CTAs on the product page vs DESIGN.md §7.5 "only one primary button per view" | **"Add to cart" stays the Champagne Gold Primary; "Proceed to checkout" uses the Secondary variant** (white fill, 1px hairline). No change to the design system. |
| — | What "Proceed to checkout" does | **Adds the current selection to the cart, then navigates to `/checkout`.** No size selected → the existing "Choose a size first." error (inline + toast) and no navigation. Line already at its cap → nothing is added (the cart already holds it) and we navigate only. Disabled only when the ring is sold out. |
| — | Both buttons side by side at every width? | **Side by side from `sm` (640px) up; stacked below it.** Two labels will not fit on one line at phone width (~312px), and each label would wrap inside a 9999px pill. |
| — | Mobile sticky bottom bar (DESIGN.md §8.3) | **Left unchanged** — one gold jump link to `#buy`, where both buttons now sit. |
| — | Verification tooling | **`agent-browser` installed** (`npm i -g --prefix ~/.local`, then `agent-browser install` for Chrome) with the client's approval, for click-through checks during `next dev`. Not a project dependency — nothing added to `package.json`. |

## 2026-10-19 — Payments: charge amount/currency mismatch, both gateways

| # | Question | Decision |
|---|----------|----------|
| — | Paystack amount/currency mismatch — HTTP 400 or 200? | **200 + `console.warn`, order left `pending_payment`**, matching the BACHS rule recorded 2026-10-18. Non-2xx answers are retried by Paystack and can get the endpoint disabled after repeated failures, so a genuinely short/over payment would retry forever. It must never fulfil either way, so we acknowledge and flag it for admin reconciliation. (`src/app/api/payments/webhook/route.ts`.) |
| — | The sandbox orders already charged the wrong amount (base total sent as display-currency minor units) | **Left as they are — no reconciliation or data fix.** Affects sandbox rows only; the corrected charge applies to orders created after the fix. |

## 2026-10-19 — Storefront polish: recorded pivots (retrospective)

Client pivots and plan-approved changes from the homepage, product-page and nav
rework, recorded here retroactively (the code carried them first).

| # | Question | Decision |
|---|----------|----------|
| — | Canvas texture: keep the dot lattice (2026-10-17) or something else? | **Irregular grain** — client instruction 2026-10-18: one full-canvas SVG `feTurbulence` (fractal noise) tinted warm ink at ≈5% opacity, replacing the lattice because it "read too regularly and competed with the content". Same canvas-only placement rule. DESIGN.md §4.6 amended. |
| — | Homepage hero: editorial split (2026-10-17) or constellation? | **Constellation restored** (client preference, 2026-10-19): centered tagline + supporting line + gold "Shop rings" CTA beside the pre-order text link, with up to four floating featured-ring cards around the copy (two above the headline on mobile; cards are aria-hidden decoration). Supersedes the editorial split. DESIGN.md §8.1 rewritten. |
| — | Desktop nav shape? | **Three items** (approved plan): a Categories **dropdown** (All rings + every admin category) plus "Track order" and "Pre-order"; the mobile sheet mirrors the same list. Supersedes the four-links rule of 2026-10-17. DESIGN.md §7.2 amended. |
| — | Homepage below the hero? | **One Browse band** — category chips, Budget price-range group, sticky category sidebar and a 4-column product grid with empty/error states and SectionHeader meta counts. The earlier New arrivals / pre-order highlight / category-tile bands were dropped. |
| — | Product page density? | Square (1:1) gallery with thumb rail, price + availability badge on one row, quantity stepper capped by stock, two-column specs list; 2-column product grids on phones. DESIGN.md §7.10 and §8.3 amended. |
| — | Price-range control? | **Dual-thumb slider** over the catalog's price span (range logic in base currency, readout in the active currency), used in the shop filter sidebar and the homepage Budget group. DESIGN.md §7.14 amended. |
| — | Size guide link on the product page / `/know-my-size` page? | **Deferred — not built.** ProductReq.md §22 lists "Ring size guide" as a future enhancement and DESIGN.md §7.13 only allows the link when a guide exists. Awaiting an explicit scope decision (see OPEN_QUESTIONS.md). |

## 2026-10-19 — Payments: return the customer to their own origin

| # | Question | Decision |
|---|----------|----------|
| — | Where should the customer land after paying? | **On the origin they started from (`req.nextUrl.origin`) — `http://localhost:3000` in dev, the real domain in production.** Client instruction. Paystack's `callback_url` is set to this origin directly. |
| — | But BACHS rejects localhost in `success_url` — how does BACHS return to the customer's origin? | **BACHS returns to the public `APP_URL` with `&app=<the customer's origin>` appended; `/checkout/return` then 307-redirects the browser to that origin server-side.** Verified empirically against the BACHS sandbox: `{"detail":"success_url must be a publicly accessible URL (localhost is not allowed)"}`. Paystack was verified to *accept* a localhost callback. |
| — | Why a server-side redirect rather than handling it in the return page's client component? | **Because the redirect must not depend on client hydration.** During this incident the tunnel return page rendered but its poll did not run; a server 307 is immune to that. The redirect target is accepted only when it is a valid http(s) loopback URL, preventing an open redirect. |
| — | Is the tunnel still required for BACHS in dev? | **Yes — BACHS needs a public return URL, so `APP_URL` must stay a live public origin (cloudflared quick tunnel) while testing BACHS.** The quick tunnel URL is ephemeral: if it is revoked, BACHS returns go nowhere. A stable host (real hosting) removes this fragility (OPEN_QUESTIONS #1/#21). Paystack needs no tunnel. |
| — | Verification tooling | **agent-browser is installed** (`~/.local/bin/agent-browser`) with the client's approval, used for the click-through checks. `CHECKOUT_*` — not a project dependency. |

## 2026-10-19 — Canvas pattern: one grain, on every page

| # | Question | Decision |
|---|----------|----------|
| — | What should the site's background pattern be? | **Keep the existing irregular `feTurbulence` grain, make it clearly noticeable, and apply it on every page.** Client instruction: "a pattern background, an irregular pattern … replicate it across all pages." |
| — | Which pages count as "all pages"? | **Storefront, account/auth AND the admin dashboard.** Implemented once in the root layout (`PatternBackground`), so it is by definition every page. |
| — | How strong? | **Clearly noticeable but still background.** Achieved by steepening the grain's alpha curve (`feComponentTransfer`) rather than raising opacity — measured luminance σ on a plain canvas region rose from ≈2.6 to ≈6.4 while the average tint stayed the same (no muddying of the ivory). Client chose this over "very subtle" and "quite pronounced". |
| — | Why not a `fixed` layer? | **Kept `absolute`** (the grain scrolls with the page, as the existing storefront grain did). A `fixed` layer would be cheaper to rasterise but changes the feel to a static screen texture; not asked for. |
| — | Irregular, not a grid | **The grain is fractal noise and must never read as a repeating grid** — that is exactly why the earlier regular gold lattice (2026-10-17) was rejected. Recorded in DESIGN.md §4.6. |

## 2026-10-19 — Product page: density pass (size dropdown, description, details)

| # | Question | Decision |
|---|----------|----------|
| — | Sizes: pill chips (DESIGN.md §7.13) or a dropdown? | **Native dropdown** (client instruction), 48px pill-shaped, label above, chevron on the right, unavailable options disabled and suffixed "(unavailable)". Explicitly overrides §7.13's "row of pill chips" rule, which wrapped and ate vertical space; §7.13 and §8.3 amended. |
| — | Size and quantity layout? | **Equal halves of one row** (`grid sm:grid-cols-2`), stacking to one column on phones. |
| — | Primary CTA wording for pre-orders? | **"Add to cart" for both in-stock and pre-order** (client instruction). Supersedes the earlier "Pre-order now" label; availability is conveyed by the badge and arrival line, not the button. Applied to the panel and the mobile sticky bar. |
| — | Where does the description go? | **Directly under the price**, before the buy controls, so the story reads before the size/quantity/buttons. |
| — | The Details/specifications block? | **Plain two-column definition list, no card.** The white 28px card "does not look good" (client); row padding 14px → 10px. |
| — | Overall vertical rhythm in the right column? | **16px between blocks** (`space-y-4`, down from 24px), and the purchase status line no longer reserves a blank line when it has nothing to say. |
| — | Dead `size-selector.tsx`? | **Left in place pending an explicit delete decision** (it is imported nowhere and superseded by the panel's dropdown). |

## 2026-10-19 — Headings: Playfair Display replaces Cormorant Garamond

| # | Question | Decision |
|---|----------|----------|
| — | Which font for the order page title (and headings generally)? | **Playfair Display**, swapped site-wide through the single `--font-display` token (client instruction, "choose a better font for the order title"). Cormorant Garamond was rejected because its thin, high-contrast strokes read as wispy at the sizes actually used — notably a 28px confirmation heading. Playfair Display was already named as an acceptable alternative in DESIGN.md §3.1, so this resolves open question 4 rather than introducing a new face. |
| — | Why site-wide rather than only the order title? | **Because headings are governed by one token.** Patching just the order page would have made headings visually inconsistent across storefront/admin for no benefit; the client chose the site-wide swap over an order-page-only Inter fallback. |
| — | Does the serif change affect the `₦` glyph? | **No.** All prices render in Inter (sans) — no `font-display` element contains a currency amount, so DESIGN.md §3.1's Naira-glyph rule still holds. |


## 2026-10-19 — Admin commerce: orders, payments and dashboard

| # | Question | Decision |
|---|----------|----------|
| — | Where should the missing admin commerce pages come from — ProductReq.md or the code as built? | **Build against the current system.** The PRD is behind the implementation (products, payments, currency), so the UI follows the existing models and flows rather than reintroducing older specs. |
| — | Do payments get their own `Payment` / `WebhookEvent` collections? | **No.** Payment fields stay on the `Order` (`paymentGateway`, `paymentReference`, `paymentAmountMinor`, `paymentStatus`, `paidAt`). A separate payment record can be added later if webhook auditing is required. |
| — | Where do the gateway enable/disable controls live? | **Admin → Settings**, in their own "Payment gateways" card, calling `GET/PUT /api/admin/payments/gateways`. Paystack and BACHS toggle independently. |
| — | How does an order become Paid? | **Only gateway verification** (`verifyOrderPayment`). "Paid" is never offered as a manual status transition. Verification requires the gateway amount and currency to match the order. |
| — | What happens when verification reports a different amount or currency? | **Flag it.** `paymentStatus` becomes `mismatch`, the order stays `pending_payment`, and the admin sees the flag instead of silently fulfilling. |
| — | Refund workflow? | **Manual in v1.** The admin refunds in the gateway dashboard, then marks the order Refunded (order status and payment status both `refunded`), with an optional note in the timeline. |
| — | Can an order be cancelled after shipping? | **No.** Cancellation is allowed from `pending_payment`, `paid` or `processing`; shipped/delivered orders can only be refunded. |
| — | Does cancelling or refunding return stock? | **Not yet.** Stock is decremented at fulfilment, so there is nothing to return — recorded as an open question rather than silently changing inventory. |
| — | How is "total sales" defined on the dashboard? | **Gateway-confirmed payments** (`paymentStatus: paid`) excluding cancelled and refunded orders. Deposits count as the amount actually collected. USD and NGN totals are converted per order using each order's frozen rate and rounded once at the end. |
| — | How is the sales chart bucketed? | **Daily (30 days), weekly (12 weeks), monthly (12 months)**, selected by `?range=` and rendered as a hand-built bar chart — no new chart dependency. |
| — | What counts as low stock? | **2 rings or fewer in total** across sizes for published in-stock products. The fixed threshold is listed in OPEN_QUESTIONS.md pending the client's value/setting. |


## 2026-10-20 — Admin accounts and the storefront profile menu

| # | Question | Decision |
|---|----------|----------|
| — | How is a new admin added? | **An existing admin sets the email and password** in **Settings → Admins**, then shares them. No invite email, so the flow does not depend on SMTP being configured. |
| — | What can additional admins do? | **Everything.** Every admin is a full admin (products, categories, delivery, orders, payments, settings, gateways and other admins). The `staff` role stays in the schema but is unused until limited access is requested. |
| — | Can admins be removed? | **Yes**, with two server-enforced guards: you cannot remove your own account, and the last remaining admin cannot be removed. |
| — | Should a signed cookie alone grant admin access? | **No.** Every admin request revalidates the session against `AdminUser`. Removing an admin logs them out immediately; a cookie for a deleted admin is cleared and treated as signed out. |
| — | What are the storefront profile menu options? | **View user account, View back office, Log out** (client instruction). "View back office" renders only for an admin session; "View user account" links to `/account`. |
| — | Does "View back office" need a customer account too? | **No.** It is shown for an admin session on its own (HMAC cookie) or when a signed-in customer's email matches an admin, matching how the header already resolves `isAdmin`. |
| — | Admin login credentials? | **`sapphirestonestech@gmail.com` / `sapphirestore`** (client instruction). The placeholder `admin@sapphire.test` row was renamed in place. The password is weak and should be changed before any real deployment. |


## 2026-10-20 — Full-width back office, analytics and rich-text editor

| # | Question | Decision |
|---|----------|----------|
| — | Should the back office stay narrow or go full width? | **Full width.** The client asked for a "sophisticated" back office; the `max-w-5xl` cap was removed and the panel is now a responsive multi-column grid with a 64px rail. |
| — | Which charting library should we use? | **None.** Charts are hand-built SVG/HTML (`src/components/admin/charts.tsx`) so no new dependency is added and every chart can carry an accessible `sr-only` data table. |
| — | How do charts stay accessible and on-brand? | **Label + icon/count on every slice and bar** (colour is never the only signal), and only design tokens are used for fills. |
| — | Where do analytics appear? | **Full dashboard** plus **compact metric strips** on Orders and Payments, per the client's instruction. |
| — | How do charts behave on small screens? | **Charts stack**, while metric cards stay dense (more per row). |
| — | Which rich-text editor? | **Our own contenteditable editor**, not CKEditor or TipTap. A third-party editor's output would be stripped by the strict server sanitizer, and the client asked to keep it dependency-free. |
| — | Which tags may formatted descriptions contain? | The existing allowlist plus **`<u>` and `<blockquote>`** (the new toolbar controls). `<script>`, event handlers, inline `style` and `javascript:` hrefs remain stripped. |
| — | Why add `connection()` to the admin layout? | The panel reads cookies and live data, so it must render at request time. `connection()` makes that explicit and removes the "unstable value `Date.now()` while prerendering" warning from the session's timestamp check. |


## 2026-10-20 — Design system replacement (flat, dark+light, finance-derived)

| # | Question | Decision |
|---|----------|----------|
| — | The pasted finance-dashboard spec contradicts Sapphire's DESIGN.md on fundamentals (radius, shadows, accent, canvas, type). How to reconcile? | **Replace the design system.** The finance spec's *structure and tokens* become the new primary system. The old gold/ivory/serif content moves to a superseded appendix. |
| — | Scope of the replacement? | **Full platform** — storefront and back office both move to the new system (phased: DESIGN.md → tokens+theme → admin → storefront). |
| — | The spec says "no brand accent; only data/status colours." Sapphire's brief says "luxurious gold." Which wins? | **Keep gold as the sole brand accent** in both themes. This is a deliberate deviation from the pasted spec, recorded in DESIGN.md §12: Sapphire keeps one accent colour (gold) for brand/primary actions; the data colours (red/orange/green/blue/yellow) are for data and status only. |
| — | Light and dark mode? | **Both.** Theme follows the OS by default; a manual toggle overrides and is remembered (localStorage + `data-theme` on `<html>`). |
| — | Radius, elevation, type family? | **10px cards, 6px controls, 999px pills; flat (no card shadows — tone separation only); Inter only** (Playfair dropped from headings). |
| — | How should DESIGN.md be rewritten? | The finance-derived system becomes the primary spec; the old gold/ivory/serif system is kept in an appendix marked **Superseded (2026-10-20)**; the change is recorded in §12/§13. |
| — | How is the migration sequenced? | **Phased, app working at every step** (client instruction). Phase A: DESIGN.md. Phase B: tokens + theme provider/toggle. Phase C: admin shell and pages. Phase D: storefront. Pause for review after each. |
| — | How do unmigrated components keep working mid-migration? | **Legacy token aliases.** Old names (`ivory-canvas`, `champagne-gold`, `font-display`, `radius-card`, …) stay in `@theme` but resolve to the new palette, so nothing breaks before its component is migrated. |
| — | Where does the theme choice live? | **`localStorage` key `sapphire_theme`**, applied to `<html data-theme>` by an inline pre-paint guard (no flash) and kept in sync by `ThemeProvider`. No key = follow the OS. |

## 2026-10-20 — Hosting: Helicarrier (smoke deployment)

Resolves AGENTS.md §4 #2 (backend/database/hosting) and OPEN_QUESTIONS.md
Phase 1/Phase 2 "Hosting".

| # | Question | Decision |
|---|----------|----------|
| 2 | Which hosting platform? | **Helicarrier** (client instruction: "deploy via the Helicarrier MCP"). Project `sapphire`, service `sapphire-store`, plan `heli-s2`, region-neutral, Next.js builder (standalone output), git-linked to `github.com/sapphirestonestech-cell/sapphire-store` branch `main`. |
| — | Which database? | **Helicarrier managed MongoDB 7** (`sapphire-db`), private-network only (no external access). `MONGODB_URI` injected into the service via a Helicarrier reference, never pasted. |
| — | Which URL? | Free subdomain for the smoke deploy: **`https://sapphire-store.on.helicarrier.xyz`** (`APP_URL` set to match). Custom domain later, once the client owns a domain. |
| — | How is the production database seeded? | **One-shot, via the Helicarrier `db_query` MCP tool** (`scripts/seed.prod-query.js` mirrors `scripts/seed.ts`). The release-command approach (`npm run seed`) cannot work on Helicarrier: the standalone runtime image has no `scripts/`, no `tsx` and no source. Re-running the query is idempotent. |
| — | When do deploys happen? | **Manually, via `deploy_service`** on the MCP for now (auto-deploy is enabled on the service but a push did not trigger one; revisit before relying on it). |

## 2026-10-20 — Mobile width pass

Client instruction: "true full width, navbar 100%, highly responsive, keep the
existing design concept — desktop unchanged."

| # | Question | Decision |
|---|----------|----------|
| — | `DESIGN.md` says `page-width` = 80% centred, flagged **[Confirm]**. AGENTS.md wants mobile-first full screen width. Which? | **Full width below `md` with a 16px gutter; `width: 80%` restored at `≥768px`.** Desktop stays exactly as before (verified 1152px = 80% of 1440). |
| — | Currency switcher vs the Tailwind-v4 `hidden`/`inline-flex` sort bug: should the switcher hide on phones? | **No — the currency switcher stays visible at all widths.** ProductReq.md requires the switcher "always reachable from the header" and AGENTS.md a "visible switch between USD and NGN at all times". Below `sm` it compacts to symbols-only (`$`/`₦`) with `sr-only` full labels for a11y. |
| — | What about the theme toggle (same sort bug, no such requirement)? | **Hidden below `sm`** via `max-sm:hidden` (Tailwind v4 emits `.hidden` before `.inline-flex`, so `hidden sm:inline-flex` never works). Reusable pattern for any future visibility toggle: use `max-*:hidden`, not `hidden sm:*`. |

## 2026-10-21 — Paystack currency fix ("Always pay in naira") and light default

Client report: Paystack checkout failed with HTTP 403 `unsupported_currency` for
USD orders, and the storefront should default to light mode.

| # | Question | Decision |
|---|----------|----------|
| — | Why does Paystack reject USD orders? | The Paystack merchant account is **NGN-only** — a USD `initialize` returns `403 unsupported_currency`. Fix must be server-side; the browser redirect cannot change this. |
| — | How do we let international (USD-displaying) shoppers still pay with Paystack? | **New admin setting "Always pay in naira."** When ON, every charge is converted to NGN at the order's **frozen** exchange rate (`order.exchangeRate`) before being sent to either gateway; orders store the currency actually charged in `paymentCurrency` and website amounts remain in the customer's display currency. When OFF, the charge currency is the display currency and **Paystack is hidden for USD** (`SUPPORTED.paystack = ['NGN']`); BACHS still accepts both. |
| — | Which currency does the admin setting store in? | The flag lives inside the existing `payment_gateways` JSON setting as `alwaysPayInNaira` (default `false` for rows written before the field existed), parsed by `parseGatewayFlags`. |
| — | How is the frozen rate preserved for converted orders? | Conversion uses `chargeAmountForOrder(order, 'NGN')`, which converts base minor units → NGN at `order.exchangeRate`. Webhook and poll verification compare the paid amount **and** currency against `paymentCurrency` (via `chargeMatches`), so a converted order is only fulfilled when the gateway is charged exactly the naira figure we sent. |
| — | Why do admin revenue figures change? | `paymentAmountMinor` is now in `paymentCurrency`, not `currency`, so dashboard/summary revenue math reads the source currency from `paymentCurrency ?? currency` (falling back to `baseCurrency` for rows with no payment). Without this a USD order charged in naira would be double-converted. |
| — | Default theme? | **Light, always** (client instruction). The storefront no longer follows the OS `prefers-color-scheme`; `resolve()` returns `choice ?? 'light'`, the OS-follow effect and the CSS `@media (prefers-color-scheme: dark)` block are removed. Dark applies only from an explicit saved choice. |


## 2026-10-29 — Payment test/live modes and admin data scope

Client approval: "ok", "let us move". Resolves how sandbox and live payments
coexist without keeping gateway keys in the database.

| # | Question | Decision |
|---|----------|----------|
| — | Where do the test and live keys live? | **Server environment only.** The admin UI switches mode and per-gateway settings; it never accepts or displays a key. |
| — | Env var names? | `PAYSTACK_TEST_SECRET_KEY`, `PAYSTACK_LIVE_SECRET_KEY`, `BACHS_TEST_SECRET_KEY`, `BACHS_LIVE_SECRET_KEY`. The unused `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` is no longer read. **Migration exception (2026-10-29):** because Helicarrier masks existing values, live mode falls back to the legacy `PAYSTACK_SECRET_KEY` / `BACHS_SECRET_KEY` until explicit `*_LIVE_SECRET_KEY` values are set; test mode never uses them. |
| — | How is a key matched to a mode? | Prefix check: Paystack `sk_test_` / `sk_live_`; BACHS `sk_sandbox_` / `sk_live_`. A wrong-prefix key is treated as missing so a live key can never hit the sandbox (or the reverse). |
| — | What happens when the selected mode has no key? | That mode is **disabled with a reason** in Settings → Payment gateways; the gateway row stays visible. The API refuses to enable a gateway for a keyless mode. At checkout the gateway is hidden with a neutral "temporarily unavailable" note. |
| — | Where is the mode fixed for an order? | **At initialize**, stored as `Order.paymentMode` (`test` \| `live`). Later mode switches do not affect pending orders or their webhooks. Existing orders have no value and are treated as live. |
| — | BACHS base URL? | Follows the selected mode (`sandbox-api.bachs.io` for test, `api.bachs.io` for live), not `NODE_ENV`. |
| — | BACHS webhook secret? | One `BACHS_WEBHOOK_SECRET` for both modes (client decision). |
| — | What do test payments do? | They are fulfilled and tagged, but **skip stock decrement and the customer confirmation email**. |
| — | How does the back office separate test data? | A cookie-backed **Live/Test data toggle** in **Settings → Data**, independent of gateway mode. It scopes dashboard stats/recent orders, Orders list/detail, Payments list/detail and their metric strips and CSV export. Products, categories, delivery, settings and admins are unaffected. Test rows carry a "Test" badge and the Data tab shows a "Test data" chip. Moved out of the global admin header at the client's request (2026-10-29) so it is not visible on every page. |
| — | Deployment note? | 2026-10-29: test keys were added to Helicarrier and the feature deployed (deployment `1355f675`). Paystack live mode now uses the explicit `PAYSTACK_LIVE_SECRET_KEY`; BACHS live mode still reads the legacy `BACHS_SECRET_KEY` through the migration fallback until the client supplies a live BACHS key. `BACHS_WEBHOOK_SECRET` remains unset on Helicarrier, so BACHS webhooks fail closed and rely on the return-page verification. |

## 2026-10-29 — Customer-chosen USD/NGN charge currency

Client decisions: replace "Always pay in naira" with a USD permission switch;
choose currency first, then gateways; show the due-now NGN equivalent.

| # | Question | Decision |
|---|----------|----------|
| — | What replaces "Always pay in naira"? | **"Allow customers to pay in USD"** (`allowUsdCheckout`, default **false**). When off, every charge is NGN at the order's frozen rate. The retired `alwaysPayInNaira` field is ignored. |
| — | When may a customer choose USD? | Only when the store is **priced in USD**, the shopper is **viewing USD**, the admin allows USD checkout, and at least one enabled gateway with a configured key accepts USD (currently **BACHS**; Paystack is NGN-only on this merchant account). |
| — | How do currency and gateway choices interact? | **Currency first, then gateways.** USD shows only USD-capable gateways (BACHS); NGN shows every enabled NGN-capable gateway. If only one gateway is available, it is selected automatically and the currency question is hidden. |
| — | What if BACHS is off or USD is not allowed? | Force NGN, hide the currency question, and show the shopper the **due-now** naira equivalent at the order's locked rate. Paystack-only checkout works this way. |
| — | Can a disabled gateway still surface? | **No.** Checkout, the order-page Pay-now card and `POST /api/payments/initialize` all use the same server-side resolver; a disabled gateway is omitted and initialize rejects it. |
| — | Is the customer's currency choice trusted? | **No.** Initialize re-runs the resolver against the stored order and the current settings, then charges the frozen amount in the resulting currency. |

## 2026-10-29 — Client brand charter copy

Client supplied a brand charter (vision, mission, pillars, positioning). Scope
kept to storefront copy and the pillars; no new About page.

| # | Question | Decision |
|---|----------|----------|
| — | Which brand name appears on site? | **Sapphire Stones.** "Maison Sapphire" is used in the charter prose but not as the wordmark. |
| — | How does the new tagline relate to ProductReq.md §1.2? | The hero leads with **"Timeless Elegance, Exceptional Craftsmanship."** The existing affordable-luxury promise stays as `TAGLINE` and remains in the announcement bar, listing header, checkout, order confirmation, emails and SEO metadata. |
| — | Where does the motto go? | **"Crafted for Love. Created to Last."** appears in the footer, product closing card, checkout reassurance and order confirmation. |
| — | What replaces the "Why us" strip? | The four client pillars: timeless elegance, exceptional craftsmanship, trust and integrity, personalized service. "Lasting Legacy" is carried by the motto instead of a fifth column, preserving the four-column layout in ProductReq.md §5.1. |
| — | Scope of the copy refresh | Existing copy + brand pillars only. An About page was offered and declined in favour of not expanding ProductReq.md scope. |

## 2026-11-06 — Supplied logo artwork

The client supplied the final lockup (`public/brand/image.png`, 1600×474:
"SAPPHIRE STONES" in navy, "FINE JEWELRY" in gold, on white) and asked for it
to be used as the app logo.

| # | Question | Decision |
|---|----------|----------|
| — | Is this the final wordmark? | **Yes.** It resolves `DESIGN.md` §13.1; the placeholder text wordmark is retired. Artwork is the client's own, so no licensing question arises. |
| — | Navy is not in `DESIGN.md` §2.4 (gold is the only accent). | **Navy is confined to the logo artwork** — measured `#092049`. It does not become a UI token and is not used on chrome, buttons or text. Gold remains the only accent colour in the interface. |
| — | Logo on dark surfaces? The navy disappears on `#202020`. | **Ivory plate** (`--brand-logo-plate: #fbf8f3`, the artwork's own ground) behind the logo on dark surfaces. `plate="dark"` follows the theme; `plate="always"` for the footer's fixed-dark band. |
| — | Which crop where? | **Wordmark only** in the header and admin sidebar (the "FINE JEWELRY" subline is illegible below ~40px). **Full lockup** in the footer, auth cards and admin login, where there is room for the subline. |
| — | Transparency? | The supplied file has a white background. White was knocked out to alpha and the colour un-premultiplied, so no white halo appears on dark. Masters kept: `logo-full.png` / `logo-wordmark.png` + WebP. |
| — | Monogram? | `public/brand/s-monogram.svg` — a purpose-drawn variable-width "S" (gold on ink), supplied as the favicon. **Not yet wired** as the live favicon. |

## 2026-11-10 — Tagline changed

The client replaced the tagline. The new wording was already in the code as the
hero headline (`HERO_LINE`), so the two strings were merged into one.

| # | Question | Decision |
|---|----------|----------|
| — | What is the tagline now? | **"Timeless Elegance, Exceptional Craftsmanship."** It replaces "Luxurious rings at an affordable price." everywhere: announcement bar, footer, listing header, auth screens, admin login, product/checkout/order pages, SEO metadata and transactional email footers. Supersedes the 2026-10-17 tagline decision and the 2026-10-29 note that the affordable line stayed as `TAGLINE`. |
| — | Hero headline vs tagline | They are the same string. `HERO_LINE` is kept as an alias of `TAGLINE`; the hero's sub-line no longer repeats it, and the root metadata description names it once. |
| — | Does the affordable-luxury promise go away? | **Yes — removed from the site.** `POSITIONING_LINE` ("Get affordable yet luxurious rings.") is deleted; it was exported but never rendered. The "Why us" strip carries the client's pillars instead, and `ProductReq.md` §1.2 and §5.1, `DESIGN.md` and `AGENTS.md` no longer mention affordability. The brand pillars are **Timeless Elegance, Exceptional Craftsmanship, Trust & Integrity, Personalized Service, Lasting Legacy**. |
| — | Pillar copy and layout | **Titles and bodies exactly as the client supplied them** for Timeless Elegance ("We create jewelry that transcends trends and remains beautiful for generations.") and Exceptional Craftsmanship ("Every piece is selected or created with meticulous attention to quality and detail."). Trust & Integrity and Personalized Service keep the sentences already on the site. The strip **stays four columns** (ProductReq.md §5.1); Lasting Legacy remains carried by the motto "Crafted for Love. Created to Last." |
| — | Live database value | Only the constant and seed defaults changed. `scripts/seed.ts` / `scripts/seed.prod-query.js` write the new value on a fresh seed; an existing `settings.tagline` document is updated once by the client in **admin → Settings → tagline**. |

## 2026-11-10 — Photography hero

The client supplied `background.JPG` (1080×608) for the homepage hero and asked
for the brand block on the left of it.

| # | Question | Decision |
|---|----------|----------|
| — | Which image and where does it live? | **`public/hero/hero-background.jpg`**, copied from the client's `background.JPG` at the repo root (the original is left in place). Served through `next/image`, which emits the responsive widths and WebP/AVIF variants; no hand-made derivatives. |
| — | Hero copy | **"Sapphire Stones"** (h1), **"Fine jewelry"** in gold, then the official tagline **"Timeless Elegance, Exceptional Craftsmanship."** The client's typed "Timeless, Elegance, exceptional craftsmanship" was confirmed to be a typo. |
| — | What happens to the old hero? | The floating product cards, the descriptive paragraph and the `featured` prop are **removed**; `Hero` takes no props again and `loadFeatured` is deleted. The **"Shop rings"** and **"See the pre-order collection"** calls to action stay. |
| — | Legibility over photography | **A navy scrim, `--hero-scrim: #0B1A33`**, sampled from the photograph's own velvet, with fixed white type in both themes. `DESIGN.md` has no overlay/scrim token, so this is a recorded deviation, not a new brand colour; the hero band is always dark because the image is. Contrast: white on the scrim ≈15:1, gold `--accent` ≈6:1. |
| — | Mobile behaviour | The scrim turns vertical, the image is anchored `object-[72%_50%]` so the ring stays in frame, and the two calls to action stack instead of sitting side by side. |
| — | Image resolution | 1080×608 is **below** what a full-width hero wants; it is shipped as supplied and will soften on wide screens. Replace `public/hero/hero-background.jpg` when a 2400px+ original exists. |

## 2026-11-10 — Hero overlay rebuild (frosted glass)

The client rejected the flat overlay look ("I already don't like the way it is
doing it") and re-asked for text on an overlay with the background blurred a
bit. The first pass had blurred the whole photograph 5px under a 45% wash,
which washed the photo into anonymous navy mush, and the panel was a flat
translucent box.

| # | Question | Decision |
|---|----------|----------|
| — | How much blur? | **2px on the image** under a **35% navy wash** (was 5px / 45%), so the velvet, gold bokeh and ring stay legible. The real text blurring happens on the panel itself. |
| — | What is the overlay? | A **frosted-glass panel**: `backdrop-blur-md` over a 60% `--hero-scrim` tint, a **champagne-gold hairline** (`ring-accent/40`) and `shadow-float`. `max-w-xl`, centred at every size. Without backdrop-filter support the 60% tint alone keeps white text ≈13:1. |
| — | Heading | Stays white at **600** (heaviest weight DESIGN.md defines), `text-display` 48px desktop / 32px mobile. |
| — | Band height | `min-h-[540px]` mobile / `md:min-h-[600px]` desktop so the panel breathes. |
| — | Verification | Chrome CDP at true 390/768/1440: no horizontal overflow, panel centred (offset 0px), frost `blur(12px)` applied, CTAs stacked below `sm` and side-by-side from `sm` up. The 542px panel measurement is `max-w-xl` (36rem) under the project's deliberate global `font-size: 97.087%` + `zoom: 0.97` scale-down — not a bug. |

## 2026-11-10 — Hero rebuilt as editorial type-on-image (no panel)

The client rejected the overlay panel outright ("I don't want the stupid
rectangular box on the hero") and asked for the text moved left, made big, and
a total concept change.

| # | Question | Decision |
|---|----------|----------|
| — | Concept | **Editorial type-on-image.** No panel, no box, no blur: the photograph runs crisp and full-bleed under a left-weighted navy scrim (dense where the copy sits, transparent before the ring at ~76%), so the ring and gold bokeh stay visible on the right. The oversized stacked brand name anchors the left half while the ring holds the right — that balance is what fixes the "tilted" feeling. |
| — | Headline size | **`clamp(44px, 7vw, 92px)`** via a `.hero-display` class. This supersedes the 48px `--text-display` cap from DESIGN.md §3 for the hero h1 only (client instruction: "make it big"). Documented deviation; all other type roles unchanged. |
| — | Headline shape | "Sapphire" / "Stones" on two stacked lines (`<span class="block">` per word), weight 600, white, line-height 1.04. |
| — | Everything else | Gold "Fine jewelry" (subheading role), tagline, and both calls to action unchanged; CTAs stack below `sm`. Band `min-h-[540px]` / `md:min-h-[640px]`. |
| — | Verification | Chrome CDP at true 390/768/1024/1440: no horizontal overflow, zero box styling (transparent bg, no border/radius/shadow/backdrop), h1 44→92px, copy flush to the page gutter, CTAs responsive. Note: found and fixed a wedged dev server (running since Nov 1) that was serving stale `globals.css` — custom CSS changes were invisible until restart; JSX utilities were unaffected. |

## 2026-11-10 — Hero name lockup + section spacing

The client asked why "Sapphire Stones" cannot stay on one line, with "Fine
jewelry" on the next line much bigger — it is part of the business name — and
for breathing room between the hero and the next section.

| # | Question | Decision |
|---|----------|----------|
| — | Name lockup | **"Sapphire Stones" on a single line** with **"Fine jewelry" beneath it in gold at display size** — name treatment, not a caption. Both live inside the h1: `.hero-display` at `clamp(32px, 9vw, 96px)` and `.hero-descriptor` at `clamp(22px, 4vw, 44px)` (weight 600). Viewport-unit scaling guarantees the one-line fit at every width; verified in Chrome at 320/390/768/1024/1440 (worst case 237px of text in a 289px block). |
| — | Why not bigger on phones? | At 390px a single line caps around 35px before risking wrap; larger requires stacking, which the client explicitly moved away from. |
| — | Section spacing | A `h-12 md:h-16` spacer between the hero band and the browse section (matches the existing spacer pattern before WhyUs). Measured gap: 45px mobile / 60px desktop. |

Note: the 320px horizontal overflow seen in verification is **pre-existing**
(header icon row and a browse pill overflow at very narrow widths) — proven by
testing committed HEAD with the hero stashed; not introduced by the hero work.

## 2026-11-10 — Mobile hero scrim (background vs text)

The client reported that on mobile the background photograph interferes with
the hero text.

| # | Question | Decision |
|---|----------|----------|
| — | Cause | The scrim was left-weighted and horizontal by design (dense navy left, transparent by 76% across) for the desktop layout. On phones the one-line name lockup spans ~70% of the width, so the tail of "Sapphire Stones" sat over the raw photograph where the scrim had already faded. |
| — | Fix | **Below `md` the scrim turns vertical and covers the band edge to edge**: 92% navy at the top, 84% at the middle, 93% at the bottom — the same treatment the first photographic hero used on phones. Desktop (≥768px) is unchanged. |
| — | Contrast | 84% navy over the photo's brightest cream blends to ≈ rgb(46,57,75): white type ≈ 11:1, gold "Fine jewelry" ≈ 4.7:1 (large bold text needs 3:1). Both pass. |
| — | Verification | Chrome CDP at true 320/390/767/768/1440: mobile widths serve the vertical gradient (stops 0.92/0.84/0.93 confirmed in computed style), desktop serves the unchanged 90deg gradient, name stays one line at every width. |

Note: the dev server's CSS watcher wedged twice more during this task (serving
stale `globals.css` after edits); each was resolved by restarting `next dev`.
If hero styles ever look wrong in development, restart the dev server before
judging the code.

## 2026-11-10 — Unblocking the Helicarrier production deploy

The client asked me to deploy the latest commit; four production deploys were
failing on Helicarrier. Root causes, all from the email-marketing WIP commit
(9fbd554), and fixes:

| # | Question | Decision |
|---|----------|----------|
| — | Cause 1 | `npm run build` (what Helicarrier runs) failed type-check on `audience.ts(1,25)`: `FilterQuery` is not exported by the installed mongoose 9.11.2 — it was removed/renamed (`QueryFilter`). Dev server runs fine because it skips type-checking. |
| — | Fix 1 | Reuse the repo's own `OrderFilter` type (`Parameters<typeof sanitizeFilter<OrderDoc>>[0]` = mongoose 9's `QueryFilter<OrderDoc>`, already proven in `src/lib/admin/orders.ts`) instead of importing an internal mongoose type name. Type-only change, no behavior change. |
| — | Cause 2 | `email-ckeditor-inner.tsx(104,26)`: a plain function `(editor: ClassicEditor) => void` is not assignable to CKEditor's `PluginConstructor<Editor>`. |
| — | Fix 2 | Convert it to a class extending CKEditor's `Plugin` with an `init()` that registers the Cloudinary upload adapter — the canonical CKEditor 5 shape (exactly how SimpleUploadAdapter registers). Same runtime behavior, type-correct. |
| — | Cause 3 | With types fixed, the build's static generation failed on `/unsubscribe`: the page awaits `searchParams` (URL token) at top level, so Next.js 16 refuses to prerender it ("uncached or runtime data during prerendering"). |
| — | Fix 3 | `export const instant = false` on the unsubscribe page — the codebase's established convention for inherently dynamic pages (checkout/return, sign-in, account, admin panel). The page now renders on demand (ƒ), correct for a token page. |
| — | Verification | `npm run build` passes fully: compiled successfully, all 71 routes generated. `tsc --noEmit` and `eslint` clean on all three changed files. |

## 2026-11-15 — Customer back-office access and new-order alerts

The client asked to (1) see the list of users, (2) grant or revoke admin access
from that list, and (3) receive an email whenever a customer buys.

| # | Question | Decision |
|---|----------|----------|
| — | Which "users" does the list show? | **Registered storefront customers only.** Guest checkouts have no account to grant access to, so they stay out of the list. |
| — | How does a promoted customer sign in to the back office? | **Reuse their storefront login.** Granting creates a linked `AdminUser` row with the customer's email and current password hash; the same password works at `/admin/login` and Google-only accounts use Continue with Google. No second password. |
| — | What happens on revoke? | **Delete the linked admin row only.** The customer account, orders and addresses are untouched. The existing guards still apply: no self-revocation and never the last admin. |
| — | What if the customer changes their storefront password? | The linked admin row is updated after a password reset, so the two never drift apart. |
| — | Who receives new-order email? | **Every admin account gets a copy.** This includes customers promoted from the Customers page. |
| — | When is the alert sent? | **Only after server-side payment verification** (same once-only point as the customer confirmation email). Test-mode payments remain silent, matching the existing rule. |
| — | Where is the order link in the email? | Deep link to `/admin/orders/<id>` using `APP_URL`, the same public-origin rule as the payment redirects. |

## 2026-11-15 — One canonical origin for the whole site (Google sign-in fix)

Production logs showed `[auth][error] InvalidCheck: pkceCodeVerifier value
could not be parsed` on `/api/auth/callback/google`, so customers could not
sign in with Google.

| # | Question | Decision |
|---|----------|----------|
| — | Cause | Auth.js pins every OAuth URL to `AUTH_URL` (`https://sapphirestones.online`) and stores the PKCE verifier in a **host-only** cookie on whichever host started the sign-in. Visitors on `www.sapphirestones.online` or `sapphirestone.on.helicarrier.xyz` had the cookie set on that host, but Google returned them to the `AUTH_URL` host, where the cookie does not exist. Auth.js wraps "cookie was missing" into exactly that error. |
| — | Fix | **All page navigations are redirected (308) to the canonical origin**, taken from `AUTH_URL` then `APP_URL`. Cookie, OAuth redirect URI and page host are then always the same host. |
| — | Scope | Only GET/HEAD requests that accept `text/html` move. API calls, gateway webhooks and platform probes (which send `Accept: */*`) are served on whatever host they were sent to. |
| — | Safety | Redirects only apply when the canonical origin is `https` with a dotted host, so local dev (`http://localhost:3000`) and LAN/tunnel addresses are never bounced. |
| — | Alternative rejected | Removing `AUTH_URL` so Auth.js follows the request host. It would depend on every hostname being registered in the Google OAuth client, and would leave the storefront reachable on several hostnames (duplicate SEO, split sessions). |
| — | Verification | Unit tests for the redirect rules; `next build` reports the proxy; `next start` with `AUTH_URL=https://sapphirestones.online` returns 308 to the canonical URL for www/helicarrier page loads and 200 for API calls and canonical-host page loads. |


## 2026-11-16 — Items-only checkout, accurate emails, WhatsApp support

The client asked that the order email match what the gateway actually charged,
that delivery no longer be collected at checkout (details still required), and
that customers be able to reach support on WhatsApp.

| # | Question | Decision |
|---|----------|----------|
| — | Is delivery collected at checkout? | **No.** Customers pay for the rings only (full price, or the pre-order deposit). The item balance for deposits stays due later. |
| — | How is the delivery fee shown to customers? | **Not at all.** No fee appears in checkout, the order page, emails or the product delivery estimator. The admin-defined fee is still computed and stored on the order for the back office only. |
| — | Do pre-order deposits stay? | **Yes.** The deposit is charged now and the remaining item balance later; only delivery was removed from the amount collected. |
| — | What amount must the email show? | **The exact gateway charge:** `paymentAmountMinor` in `paymentCurrency`, as recorded at initialize. The email never recomputes the paid figure from `totalMinor`. |
| — | Why were emails wrong before? | Order `*Minor` fields are stored in the store's **base** currency, but the email printed them with the display currency's symbol and never applied the frozen exchange rate. Emails now convert with `priceIn(base → display @ order.exchangeRate)` before formatting. |
| — | Which WhatsApp number and message? | **+234 907 546 6201** (`wa.me/2349075466201`), prefilled "Hi Sapphire Stones, I'd like help with my order." |
| — | Where does WhatsApp appear? | An inline "Chat with support on WhatsApp" link in checkout (before payment) and on the order-confirmation page, plus a right-side floating button on every storefront page. |
| — | Where is the number configured? | `NEXT_PUBLIC_WHATSAPP_NUMBER` (local `0907…` or international `+234…`; a leading 0 is converted to 234). It is public by design. Unset hides both links rather than rendering a dead link. |


## 2026-12-10 — Free-text delivery address at checkout

The client wanted customers to type their own delivery address, with a note that
delivery is arranged after the order, and asked to confirm delivery is never
part of the amount paid.

| # | Question | Decision |
|---|----------|----------|
| — | How is the delivery location collected? | **Keep the admin location dropdown and add a required free-text "Delivery address" field.** The dropdown still selects an admin-defined location (drives the delivery-days estimate and the back-office fee record); the address is added separately on top, not a replacement. |
| — | Is the delivery address required? | **Yes.** Server-validated, trimmed, whitespace-collapsed, capped at 300 characters. Snapshotted onto the order (`location.address`) so later edits never change history. |
| — | Exact checkout note copy? | **"Delivery fee is not included. The mode of delivery will be discussed after your order, depending on the preferred method you choose."** (cleaned up from the client's draft, typos fixed). |
| — | Where does the note appear? | **Checkout only**, in the Delivery section under the address field. |
| — | Is delivery in the amount paid? | **No — confirmed already true** (DECISIONS 2026-11-16). The gateway charges `amountDueNowMinor` (goods only, or the pre-order deposit); `deliveryTotalMinor` is stored for the back office and never charged. |
| — | Where is the address shown? | Order confirmation page, track-order page, admin order detail, admin CSV export, customer and admin order emails. Legacy orders without an address fall back to the city/region/country line. |


## 2026-12-10 — Support contact inside the checkout note

| # | Question | Decision |
|---|----------|----------|
| — | Where do checkout enquiries go? | Inside the delivery-fee note: "Questions about your order? Chat on WhatsApp or call +234 907 546 6201." Both links use the same configured line (`NEXT_PUBLIC_WHATSAPP_NUMBER`). |
| — | How does the call link behave? | `tel:+2349075466201` — tapping opens the phone dialler with the number pre-filled (client request). |
| — | Number display format? | `+234 907 546 6201` via `formatSupportNumber` (Nigerian numbers spaced; other countries fall back to the plain international form). |
| — | Fallback? | If no number is configured, the sentence ends at "…preferred method you choose." — no dead links. |


## 2026-12-10 — Homepage promotions (admin-uploaded hero banners)

The client asked for the homepage hero to become admin-managed sale/promo
banners, with the end-of-year sale artwork as the first banner.

| # | Question | Decision |
|---|----------|----------|
| — | Where do promotions live? | A dedicated **Promotions** page in the admin (`/admin/campaigns`), separate from products. Each promotion is one banner: name (admin-only), image description (alt text), desktop image (required), mobile image (optional), link (optional), show/hide, order. |
| — | One banner vs several? | **Exactly one active promotion renders as a still hero — not a carousel. Two or more render as a carousel** (8 s auto-advance, arrows, dots, pause, swipe). Zero active promotions fall back to the original brand hero. |
| — | Are promotions obvious on the storefront? | Yes — an active promotion replaces the brand hero at the very top of the homepage and is clickable when a link is set. |
| — | Desktop vs mobile artwork? | Desktop image required; **mobile image optional**. Without one, phones get a right-focused square crop of the desktop artwork. |
| — | Accessibility? | Alt text required on upload; non-active slides are `inert`; carousel pauses on hover/focus and honours `prefers-reduced-motion` (no autoplay, no transition); slide changes announced to screen readers. |
| — | Launch content? | The supplied end-of-year sale artwork seeded as "End of the Year Sale 2026" linking to `/shop` via `npm run seed:campaign` (idempotent). |


## 2026-12-10 — Dev server back on port 3000 (Google sign-in fix)

Google admin sign-in failed with `state_not_found` from
`localhost:3000/api/auth/error`: Sapphire had been moved to port 4000 while
`AUTH_URL`/`APP_URL` still said `localhost:3000`, so Auth.js built the OAuth
callback for port 3000 — where the unrelated Layovr app was listening and
found no state cookie.

| # | Question | Decision |
|---|----------|----------|
| — | Which port runs Sapphire in dev? | **Port 3000** (matching `AUTH_URL`, `APP_URL`, and the redirect URI registered in the Google Cloud OAuth client). The Layovr dev server on 3000 was stopped to free the port. |
| — | How was it fixed? | Stopped Layovr (PID 75362), started Sapphire on 3000. An interim change pointing `AUTH_URL`/`APP_URL` at `:4000` was reverted; `:4000` would have required adding a new redirect URI in Google Cloud Console. |
| — | What still needs doing? | If Layovr is needed simultaneously, Sapphire must move to another port and `AUTH_URL`/`APP_URL` plus a Google Console redirect URI must be updated together. |


## 2026-12-10 — Shorter promotion hero

The client said the homepage sale banner (the promotion carousel) was too tall
and "did not look good enough".

| # | Question | Decision |
|---|----------|----------|
| — | Which hero? | The **promotion carousel** (the active end-of-year-sale banner), not the brand hero. |
| — | New height? | Mobile **4:3** (was 1:1 — ~293px tall on a 390px phone, was ~390px); desktop **3:1 capped at 480px** (was 2:1 capped at 760px — ~480px on a 1440px screen, was ~720px). `object-cover` crops the slide, so images never distort. |
| — | Brand hero type size? | **Unchanged** — the "Sapphire Stones" lockup still scales to 96px; only the carousel shrank. |


## 2026-12-10 — Admin upload guidance matches the new hero crop

| # | Question | Decision |
|---|----------|----------|
| — | What does admin tell the admin to upload? | Desktop banner: **1920 × 640 px (3:1) or larger** (was 2000 × 1000, 2:1); mobile: **1200 × 900 px (4:3)** (was 1200 × 1200 square). The form preview and campaign-list thumbnails now crop at the same ratios so the admin sees the real result (`src/components/admin/campaigns-manager.tsx`). |
| — | Server validation? | Unchanged — uploads still accept any JPG/PNG/WebP; the ratios are guidance, and `object-cover` crops gracefully. |


## 2026-12-11 — WhatsApp button raised on phones

| # | Question | Decision |
|---|----------|----------|
| — | The floating WhatsApp button covered the checkout "Place order" button at the bottom of the page on phones. Fix? | **Move the button up** (client's choice of three options): on phones it now floats 96px from the bottom (`bottom-24`), clearing a 48px CTA plus page padding. Desktop keeps its original corner position (`md:bottom-6`). |
