"use client";

import { useState } from "react";
import type { Billing, GenerateLandingResponse } from "@/app/types";

// ShiftSwap example from Tommy's block-b-research output
const EXAMPLE_PAYLOAD = {
  profile: {
    name: "ShiftSwap",
    one_liner: "Shift scheduling for independent cafes where staff swap shifts among themselves and the owner only approves.",
    problem: "Owners of small cafes build the weekly rota in spreadsheets and group chats, and lose hours every week to last-minute swap requests.",
    target_customer: { segment: "smb", geography: ["Finland", "Sweden", "Germany"] },
    current_alternative: "Spreadsheets and WhatsApp groups",
    business_model_guess: "Monthly subscription per location",
    unit_costs: [{ driver: "hosting and SMS notifications", cost_per_unit: 3.5, unit: "location per month", currency: "EUR" }],
    founder_expectations: { market_size: "Tens of thousands of independent cafes in the Nordics and Germany", competitors: ["7shifts", "Deputy"], revenue_goal: "EUR 10k monthly recurring revenue within 12 months" },
    stage: "prototype",
    round: 1,
    confirmed_by_user: true,
  },
  decision: {
    decision: "build",
    scores: { market: 5, competition: 3, differentiation: 4, unit_economics: 3, willingness_to_pay: 5, founder_fit: 3 },
    justifications: [
      { dimension: "competition", text: "7 direct competitors: 7shifts, Papershift, Planday, Deputy, Shiftbase, Caspeco, Sling. 3 established/funded. Small operators complain pricing is prohibitive — there's a gap for a cheap per-location tool.", sources: ["https://7shifts.com/pricing", "https://planday.com/pricing"] },
      { dimension: "market", text: "Germany: 11,614 cafés. Sweden: 29,716 restaurant/café companies. Finland: 13,070 food service enterprises. Small independent share ~70%.", sources: [] },
    ],
    questions_for_founder: [],
    suggested_changes: [],
    reasoning_summary: "Strong market, proven willingness to pay. Opportunity in affordable per-location pricing for tiny operators.",
    level: "yes",
    metrics: {
      direct_competitors: 7,
      strong_direct_competitors: 3,
      paid_competitors: 9,
      free_only_competitors: 0,
      currency: "EUR",
      unit_cost: 3.5,
      price_floor: 11.67,
      market_prices: { count: 6, min: 2, median: 18, max: 35 },
      founder_price: null,
    },
    flags: [],
    round: 1,
  },
};

// Sample market figures, for the demo only.
const NOTES_PAYLOAD = {
  profile: {
    name: "CellNotes",
    one_liner: "A-level Biology revision notes as PDF downloads: a single-topic pack on cell biology, or the full-course bundle.",
    problem: "Students revise from scattered class notes and lose time working out what the exam needs.",
    target_customer: { segment: "consumer", geography: ["United Kingdom", "Ireland", "Finland"] },
    current_alternative: "Own class notes, free websites and printed revision guides",
    business_model_guess: "One-time purchase per PDF pack. Revenue is shared with a co-author who writes the diagrams, and student ambassadors will promote it for a commission.",
    unit_costs: [{ driver: "file hosting and support", cost_per_unit: 0.5, unit: "sale", currency: "EUR" }],
    founder_expectations: { market_size: "A-level Biology students in the UK", competitors: ["Printed revision guides"], revenue_goal: "EUR 1k in the first exam season" },
    stage: "prototype",
    round: 1,
    confirmed_by_user: true,
  },
  decision: {
    ...EXAMPLE_PAYLOAD.decision,
    scores: { market: 4, competition: 3, differentiation: 3, unit_economics: 5, willingness_to_pay: 4, founder_fit: 4 },
    justifications: [{ dimension: "competition", text: "Sample data: students already pay for printed revision guides.", sources: [] }],
    reasoning_summary: "Sample data: low unit cost and an established habit of buying revision material.",
    metrics: {
      direct_competitors: 3,
      strong_direct_competitors: 1,
      paid_competitors: 3,
      free_only_competitors: 2,
      currency: "EUR",
      unit_cost: 0.5,
      price_floor: 1.67,
      market_prices: { count: 3, min: 5, median: 14, max: 25 },
      founder_price: 9,
    },
  },
};

const EXAMPLES = { "ShiftSwap (software)": EXAMPLE_PAYLOAD, "Revision notes (download)": NOTES_PAYLOAD };

export default function DemoPage() {
  const [json, setJson] = useState(JSON.stringify(EXAMPLE_PAYLOAD, null, 2));
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [billing, setBilling] = useState<Billing>("subscription");
  const [style, setStyle] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit() {
    setStatus("loading");
    setErrorMsg("");
    try {
      const payload = { ...JSON.parse(json), mode, billing,...(style.trim() && { style }) };
      const res = await fetch("/api/generate-landing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const data: GenerateLandingResponse = await res.json();
      const founder = new URL(data.founder_url);
      window.location.assign(founder.pathname + founder.search);
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white px-6 py-12">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Block C demo</h1>
        <p className="text-gray-400 text-sm mb-8">
          Paste Tommy&apos;s Block B JSON output below and click Generate. Or start from an example.
        </p>

        <div className="flex flex-wrap gap-3 mb-4">
          {Object.entries(EXAMPLES).map(([name, payload]) => (
            <button
              key={name}
              onClick={() => setJson(JSON.stringify(payload, null, 2))}
              className="text-sm border border-gray-700 rounded-lg px-3 py-2 hover:bg-gray-800"
            >
              {name}
            </button>
          ))}
        </div>

        <textarea
          className="w-full h-80 bg-gray-900 text-green-400 font-mono text-xs rounded-xl p-4 border border-gray-800 focus:outline-none focus:border-gray-600 resize-y"
          value={json}
          onChange={(e) => setJson(e.target.value)}
          spellCheck={false}
        />

        {errorMsg && (
          <p className="mt-3 text-red-400 text-sm bg-red-950 rounded-lg px-4 py-2">{errorMsg}</p>
        )}

        <label className="mt-4 flex gap-2 text-sm text-gray-300">
          <input
            type="checkbox"
            checked={mode === "existing"}
            onChange={(e) => setMode(e.target.checked ? "existing" : "new")}
          />
          I already have a website: just add payments
        </label>

        <label className="mt-4 block text-sm text-gray-300">
          How do you charge?
          <select
            value={billing}
            onChange={(e) => setBilling(e.target.value as Billing)}
            className="mt-1 w-full bg-gray-900 text-white rounded-xl px-4 py-2 border border-gray-800"
          >
            <option value="subscription">Subscription</option>
            <option value="one_time">One-time payment</option>
          </select>
          <span className="block mt-1 text-xs text-gray-500">Downloads are always a one-time payment.</span>
        </label>

        <label className="mt-4 block text-sm text-gray-300">
          How should it look? (optional)
          <input
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            maxLength={500}
            disabled={mode === "existing"}
            placeholder="Dark and playful, like a comic. Leave empty to let Claude decide."
            className="mt-1 w-full bg-gray-900 text-white rounded-xl px-4 py-2 border border-gray-800 disabled:opacity-40"
          />
        </label>

        <button
          onClick={handleSubmit}
          disabled={status === "loading"}
          className="mt-4 w-full bg-white text-black font-bold py-3 rounded-xl hover:bg-gray-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {status === "loading" ? "Building your site, usually 1–3 minutes…" : "Generate landing page →"}
        </button>

        <p className="mt-4 text-gray-600 text-xs text-center">
          Claude → copy + design brief · Creem → checkout links · Claude → site · then the founder dashboard
        </p>
      </div>
    </main>
  );
}
