"use client";

import type { LandingContent } from "@/app/types";

interface Props {
  content: LandingContent;
  id: string;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", SEK: "kr", NOK: "kr", DKK: "kr", CHF: "Fr",
};

function currencySymbol(code: string) {
  return CURRENCY_SYMBOLS[code] ?? code + " ";
}

function periodLabel(p: string) {
  if (p === "yearly") return "/ year";
  if (p === "one_time") return " one-time";
  return "/ month";
}

export function GeneratedLanding({ content, id }: Props) {
  const sym = currencySymbol(content.currency ?? "USD");

  const checkoutUrl = (tierName: string) =>
    `/l/${id}/buy/${content.tiers.findIndex((t) => t.name === tierName)}`;

  const featuredTier = content.tiers.find((t) => t.is_featured) ?? content.tiers[0];

  return (
    <div className="min-h-screen bg-white font-sans">

      {/* ── Navbar ── */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <span className="font-bold text-lg tracking-tight">{content.product_name}</span>
        <a
          href={checkoutUrl(featuredTier.name)}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-black text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors"
        >
          {content.primary_cta}
        </a>
      </nav>

      {/* ── Hero ── */}
      <section className="bg-black text-white px-6 pt-24 pb-28 text-center">
        <h1 className="text-5xl sm:text-6xl font-extrabold leading-tight tracking-tight max-w-3xl mx-auto mb-6">
          {content.tagline}
        </h1>
        <p className="text-lg text-gray-300 max-w-xl mx-auto mb-10 leading-relaxed">
          {content.hero_subtitle}
        </p>
        <a
          href={checkoutUrl(featuredTier.name)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block bg-white text-black font-bold text-base px-8 py-4 rounded-xl hover:bg-gray-100 transition-colors"
        >
          {content.primary_cta} →
        </a>
      </section>

      {/* ── Features ── */}
      <section className="bg-white px-6 py-20">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-12 tracking-tight">What you get</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {content.features.map((f) => (
              <div key={f.title} className="bg-gray-50 rounded-2xl p-6">
                <span className="text-3xl mb-3 block">{f.emoji}</span>
                <h3 className="font-bold text-base mb-1">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section className="bg-gray-50 px-6 py-20">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl font-bold mb-2 tracking-tight">{content.pricing_headline}</h2>
          <p className="text-gray-400 text-sm mb-12">No hidden fees. Cancel any time.</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {content.tiers.map((tier) => {
              const url = checkoutUrl(tier.name);
              return (
                <div
                  key={tier.name}
                  className={`rounded-2xl p-7 text-left flex flex-col gap-5 ${
                    tier.is_featured
                      ? "bg-black text-white ring-2 ring-black"
                      : "bg-white border border-gray-200"
                  }`}
                >
                  {tier.is_featured && (
                    <span className="self-start text-xs font-bold uppercase tracking-widest bg-white text-black px-2 py-1 rounded-full">
                      Most popular
                    </span>
                  )}

                  <div>
                    <p className={`text-sm font-semibold mb-1 ${tier.is_featured ? "text-gray-300" : "text-gray-500"}`}>
                      {tier.name}
                    </p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold">{sym}{tier.price}</span>
                      <span className={`text-sm ${tier.is_featured ? "text-gray-400" : "text-gray-400"}`}>
                        {periodLabel(tier.billing_period)}
                      </span>
                    </div>
                    <p className={`text-sm mt-2 ${tier.is_featured ? "text-gray-300" : "text-gray-500"}`}>
                      {tier.description}
                    </p>
                  </div>

                  <ul className="space-y-2 flex-1">
                    {tier.features.map((f, i) => (
                      <li key={i} className="flex gap-2 text-sm">
                        <span className={tier.is_featured ? "text-green-400" : "text-green-500"}>✓</span>
                        <span className={tier.is_featured ? "text-gray-200" : "text-gray-600"}>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`block text-center py-3 rounded-xl font-semibold text-sm transition-colors ${
                      tier.is_featured
                        ? "bg-white text-black hover:bg-gray-100"
                        : "bg-black text-white hover:bg-gray-800"
                    }`}
                  >
                    {tier.cta_text}
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-black text-gray-500 px-6 py-8 text-center">
        <p className="font-bold text-white text-sm mb-1">{content.product_name}</p>
        <p className="text-xs">{content.footer_line}</p>
        <p className="text-xs mt-4 text-gray-600">Built with Founder Copilot</p>
      </footer>
    </div>
  );
}
