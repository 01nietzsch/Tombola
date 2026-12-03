import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { BlockBPayload, CommercePlan, DesignBrief, LandingContent, GenerateLandingResponse, PriceSet } from "@/app/types";
import { writeBrief } from "@/app/lib/brief";
import { planCommerce } from "@/app/lib/commerce";
import { buildCatalog, createSandbox, hashKey } from "@/app/lib/creem";
import { appOrigin } from "@/app/lib/founder";
import { generateJson } from "@/app/lib/llm";
import { generateSite } from "@/app/lib/site";
import { newLandingId, recentBriefs, saveLanding, saveSecrets } from "@/app/lib/landing-store";
import { startBuild } from "@/app/lib/lovable-build";
import { buildLovablePrompt, lovableHandoff } from "@/app/lib/lovable";
import { checkPricing, setPrices } from "@/app/lib/pricing";

// ── LLM step: generate landing page copy as structured output ─────────

function buildPrompt(payload: BlockBPayload, plan: CommercePlan, prices: PriceSet): string {
  const { profile, report, decision } = payload;
  const { currency } = prices;
  const periods = prices.tiers.map((t) => t.billing_period);

  const competitorLines =
    report?.competitors
      .filter((c) => c.pricing.tiers.some((t) => t.price !== null))
      .map((c) => {
        const tiers = c.pricing.tiers
          .filter((t) => t.price !== null)
          .map((t) => `${t.name ?? "Plan"}: ${t.currency ?? currency} ${t.price}/${t.billing_period}`)
          .join(", ");
        return `  • ${c.name} (${c.positioning}): ${tiers}`;
      })
      .join("\n") ??
    decision.justifications.find((j) => j.dimension === "competition")?.text ??
    "No competitor pricing data available.";

  const marketSizeLines =
    report?.market_size
      .map((m) => `  • ${m.metric} ${m.year}: ${m.currency} ${m.value.toLocaleString()} (${m.scope})`)
      .join("\n") ?? `  • ${profile.founder_expectations.market_size}`;

  return `You are a startup copywriter. Write landing page copy for a new product based on market research.

PRODUCT:
- Name: ${profile.name}
- What it does: ${profile.one_liner}
- Problem it solves: ${profile.problem}
- Who it's for: ${profile.target_customer.segment} customers in ${profile.target_customer.geography.join(", ")}
- What they use today: ${profile.current_alternative}
- Business model: ${profile.business_model_guess}

COMPETITORS AND THEIR PRICING:
${competitorLines}

MARKET SIZE:
${marketSizeLines}

PRICES (already set; you only write the words around them):
${prices.tiers.map((t) => `- ${t.billing_period}: ${currency} ${t.price}`).join("\n")}

RULES:
- Tagline: punchy, max 10 words, about the outcome, no "AI-powered" buzzwords
- Written for the people in "Who it's for", in their own words
- 4 feature cards, each addressing a real pain from the product description
- Write one tier for each entry in PRICES. Buyers can buy several units at checkout, so never describe a tier as several units
- Never write an amount of money, percentage or saving anywhere: prices are shown separately
${periods.includes("yearly") ? "- The yearly tier is the same plan as the monthly one, paid once a year. Say so plainly, promise nothing extra and give it a different name\n" : ""}${periods.includes("one_time") ? `- This is bought once. Never call it a plan or subscription${plan.product_type === "download" ? ". If PRODUCT names several packs, sell only the first one named" : ""}\n` : ""}- Never invent customer counts, testimonials, compliance claims, support hours, free plans or free trials
- Feature cards and tier features may only describe what PRODUCT states or directly implies. A short list is better than invented capabilities
- Keep all copy short and confident`;
}

// Claude structured output requires additionalProperties: false on every object
const TIER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    description: { type: "string" },
    features: { type: "array", items: { type: "string" } },
    cta_text: { type: "string" },
  },
  required: ["name", "description", "features", "cta_text"],
};

/** Tiers are keyed by billing period, so Claude can neither add nor drop one. */
const landingSchema = (periods: string[]) => ({
  type: "object",
  additionalProperties: false,
  properties: {
    product_name: { type: "string" },
    tagline: { type: "string" },
    hero_subtitle: { type: "string" },
    primary_cta: { type: "string" },
    features: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          emoji: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
        },
        required: ["emoji", "title", "description"],
      },
    },
    pricing_headline: { type: "string" },
    tiers: {
      type: "object",
      additionalProperties: false,
      properties: Object.fromEntries(periods.map((p) => [p, TIER_SCHEMA])),
      required: periods,
    },
    footer_line: { type: "string" },
  },
  required: [
    "product_name", "tagline", "hero_subtitle", "primary_cta",
    "features", "pricing_headline", "tiers", "footer_line",
  ],
});

type TierCopy = Pick<LandingContent["tiers"][number], "name" | "description" | "features" | "cta_text">;
type LandingCopy = Omit<LandingContent, "currency" | "tiers"> & { tiers: Record<string, TierCopy> };

/** Claude writes the words and code adds the prices; one chance to correct what the check refuses. */
async function writeCopy(payload: BlockBPayload, plan: CommercePlan, prices: PriceSet): Promise<LandingContent> {
  const prompt = buildPrompt(payload, plan, prices);
  const schema = landingSchema(prices.tiers.map((t) => t.billing_period));
  const write = async (correction = ""): Promise<LandingContent> => {
    const copy = await generateJson<LandingCopy>(prompt + correction, schema);
    return {
      ...copy,
      currency: prices.currency,
      tiers: prices.tiers.map((t, i) => ({ ...copy.tiers[t.billing_period], ...t, is_featured: i === 0 })),
    };
  };
  let content = await write();
  let problems = checkPricing(content, payload.decision.metrics, plan.product_type);
  if (problems.length) {
    content = await write(`\n\nYour last copy was refused. Fix:\n- ${problems.join("\n- ")}`);
    problems = checkPricing(content, payload.decision.metrics, plan.product_type);
  }
  if (problems.length) throw new Error(`Pricing refused: ${problems.join("; ")}`);
  return content;
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const payload: BlockBPayload = await req.json();

    if (!payload.profile || !payload.decision) {
      return NextResponse.json(
        { error: "Request must include profile and decision from Block B" },
        { status: 400 }
      );
    }
    if (payload.decision.decision !== "build") {
      return NextResponse.json({ error: "Only a build decision can be built" }, { status: 400 });
    }
    const billing = payload.billing ?? "subscription";
    if (billing !== "subscription" && billing !== "one_time") {
      return NextResponse.json({ error: "billing must be subscription or one_time" }, { status: 400 });
    }
    const existing = payload.mode === "existing";
    const claudeSite = !existing && process.env.SITE_BUILDER === "claude";

    // What is sold decides the store, so it comes first.
    const plan = await planCommerce(payload);
    if (plan.product_type === "physical") {
      const idea = plan.digital_alternative ? ` You could sell this instead: ${plan.digital_alternative}` : "";
      return NextResponse.json({ error: `Creem doesn't allow physical products.${idea}` }, { status: 422 });
    }

    let prices: PriceSet;
    try {
      prices = setPrices(payload.decision.metrics, plan.product_type, billing);
    } catch (err) {
      return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 422 });
    }

    // Step 1: the LLM writes the landing page copy
    // The brief only improves the site, so losing it must not fail the run.
    const [content, brief] = await Promise.all([
      writeCopy(payload, plan, prices),
      existing
        ? null
        : recentBriefs().then((recent) => writeBrief(payload, recent)).catch((err): DesignBrief | null => {
            console.error("Design brief failed:", err);
            return null;
          }),
    ]);

    // Step 2: Creem store, catalog and webhook. Keys stay on the server.
    const id = newLandingId();
    const sandbox = await createSandbox();
    const { tiers, features, webhook } = await buildCatalog(sandbox.apiKey, id, content, plan);
    const founderKey = randomBytes(24).toString("base64url");
    await saveSecrets(id, {
      apiKey: sandbox.apiKey,
      claimToken: sandbox.claimToken,
      expiresAt: sandbox.expiresAt,
      founderKeyHash: hashKey(founderKey),
      webhook: webhook && { id: webhook.id, secret: webhook.secret },
      features,
    });
    const founderUrl = `${appOrigin(req)}/founder/${id}/open?key=${founderKey}`;
    const store = { store_id: sandbox.storeId, tiers };
    const creem = { ...store, claim_url: founderUrl };

    const lovable = lovableHandoff(buildLovablePrompt(payload, content, creem, brief, plan), brief);

    // Step 3: Claude builds the site. The copy and Creem store are kept if it fails.
    let html: string | undefined;
    let siteError: string | undefined;
    try {
      if (claudeSite) html = await generateSite(payload, content, id, brief, plan);
    } catch (err) {
      siteError = err instanceof Error ? err.message : String(err);
      console.error("Site generation failed:", err);
    }

    await saveLanding({
      id, content, creem: store, mode: existing ? "existing" : "new", commerce: plan, lovable, html, siteError,
      pricing_notes: prices.notes,
    });
    // Lovable builds in the background; the founder page follows it.
    if (!existing && !claudeSite) await startBuild(id);

    const response: GenerateLandingResponse = { id, founder_url: founderUrl, content, creem, lovable, siteError, pricing_notes: prices.notes };
    return NextResponse.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
