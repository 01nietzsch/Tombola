import { creem } from "@/app/lib/creem";
import type { StoredLanding } from "@/app/lib/landing-store";
import type { Sale } from "@/app/types";

interface Page<T> {
  items: T[];
}

interface Transaction {
  id: string;
  amount: number;
  amount_paid: number | null;
  currency: string;
  tax_amount: number | null;
  tax_country: string | null;
  refunded_amount: number | null;
  order: string | null;
  customer: string | null;
  status: string;
}

interface Product {
  features?: Array<{ type: string; file?: { files: Array<{ file_name: string }> } }>;
}

/** The newest paid sale. Null when there is none; no customer details are kept. */
export async function latestSale(apiKey: string, landing: StoredLanding): Promise<Sale | null> {
  const { items } = await creem<Page<Transaction>>(apiKey, "GET", "/v1/transactions/search?page_size=10");
  const sale = items.find((t) => t.status === "paid" || t.refunded_amount);
  if (!sale) return null;

  let productId: string | undefined;
  let license = false;
  let file: string | null = null;
  // Extra steps only: without them the payment and its tax are still shown.
  try {
    if (sale.customer && sale.order) {
      const customer = `/v1/customers/${encodeURIComponent(sale.customer)}`;
      const orders = await creem<Page<{ id: string; product: string }>>(apiKey, "GET", `${customer}/orders`);
      productId = orders.items.find((o) => o.id === sale.order)?.product;
      if (productId) {
        const [product, licenses] = await Promise.all([
          creem<Product>(apiKey, "GET", `/v1/products/${productId}`),
          creem<Page<{ product_id: string }>>(apiKey, "GET", `${customer}/licenses`),
        ]);
        license = licenses.items.some((l) => l.product_id === productId);
        file = product.features?.find((f) => f.type === "file")?.file?.files[0]?.file_name ?? null;
      }
    }
  } catch (err) {
    console.error("Sale details failed:", err);
  }
  return {
    paid: sale.amount_paid ?? sale.amount,
    currency: sale.currency,
    tax: sale.tax_amount,
    country: sale.tax_country,
    refunded: sale.refunded_amount,
    product: landing.creem.tiers.find((t) => t.product_id === productId)?.tier_name ?? null,
    file,
    license,
  };
}
