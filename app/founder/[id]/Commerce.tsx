"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Sale } from "@/app/types";

const money = (minor: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 100);

function country(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

interface UploadProps {
  id: string;
  productId: string;
  label: string;
  current?: string;
}

export function FileUpload({ id, productId, label, current }: UploadProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setBusy(true);
    setError("");
    const body = new FormData();
    body.set("product_id", productId);
    body.set("file", file);
    try {
      const res = await fetch(`/founder/${id}/file`, { method: "POST", body });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error);
      router.refresh();
    } catch (err) {
      setError((err instanceof Error && err.message) || "The upload didn't work. Try again.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-3">
      <label className="block">
        <span className="font-semibold">{label}</span>
        <span className="block text-gray-600">{busy ? "Uploading…" : (current ?? "No file yet")}</span>
        <input
          type="file"
          disabled={busy}
          className="mt-1 block w-full text-xs"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
      </label>
      {error && <p role="alert" className="text-red-700 mt-1">{error}</p>}
    </div>
  );
}

/** The newest sale, step by step. Only what Creem confirms is shown. */
export function SaleTimeline({ id }: { id: string }) {
  const [sale, setSale] = useState<Sale | null>();
  const [net, setNet] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const res = await fetch(`/founder/${id}/feed`);
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (stopped) return;
        setFailed(data.sale === undefined);
        if (data.sale !== undefined) setSale(data.sale);
        if (data.totals) setNet(money(data.totals.totalNetRevenue ?? 0, data.currency));
      } catch {
        if (!stopped) setFailed(true);
      }
      if (!stopped) timer = setTimeout(tick, 5000);
    }
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  const steps: Array<[string, string]> = [];
  if (sale) {
    steps.push(["Customer paid", `${money(sale.paid, sale.currency)}${sale.product ? ` for ${sale.product}` : ""}`]);
    if (sale.tax !== null) {
      steps.push(["Tax worked out", `${money(sale.tax, sale.currency)}${sale.country ? `, ${country(sale.country)}` : ""}`]);
    }
    if (sale.file) steps.push(["File available to the buyer", sale.file]);
    if (sale.license) steps.push(["License key issued", "For this product"]);
    if (sale.refunded) steps.push(["Refunded", money(sale.refunded, sale.currency)]);
  }

  return (
    <div className="mt-2 text-sm" aria-live="polite">
      {failed && <p className="text-red-700">Creem&apos;s sales couldn&apos;t be refreshed. Retrying.</p>}
      {sale === undefined && !failed && <p className="text-gray-500">Loading…</p>}
      {sale === null && <p className="text-gray-600">Make a test purchase on your site. It appears here step by step.</p>}
      {sale && (
        <>
          <ol className="mt-3 border-l-2 border-green-700 pl-4 space-y-3">
            {steps.map(([title, detail]) => (
              <li key={title}>
                <strong className="block">{title}</strong>
                <span className="text-gray-600">{detail}</span>
              </li>
            ))}
          </ol>
          {net && <p className="mt-4">All sales after tax and fees, from Creem: <strong>{net}</strong></p>}
        </>
      )}
    </div>
  );
}
