// ── Block A output (IdeaProfile) ────────────────────────────────────────────

export interface IdeaProfile {
  name: string;
  one_liner: string;
  problem: string;
  target_customer: { segment: string; geography: string[] };
  current_alternative: string;
  business_model_guess: string;
  unit_costs: Array<{ driver: string; cost_per_unit: number; unit: string; currency: string }>;
  founder_expectations: { market_size: string; competitors: string[]; revenue_goal: string };
  stage: string;
  round: number;
  confirmed_by_user: boolean;
}

// ── Block B output (MarketReport + BuildDecision) ────────────────────────────

export interface CompetitorTier {
  name: string;
  price: number | null;
  currency: string | null;
  billing_period: string;
  unit: string | null;
}

export interface Competitor {
  name: string;
  url: string;
  positioning: string;
  target_customer?: string | null;
  pricing: { model: string; tiers: CompetitorTier[] };
  sources: string[];
}

export interface MarketSize {
  metric: "TAM" | "SAM" | "SOM";
  value: number;
  currency: string;
  year: number;
  source: string;
  scope: string;
}

export interface MarketReport {
  competitors: Competitor[];
  market_size: MarketSize[];
  signals: Array<{ claim: string; source: string }>;
  conflicts: Array<{ claim: string; sources: string[] }>;
  coverage_met: boolean;
  unknowns: string[];
  reasoning_summary: string;
}

export interface DecisionMetrics {
  direct_competitors: number;
  strong_direct_competitors: number;
  paid_competitors: number;
  free_only_competitors: number;
  currency: string;
  unit_cost: number | null;
  price_floor: number | null;
  market_prices: { count: number; min: number; median: number; max: number } | null;
  founder_price: number | null;
}

export interface BuildDecision {
  decision: "build" | "iterate";
  scores: Record<string, number>;
  justifications: Array<{ dimension: string; text: string; sources: string[] }>;
  questions_for_founder: string[];
  suggested_changes: string[];
  reasoning_summary: string;
  level: string;
  metrics: DecisionMetrics;
  flags: Array<{ dimension: string; kind: string; reason: string; advice: string }>;
  round: number;
}

// ── Block C input: what Tommy sends us ───────────────────────────────────────

/** "existing": the founder already has a site, so none is generated. */
export type LandingMode = "new" | "existing";

/** How the founder wants to charge. Downloads are always bought once. */
export type Billing = "subscription" | "one_time";

export interface BlockBPayload {
  mode?: LandingMode;
  /** Defaults to "subscription". */
  billing?: Billing;
  /** Founder's wishes for the look, in their own words. */
  style?: string;
  profile: IdeaProfile;
  report?: MarketReport;
  decision: BuildDecision;
}

// ── Block C output: prices by code, words by Claude ──────────────────────────

export interface PricedTier {
  price: number;
  billing_period: "monthly" | "yearly" | "one_time";
}

/** Computed by code, never by the LLM. */
export interface PriceSet {
  currency: "EUR" | "USD";
  tiers: PricedTier[];
  notes: string[]; // for the founder
}

export interface LandingContent {
  product_name: string;
  currency: string;
  tagline: string;
  hero_subtitle: string;
  primary_cta: string;
  features: Array<{
    emoji: string;
    title: string;
    description: string;
  }>;
  pricing_headline: string;
  tiers: Array<{
    name: string;
    price: number;
    billing_period: "monthly" | "yearly" | "one_time";
    description: string;
    features: string[];
    is_featured: boolean;
    cta_text: string;
  }>;
  footer_line: string;
}

// ── Creem result ─────────────────────────────────────────────────────────────

export interface CreemTier {
  tier_name: string;
  product_id: string;
  checkout_url: string;
  price: number;
  billing_period: string;
}

export interface CreemResult {
  store_id: string;
  /** Founder dashboard link. Holds the founder key, so only the founder may see it. */
  claim_url: string;
  tiers: CreemTier[];
}

export interface CreemFeature {
  name: string;
  detail: string;
}

// ── Which Creem tools fit the product ────────────────────────────────────────

export type ProductType = "software" | "download" | "service" | "physical";
export type TaxCategory = "saas" | "digital-goods-service" | "ebooks";
export type CommerceToolId = "tax" | "delivery" | "licenses" | "plans" | "affiliates" | "splits" | "disputes";

export interface CommerceTool {
  id: CommerceToolId;
  reason: string;
  recommended: boolean;
}

export interface CommercePlan {
  product_type: ProductType;
  tax_category: TaxCategory;
  why: string;
  digital_alternative: string | null;
  tools: CommerceTool[]; // most relevant first
}

/** One sale as Creem recorded it; amounts in minor units. */
export interface Sale {
  paid: number;
  currency: string;
  tax: number | null;
  country: string | null;
  refunded: number | null;
  product: string | null;
  file: string | null;
  license: boolean;
}

export interface FeedEvent {
  id: string;
  type: string;
  at: string;
  product: string | null;
  amount: number | null; // minor units
  currency: string | null;
}

// ── Lovable handoff ──────────────────────────────────────────────────────────

export interface DesignTokens {
  scheme: "light" | "dark";
  background: string;
  surface: string;
  text: string;
  accent: string;
  accent_text: string;
  display_font: string;
  body_font: string;
  corners: string;
  density: string;
}

export interface DesignBrief {
  // Absent on landings saved before designs were structured.
  rationale?: string;
  boldness?: number;
  boldness_reason?: string;
  tokens?: DesignTokens;
  layout_concept?: string;
  layout_signature?: string;
  sections?: string[];
  audience_scene: string;
  visual_direction: string;
  palette: string;
  typography: string;
  hero_concept: string;
  signature_interaction: string;
  avoid: string[];
}

export interface LovableHandoff {
  prompt: string;
  url: string;
  brief: DesignBrief | null;
}

// ── Full API response ─────────────────────────────────────────────────────────

export interface GenerateLandingResponse {
  id: string;
  founder_url: string;
  content: LandingContent;
  creem: CreemResult;
  lovable: LovableHandoff;
  siteError?: string;
  /** How the price was set. For the founder only. */
  pricing_notes: string[];
}
