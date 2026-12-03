import type { LandingSecrets, StoredLanding } from "@/app/lib/landing-store";
import type { CommercePlan, CommerceTool, CommerceToolId } from "@/app/types";
import { FileUpload } from "./Commerce";

const NAMES: Record<CommerceToolId, string> = {
  tax: "Tax",
  delivery: "Delivery",
  licenses: "License keys",
  plans: "Subscriptions",
  affiliates: "Affiliates",
  splits: "Revenue splits",
  disputes: "Invoices, refunds and disputes",
};

const SELLS: Record<CommercePlan["product_type"], string> = {
  software: "software",
  download: "a digital download",
  service: "a service",
  physical: "a physical product",
};

type Status = "Active" | "Needs you" | "After verification" | "Not set up";

const STYLE: Record<Status, string> = {
  Active: "bg-green-100 text-green-900",
  "Needs you": "bg-amber-100 text-amber-900",
  "After verification": "bg-blue-100 text-blue-900",
  "Not set up": "bg-gray-100 text-gray-800",
};

const NEXT: Partial<Record<CommerceToolId, string>> = {
  affiliates: "Create the program in Creem under Growth, Affiliate Hub.",
  splits: "Add collaborators in Creem's Splits hub. They must verify with Creem before being paid.",
  disputes: "Creem takes these on as the seller once your store is live.",
};

interface Store {
  landing: StoredLanding;
  secrets: LandingSecrets;
}

function statusOf(id: CommerceToolId, { landing, secrets }: Store): Status {
  const has = (name: string) => secrets.features.some((f) => f.name === name);
  switch (id) {
    case "tax":
      return "Active"; // every product is created tax-inclusive
    case "delivery":
      return landing.creem.tiers.every((t) => secrets.files?.[t.product_id]) ? "Active" : "Needs you";
    case "licenses":
      return has("License keys") ? "Active" : "Not set up";
    case "plans":
      return has("Product bundle") || has("Cancel reason emails") ? "Active" : "Not set up";
    case "affiliates":
      return "Needs you";
    default:
      return "After verification";
  }
}

function Card({ tool, landing, secrets }: Store & { tool: CommerceTool }) {
  const status = statusOf(tool.id, { landing, secrets });
  return (
    <li className="border border-gray-200 rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{NAMES[tool.id]}</strong>
        <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${STYLE[status]}`}>{status}</span>
      </div>
      <p className="text-gray-600 mt-1">{tool.reason}</p>
      {NEXT[tool.id] && <p className="mt-2">{NEXT[tool.id]}</p>}
      {tool.id === "delivery" &&
        landing.creem.tiers.map((t) => (
          <FileUpload
            key={t.product_id}
            id={landing.id}
            productId={t.product_id}
            label={t.tier_name}
            current={secrets.files?.[t.product_id]}
          />
        ))}
    </li>
  );
}

export function CommercePanel({ plan, landing, secrets }: Store & { plan: CommercePlan }) {
  const main = plan.tools.filter((t) => t.recommended);
  const rest = plan.tools.filter((t) => !t.recommended);
  return (
    <div className="text-sm">
      <p className="text-gray-600 mt-1">Set up for {SELLS[plan.product_type]}. {plan.why}</p>
      {plan.product_type === "service" && (
        <p className="mt-3 p-3 rounded-lg bg-amber-100 text-amber-900">
          Creem restricts services: expect a strict review that asks for your track record.
        </p>
      )}
      <ul className="mt-4 grid sm:grid-cols-2 gap-3">
        {main.map((tool) => <Card key={tool.id} tool={tool} landing={landing} secrets={secrets} />)}
      </ul>
      {rest.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold">Also available in Creem</summary>
          <ul className="mt-3 grid sm:grid-cols-2 gap-3">
            {rest.map((tool) => <Card key={tool.id} tool={tool} landing={landing} secrets={secrets} />)}
          </ul>
        </details>
      )}
    </div>
  );
}
