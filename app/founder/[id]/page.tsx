import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { founderSecrets } from "@/app/lib/founder";
import { getLanding, missingFiles } from "@/app/lib/landing-store";
import { SaleTimeline } from "./Commerce";
import { CommercePanel } from "./CommercePanel";
import { LaunchOffer } from "./LiveFeed";
import { CreemStep, SiteStep } from "./Steps";

export const instant = false;
export const metadata: Metadata = { title: "Founder dashboard", referrer: "no-referrer", robots: "noindex" };

const CARD = "bg-white border border-gray-200 rounded-xl p-5";
const PERIOD = { monthly: " / month", yearly: " / year", one_time: "" };

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export default async function FounderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const secrets = await founderSecrets(id);
  const landing = secrets && (await getLanding(id));
  if (!secrets || !landing) notFound();

  const { content, commerce } = landing;
  const missing = await missingFiles(id);
  const existing = landing.mode === "existing";
  const snippet = content.tiers
    .map((t, i) => `<div>
  <h3>${escapeHtml(t.name)}</h3>
  <p>${content.currency} ${t.price}${PERIOD[t.billing_period]}</p>
  <ul>${t.features.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>
  <a href="${landing.creem.tiers[i].checkout_url}" data-creem-checkout>${escapeHtml(t.cta_text)}</a>
</div>`)
    .concat('<script src="https://www.creem.io/embed.js" defer></script>')
    .join("\n");

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 px-6 py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <header>
          <p className="text-sm text-gray-500">Your launch · Creem test mode</p>
          <h1 className="text-3xl font-bold">{content.product_name}</h1>
        </header>

        {landing.pricing_notes && landing.pricing_notes.length > 0 && (
          <section className={CARD}>
            <h2 className="font-bold">How your price was set</h2>
            <p className="text-sm mt-1">
              {content.tiers
                .map((t) => `${content.currency} ${t.price.toFixed(2)}${PERIOD[t.billing_period]}`)
                .join(" · ")}
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm text-gray-600 space-y-1">
              {landing.pricing_notes.map((note) => <li key={note}>{note}</li>)}
            </ul>
          </section>
        )}

        <section className={CARD}>
          <h2 className="font-bold">1. Your website</h2>
          {missing.length > 0 && (
            <p className="text-sm mt-2 p-3 rounded-lg bg-amber-100 text-amber-900">
              Add the files buyers receive before you sell: {missing.join(", ")}. See section 3.
            </p>
          )}
          {existing && missing.length > 0 ? null : existing ? (
            <>
              <p className="text-sm text-gray-600 mt-1">
                Paste this where you want pricing to appear on your site. Checkout opens in a pop-up.
              </p>
              <pre className="mt-3 p-3 bg-gray-100 rounded-lg text-xs overflow-x-auto max-h-64">{snippet}</pre>
            </>
          ) : landing.html ? (
            <a href={`/l/${id}`} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-sm font-semibold underline">
              Open your site
            </a>
          ) : (
            <SiteStep id={id} />
          )}
        </section>

        <section className={CARD}>
          <h2 className="font-bold">2. Your Creem account</h2>
          <p className="text-sm text-gray-600 mt-1">
            Your store and its products are ready. Connect before {new Date(secrets.expiresAt).toUTCString()} to keep
            them. Every sale on your site then shows up in your Creem dashboard.
          </p>
          <CreemStep token={secrets.claimToken} />
          {!commerce && <ul className="mt-4 grid sm:grid-cols-2 gap-3 text-sm">
            {secrets.features
              .filter((f) => f.name !== "Webhooks")
              .map((f) => (
                <li key={f.name}>
                  <strong className="block">{f.name}</strong>
                  <span className="text-gray-600">{f.detail}</span>
                </li>
              ))}
          </ul>}
          <div className="mt-4">
            <LaunchOffer id={id} code={secrets.discountCode} />
          </div>
        </section>

        {commerce && (
          <section className={CARD}>
            <h2 className="font-bold">3. What Creem handles for {content.product_name}</h2>
            <CommercePanel plan={commerce} landing={landing} secrets={secrets} />
          </section>
        )}

        <section className={CARD}>
          <h2 className="font-bold">{commerce ? "4" : "3"}. Follow one sale</h2>
          <SaleTimeline id={id} />
        </section>

        <section className={CARD}>
          <h2 className="font-bold">{commerce ? "5" : "4"}. Take real payments</h2>
          <p className="text-sm text-gray-600 mt-1">Creem reviews every store. Check each of these yourself:</p>
          <ul className="mt-3 list-disc pl-5 text-sm space-y-1">
            <li>{commerce?.product_type === "download" ? "The final files are uploaded" : "Your product is live"}</li>
            {commerce?.product_type === "download" && <li>You own everything in the files, or have the rights to sell it</li>}
            {commerce?.product_type === "service" && <li>You can show your track record and refund history</li>}
            <li>Your website is on your own domain</li>
            <li>Privacy policy and terms of service are on the site</li>
            <li>A support email is on the site and matches your Creem account</li>
            <li>Pricing and what you sell are easy to find</li>
            <li>No invented reviews or customer counts</li>
          </ul>
          <p className="text-sm text-gray-600 mt-3">
            Once approved, <code>creem catalog promote</code> copies these products, plans and codes to live. Run it
            yourself: this app never asks for live keys. Then replace the payment links on your site with live ones.
          </p>
        </section>
      </div>
    </main>
  );
}
