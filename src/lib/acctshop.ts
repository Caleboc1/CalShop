// lib/acctshop.ts (Acctport API client)
const API_KEY = process.env.ACCTSHOP_API_KEY!;
const BASE_URL = process.env.ACCTSHOP_API_URL || "https://acctport.com/api";

export function normalizePrice(raw: string | number): number {
  return parseFloat(String(raw)) / 100;
}

// Helper for GET requests
async function get(endpoint: string, params?: Record<string, string>) {
  if (!API_KEY) throw new Error("ACCTSHOP_API_KEY is not configured");
  const url = new URL(endpoint, `${BASE_URL.replace(/\/$/, "")}/`);
  url.searchParams.append("api_key", API_KEY);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.append(key, value);
    });
  }
  
  let res: Response;
  try {
    res = await fetch(url.toString(), { cache: "no-store", signal: AbortSignal.timeout(55_000) });
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    const host = url.hostname;
    if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(cause)) {
      throw new Error(`Cannot reach Acctport: ${host} does not resolve in DNS`);
    }
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new Error(`Acctport request timed out after 55s (${host}${url.pathname})`);
    }
    throw new Error(`Cannot reach Acctport (${host}): ${cause}`);
  }
  if (!res.ok) throw new Error(`Acctport API error: HTTP ${res.status} from ${url.pathname}`);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Acctport returned invalid JSON from ${url.pathname}`);
  }
  if (data.status !== "success") throw new Error(data.msg || "API request failed");
  return data;
}

// Get categories and products (products.php returns both)
export async function getCategoriesAndProducts() {
  const data = await get("products.php");

  if (!Array.isArray(data.categories)) {
    throw new Error("Acctport products response format changed: expected a categories array");
  }

  const categories = data.categories.map((cat: any) => ({
    ...cat,
    products: (cat.products || []).map((p: any) => ({
      ...p,
      price: normalizePrice(p.price),
    })),
  }));

  return {
    categories,
    products: categories.flatMap((cat: any) => cat.products || []),
  };
}

// Get products by category
export async function getProductsByCategory(categoryId: string) {
  const data = await get("products.php");
  const category = data.categories.find((cat: any) => cat.id === categoryId);
  return category?.products || [];
}

// Get product details
export async function getProductDetail(productId: string) {
  const data = await get("product.php", { product: productId });
  return data.product?.[0] || null;
}

// Get account info (profile.php)
export async function getAccountInfo() {
  return get("profile.php");
}

// Get order details
export async function getOrderDetail(orderId: string) {
  return get("order.php", { order: orderId });
}

// Purchase product using Acctport's documented contract.
export async function purchaseProduct(productId: string, quantity: number, coupon?: string) {
  const url = new URL("buy_product", `${BASE_URL.replace(/\/$/, "")}/`);
  url.searchParams.append("action", "buyProduct");
  url.searchParams.append("id", productId);
  url.searchParams.append("amount", String(quantity));
  url.searchParams.append("api_key", API_KEY);
  if (coupon) url.searchParams.append("coupon", coupon);
  
  const res = await fetch(url.toString(), { method: "GET", cache: "no-store" });
  if (!res.ok) throw new Error(`Purchase error: ${res.status}`);
  const data = await res.json();
  if (data.status !== "success") throw new Error(data.msg || "Purchase failed");
  return data;
}
