"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FeedEvent } from "@/app/types";

interface Feed {
  events: FeedEvent[] | null;
  totals: Record<string, number> | null;
  currency: string;
}

const LABELS: Record<string, string> = {
  "checkout.completed": "Sale",
  "subscription.active": "Subscription active",
  "subscription.trialing": "Trial started",
  "subscription.paid": "Subscription paid",
  "subscription.update": "Plan changed",
  "subscription.past_due": "Payment late",
  "subscription.scheduled_cancel": "Cancellation scheduled",
  "subscription.canceled": "Canceled",
  "subscription.expired": "Expired",
  "refund.created": "Refund",
  "dispute.created": "Dispute",
};

function money(minor: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 100);
}

export function LiveFeed({ id }: { id: string }) {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const res = await fetch(`/founder/${id}/feed`);
        if (!res.ok) throw new Error(String(res.status));
        const data: Feed = await res.json();
        if (stopped) return;
        setFeed((prev) => ({
          ...data,
          events: data.events ?? prev?.events ?? null,
          totals: data.totals ?? prev?.totals ?? null,
        }));
        setFailed(data.events === null || data.totals === null);
      } catch {
        if (!stopped) setFailed(true);
      }
      if (!stopped) timer = setTimeout(tick, 4000);
    }
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  const totals = feed?.totals;
  const tiles: Array<[string, string]> =
    totals && feed
      ? [
          ["Revenue", money(totals.totalRevenue ?? 0, feed.currency)],
          ["After tax and fees", money(totals.totalNetRevenue ?? 0, feed.currency)],
          ["Monthly recurring", money(totals.monthlyRecurringRevenue ?? 0, feed.currency)],
          ["Active subscriptions", String(totals.activeSubscriptions ?? 0)],
        ]
      : [];

  return (
    <section>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-xl font-bold mt-1">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 bg-white border border-gray-200 rounded-xl p-5" aria-live="polite">
        <h2 className="font-bold">Live sales</h2>
        {failed && <p className="text-sm text-red-700 mt-2">Some Creem data couldn&apos;t be refreshed. Retrying.</p>}
        {!feed && !failed && <p className="text-sm text-gray-500 mt-2">Loading…</p>}
        {feed?.events?.length === 0 && <p className="text-sm text-gray-500 mt-2">Waiting for your first sale.</p>}
        <ul className="mt-2 divide-y divide-gray-100">
          {feed?.events?.map((e) => (
            <li key={e.id} className="py-2 flex flex-wrap gap-x-3 text-sm">
              <strong>{LABELS[e.type] ?? e.type}</strong>
              <span className="text-gray-600">{e.product}</span>
              <span className="ml-auto">{e.amount !== null && e.currency ? money(e.amount, e.currency) : ""}</span>
              <time className="text-gray-500">{new Date(e.at).toLocaleTimeString()}</time>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function LaunchOffer({ id, code }: { id: string; code?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (code) {
    return (
      <p className="text-sm">
        <strong>{code}</strong> is active. Customers can enter it at checkout.
      </p>
    );
  }

  async function create() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/founder/${id}/discount`, { method: "POST" });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setError("Creem couldn't create the code. Try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <button
        onClick={create}
        disabled={busy}
        className="bg-black text-white text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-40"
      >
        {busy ? "Creating…" : "Create 20% launch code"}
      </button>
      <p className="text-xs text-gray-500 mt-2">First payment only, up to 100 buyers.</p>
      {error && <p className="text-sm text-red-700 mt-2">{error}</p>}
    </>
  );
}
