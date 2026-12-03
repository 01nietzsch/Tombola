import type { Billing, DecisionMetrics, LandingContent, PricedTier, PriceSet, ProductType } from "@/app/types";

// Conservative assumptions for the floor check; Creem works out the real tax and fee.
export const VAT_ASSUMPTION = 0.255; // Finland's standard rate
const FEE_RATE = 0.039;
const FEE_FIXED = 0.4;

/** What the founder keeps of a tax-inclusive price. */
export function netOf(price: number): number {
  return price / (1 + VAT_ASSUMPTION) - price * FEE_RATE - FEE_FIXED;
}

export function grossFor(net: number): number {
  return (net + FEE_FIXED) / (1 / (1 + VAT_ASSUMPTION) - FEE_RATE);
}

const YEARLY_DISCOUNT = 0.15;
const ROUNDING = 1e-6; // ignores floating-point noise

const positive = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null;
const toCents = (n: number) => Math.ceil(n * 100 - ROUNDING) / 100;
const atLeastOne = (n: number) => Math.max(1, toCents(n)); // checkPricing refuses less

/** Same inputs, same prices. Throws a message for the founder if no price can be worked out. */
export function setPrices(metrics: DecisionMetrics, type: ProductType, billing: Billing): PriceSet {
  const currency = metrics.currency ?? "USD";
  if (currency !== "EUR" && currency !== "USD") throw new Error(`Creem sells in EUR or USD, not ${currency}`);
  const once = type === "download" || billing === "one_time";
  const money = (n: number) => `${currency} ${n.toFixed(2)}`;
  const notes: string[] = [];
  if (!metrics.currency) notes.push("No currency was given, so prices are in USD.");

  const founder = positive(metrics.founder_price);
  // A median of competitors' recurring prices says nothing about a one-time price.
  const median = once ? null : positive(metrics.market_prices?.median);
  const floor = positive(metrics.price_floor);
  const minimum = floor === null ? null : atLeastOne(grossFor(floor));

  const anchor = founder ?? median ?? minimum;
  if (anchor === null) throw new Error("No price can be worked out: add the price you plan to charge, or your costs");
  if (founder !== null) notes.push(`Based on the price you plan to charge, ${money(founder)}.`);
  else if (median !== null) notes.push(`Based on the competitor median, ${money(median)}.`);
  else notes.push("Based only on your costs. Add the price you plan to charge for a better start.");

  let price = atLeastOne(anchor);
  if (minimum !== null && price < minimum) {
    notes.push(`Raised to ${money(minimum)} to cover your price floor after VAT and payment fees.`);
    price = minimum;
  }
  if (floor === null) notes.push("No price floor was available, so your costs were not checked.");
  if (minimum !== null && median !== null && minimum > median) {
    notes.push(`Your lowest viable price, ${money(minimum)}, is above the competitor median, ${money(median)}. Check that buyers will pay it.`);
  }

  if (once) {
    if (floor !== null && type !== "download") {
      notes.push("This one-time price covers the floor once. Ongoing costs are not included.");
    }
    return { currency, tiers: [{ price, billing_period: "one_time" }], notes };
  }

  const tiers: PricedTier[] = [{ price, billing_period: "monthly" }];
  const year = price * 12;
  const yearly = toCents(Math.max(year * (1 - YEARLY_DISCOUNT), floor === null ? 0 : grossFor(floor * 12)));
  if (yearly < year - ROUNDING) tiers.push({ price: yearly, billing_period: "yearly" });
  else notes.push("No yearly plan: covering the floor leaves no room for a discount.");
  return { currency, tiers, notes };
}

export function checkPricing(
  { tiers, currency }: LandingContent,
  metrics: DecisionMetrics,
  type: ProductType,
): string[] {
  const problems: string[] = [];
  if (currency !== "EUR" && currency !== "USD") problems.push(`Creem sells in EUR or USD, not ${currency}`);
  if (tiers.length < 1 || tiers.length > 3) problems.push(`Expected 1 to 3 tiers, got ${tiers.length}`);
  if (new Set(tiers.map((t) => t.name.trim().toLowerCase())).size !== tiers.length) {
    problems.push("Tier names must be unique");
  }
  if (type === "download" && tiers.some((t) => t.billing_period !== "one_time")) {
    problems.push("A download is bought once: every tier must be one_time");
  }
  const floor = metrics.price_floor;
  if (floor !== null && (metrics.currency ?? "USD") !== currency) {
    problems.push(`Prices are in ${currency} but the price floor is in ${metrics.currency}`);
  }
  for (const tier of tiers) {
    if (!Number.isFinite(tier.price) || tier.price < 1) {
      problems.push(`${tier.name}: price must be at least 1 ${currency}`);
      continue;
    }
    if (floor === null) continue;
    const required = floor * (tier.billing_period === "yearly" ? 12 : 1);
    const net = netOf(tier.price);
    if (net < required - ROUNDING) {
      problems.push(
        `${tier.name}: ${currency} ${tier.price} leaves ${net.toFixed(2)} after VAT and fees, below the floor of ${required.toFixed(2)}`,
      );
    }
  }
  return problems;
}
