# Block C — Progress

Owner: Vlad (`vlad` branch). This is the final stage of the pipeline: it turns
Block B's research output into a live landing page with real Creem checkout
links.

## Where Block C sits in the pipeline

```
                 ┌─ Mode 1: website URL ──┐
Intake ──────────┤                        ├── Block A: IdeaProfile
                 └─ Mode 2: interview Q&A ─┘
                                               │
                                               ▼
                       Block B (Tommy): Keenable research + MarketReport
                                               │
                                               ▼
                       BuildDecision { decision: "build", metrics }
                                               │
                                               ▼
              ┌────────────────── Block C (this work) ──────────────────┐
              │  POST /api/generate-landing                             │
              │    1. Claude Opus 5.5 writes copy + pricing             │
              │    2. Creem store, catalog, webhook (keys stay here)    │
              │    3. persist, return { id, founder_url, ... }          │
              │  GET /l/[id] renders the landing page                   │
              └─────────────────────────────────────────────────────────┘
```

Both intake modes converge on the **same `BlockBPayload`** by the time they
reach us, so Block C handles both with no branching.

## Status: working end-to-end

Verified: `POST /api/generate-landing` with the ShiftSwap example → Claude
writes copy → Creem creates 2 products + 2 live checkout URLs → stored on disk
→ `GET /l/[id]` returns HTTP 200 with the rendered page.

Claude Opus 5.5 writes the copy and brief, so `ANTHROPIC_API_KEY` is required.
The Creem sandbox endpoint is keyless.

## Files

| File | Purpose |
|---|---|
| `app/types.ts` | `BlockBPayload` (IdeaProfile + MarketReport + BuildDecision) in, `LandingContent` + `CreemResult` out. Mirrors Tommy's contracts. |
| `app/api/generate-landing/route.ts` | The pipeline: builds the copywriting prompt from profile + report + decision metrics, calls `app/lib/llm.ts` with a JSON schema, creates the Creem sandbox/products/checkouts, persists and returns. |
| `app/lib/landing-store.ts` | Disk persistence — writes `.landings/<id>.json`, reads it back. |
| `app/components/GeneratedLanding.tsx` | Template page, used when there is no generated site. |
| `app/lib/creem.ts` | Every Creem call (test API only), catalog, signature checks. |
| `app/lib/pricing.ts` | Refuses prices below the floor after VAT (25.5% assumed) and Creem fees. |
| `app/l/[id]/buy/[tier]` | Fresh checkout per click. `?units=1-100`, `?code=`. |
| `app/l/[id]/thanks`, `portal` | Signed redirect only: access key and customer portal. |
| `app/founder/[id]` | Founder dashboard: live sales, revenue, launch code, claim, go-live list, embed code. |
| `app/l/[id]/page.tsx` | Server component that loads the stored landing and renders it. |
| `app/demo/page.tsx` | Test UI — paste Block B JSON (ShiftSwap pre-loaded), click Generate, get redirected to the landing page. |

## How the pricing is decided

`setPrices` in `app/lib/pricing.ts` computes prices from `decision.metrics`; Claude only writes the words.
- Start from `founder_price`, else `market_prices.median` (subscriptions only), else the floor. None: 422 with `error`.
- Raised if needed to cover `price_floor` (unit cost / (1 − 70% margin)) after VAT and fees.
- Subscription: monthly, plus yearly at 15% off, never below the yearly floor. One-time: one tier.
- Optional `billing` in the payload: `"subscription"` (default) or `"one_time"`. Downloads are always one-time.
- `pricing_notes` explains the result on the founder dashboard. `checkPricing` is the final safety check.

## Running locally

```sh
npm install
npm run dev             # http://localhost:3000

# test
open http://localhost:3000/demo
```

`.env.local` (gitignored):
```
ANTHROPIC_API_KEY=sk-ant-...
```

## Integration for teammates

- **Tommy (Block B):** when `decision === "build"`, `POST` the full payload
  `{ profile, report, decision }` to `/api/generate-landing`.
- **Vadim (UI):** POST `{ mode, profile, report, decision }`, with `mode: "existing"` for founders who
  already have a site (no site is generated; they get buy buttons to paste) and `"new"` otherwise.
  Only `decision: "build"` is accepted. On success redirect to `response.founder_url`, which holds
  the founder's key: never log it or show it to visitors. `creem.claim_url` is the same link.
- Optional `style` (500 characters max): the founder's wishes for the look, such as "dark and playful".
  Looks only; it cannot change prices, links or claims. Show it as one optional text box.
- Set `APP_URL` when the app is not on localhost.

## The store adapts to the product

`app/lib/commerce.ts` classifies the profile (software, download, service, physical) before anything is built.
That sets the tax category, license keys or file delivery, the dashboard's "What Creem handles" cards and the
payment claims on the site. Affiliates and splits are recommended only if the profile says so in words.

- Teammates send nothing new. Physical products return 422 with `error`: show it to the founder.
- Downloads: the founder uploads a file per tier (20 MB); publishing is blocked until then.
- "Follow one sale" (`app/lib/sale.ts`) shows the newest sale's tax, file or key as Creem records them.

## Lovable builds the site (default)

`POST /api/generate-landing` writes copy and a design brief with Claude, makes the Creem store, asks Lovable
to build over MCP (`app/lib/lovable-mcp.ts`, `lovable-build.ts`) and returns at once. The founder page shows
progress, checks every Creem payment link, and publishes only when the founder presses the button. Customers
pay in Creem's pop-up; the founder claims the store in a pop-up window and sees sales in Creem.

- Once per computer: open `http://localhost:3000/lovable/connect` and log in.
- `LOVABLE_WORKSPACE_ID` is needed only with several workspaces. `SITE_BUILDER=claude` uses the page below instead.
- Builds use the workspace's credits. The button side is unchanged: POST, then redirect to `founder_url`.

## Site generation with Claude (SITE_BUILDER=claude)

After Creem, a third Claude call (`app/lib/site.ts`) writes a full HTML page.
Prices and checkout URLs are placeholders filled by code; a page missing one is
rejected, `/l/[id]` shows the template and the dashboard says why. The page is served from
`/l/[id]/site` under a sandbox CSP (opaque origin, no network, no forms).

The look comes from a design brief (`app/lib/brief.ts`): Claude invents the layout, colors and fonts
per idea; `app/lib/design.ts` checks contrast, the cream habit and repeats of recent sites, with one retry.

## Lovable handoff (hidden)

Off until access arrives: set `LOVABLE_ENABLED=true` in `.env.local` to show the
button. Prompts are still saved, so existing landings get it too.

The LLM also writes a visual brief. `app/lib/lovable.ts` combines it with Block B's
facts, the prices and the Creem product URLs into one Lovable prompt, returned
as `lovable.{prompt,url,brief}`. the founder dashboard shows a
"Build the full site in Lovable" link; the founder logs in and presses send.
`GeneratedLanding` stays as the instant preview and fallback.

- No Lovable key needed. The Creem claim token is never put in the prompt.
- If the brief fails, the prompt is still built without it.
- Prompt links do not auto-submit and return no result to the app.
- Not tested: an actual Lovable build (no login was available).
- Full automation: the MCP server at `https://mcp.lovable.dev` has
  `create_project`, `get_message` and `deploy_project`. Auth is OAuth on any
  plan, or a `Lovable-API-Key` on Business/Enterprise. Builds cost credits.

## Known notes / next steps

- Storage is flat JSON files in `.landings/` — fine for the hackathon demo;
  swap for a real DB/KV if this outlives the weekend.
- The Claude call lives in `app/lib/llm.ts`. A missing key or a failed copy call
  returns an error; there is no local fallback.
- Mode 1 (website audit) and Mode 2 (interview) differ only at intake and are
  both already handled here — no Block C changes needed.
- Not yet done: PR into `main`.
