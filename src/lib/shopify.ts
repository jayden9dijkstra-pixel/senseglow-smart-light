import { adConsentStatus } from "@/lib/consent";
import { toast } from "sonner";
import { z } from "zod";
import { ENABLED_PRODUCT_HANDLES } from "@/lib/productConfig";
import { appendClickIdsToUrl, getStoredAttribution } from "@/lib/adsTracking";
import { supabase } from "@/integrations/supabase/client";
import { removeFallStatistics } from "./safetyCopy";

const SHOPIFY_API_VERSION = '2025-07';
const SHOPIFY_STORE_PERMANENT_DOMAIN = 'senseglow-smart-light-5jjoq.myshopify.com';
const SHOPIFY_STOREFRONT_URL = `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;
// Shopify Storefront Access Tokens are designed for client-side use (read-only public access)
export const SHOPIFY_STOREFRONT_TOKEN = 'd888e2f5ee17de858e6626f4c34cf9b7';
// Branded checkout domain connected to the Shopify store.
export const SHOPIFY_CHECKOUT_DOMAIN = 'checkout.senseglow.shop';
// Shared top-level domain across storefront + checkout, required by Shopify's
// headless Customer Privacy API to link consent across subdomains.
export const SHOPIFY_STOREFRONT_ROOT_DOMAIN = 'senseglow.shop';

// Input validation schemas
const limitSchema = z.number().int().min(1).max(250);
const checkoutItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
});
const checkoutItemsSchema = z.array(checkoutItemSchema).min(1).max(100);

const REQUEST_TIMEOUT_MS = 30000;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000;

function createTimeoutController(timeoutMs: number): AbortController {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), timeoutMs);
  return controller;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export interface ShopifyProduct {
  node: {
    id: string;
    title: string;
    description: string;
    descriptionHtml?: string;
    handle: string;
    priceRange: {
      minVariantPrice: {
        amount: string;
        currencyCode: string;
      };
    };
    featuredImage?: { url: string; altText: string | null } | null;
    images: {
      edges: Array<{
        node: {
          url: string;
          altText: string | null;
          width?: number | null;
          height?: number | null;
        };
      }>;
    };
    variants: {
      edges: Array<{
        node: {
          id: string;
          title: string;
          price: {
            amount: string;
            currencyCode: string;
          };
          compareAtPrice?: { amount: string; currencyCode: string } | null;
          availableForSale: boolean;
          image?: { url: string; altText: string | null } | null;
          selectedOptions: Array<{
            name: string;
            value: string;
          }>;
        };
      }>;
    };
    options: Array<{
      name: string;
      values: string[];
    }>;
  };
}

const STOREFRONT_QUERY = `
  query GetProducts($first: Int!, $query: String) {
    products(first: $first, query: $query) {
      edges {
        node {
          id title description descriptionHtml handle
          priceRange { minVariantPrice { amount currencyCode } }
          featuredImage { url altText }
          images(first: 20) { edges { node { url altText width height } } }
          variants(first: 30) {
            edges { node {
              id title
              price { amount currencyCode }
              compareAtPrice { amount currencyCode }
              availableForSale
              image { url altText }
              selectedOptions { name value }
            } }
          }
          options { name values }
        }
      }
    }
  }
`;


export async function storefrontApiRequest(
  query: string,
  variables: Record<string, unknown> = {},
  attempt: number = 1
): Promise<Record<string, unknown> | undefined> {
  const controller = createTimeoutController(REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(SHOPIFY_STOREFRONT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': SHOPIFY_STOREFRONT_TOKEN
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });

    if (response.status === 402) {
      toast.error("Shopify: Payment required", {
        description: "Shopify API access requires an active Shopify billing plan.",
      });
      return;
    }

    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

    const data = await response.json();

    if (data.errors) {
      const errorMessages = Array.isArray(data.errors)
        ? data.errors.map((e: { message?: string }) => e.message || 'Unknown error').join(', ')
        : 'Unknown API error';
      throw new Error(`Error calling Shopify: ${errorMessages}`);
    }

    return data;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      if (attempt < MAX_RETRY_ATTEMPTS) {
        await delay(RETRY_DELAY_MS);
        return storefrontApiRequest(query, variables, attempt + 1);
      }
      throw new Error('Request timed out after multiple attempts');
    }

    if (attempt < MAX_RETRY_ATTEMPTS && error instanceof Error &&
        (error.message.includes('network') || error.message.includes('HTTP error'))) {
      await delay(RETRY_DELAY_MS);
      return storefrontApiRequest(query, variables, attempt + 1);
    }

    throw error;
  }
}

export async function fetchProducts(limit: number = 10): Promise<ShopifyProduct[]> {
  try {
    const validatedLimit = limitSchema.parse(limit);
    const data = await storefrontApiRequest(STOREFRONT_QUERY, {
      first: validatedLimit,
      query: "title:SenseGlow*"
    });
    const responseData = data as { data?: { products?: { edges?: ShopifyProduct[] } } } | undefined;
    const allProducts = responseData?.data?.products?.edges || [];
    return allProducts.filter(p => ENABLED_PRODUCT_HANDLES.includes(p.node.handle)).map((p) => ({ node: { ...p.node, description: removeFallStatistics(p.node.description), descriptionHtml: removeFallStatistics(p.node.descriptionHtml ?? "") } }));
  } catch (error) {
    // Laat de fout doorgaan zodat de UI onderscheid kan maken tussen
    // "catalogus is echt leeg" en "ophalen is mislukt".
    console.error("fetchProducts failed:", error);
    throw error instanceof Error ? error : new Error("Producten ophalen mislukt");
  }
}

export async function fetchProductByHandle(handle: string): Promise<ShopifyProduct | null> {
  try {
    const query = `
      query GetProductByHandle($handle: String!) {
        productByHandle(handle: $handle) {
          id title description descriptionHtml handle
          priceRange { minVariantPrice { amount currencyCode } }
          featuredImage { url altText }
          images(first: 20) { edges { node { url altText width height } } }
          variants(first: 30) {
            edges { node {
              id title
              price { amount currencyCode }
              compareAtPrice { amount currencyCode }
              availableForSale
              image { url altText }
              selectedOptions { name value }
            } }
          }
          options { name values }
        }
      }
    `;
    const data = await storefrontApiRequest(query, { handle });
    const responseData = data as { data?: { productByHandle?: ShopifyProduct["node"] } } | undefined;
    const productNode = responseData?.data?.productByHandle;
    if (!productNode) return null;
    return { node: { ...productNode, description: removeFallStatistics(productNode.description), descriptionHtml: removeFallStatistics(productNode.descriptionHtml ?? "") } };
  } catch (error) {
    console.error("fetchProductByHandle failed:", handle, error);
    return null;
  }
}


interface CheckoutItem {
  variantId: string;
  quantity: number;
}

/**
 * Extract the numeric variant ID from a GraphQL gid
 * (e.g. gid://shopify/ProductVariant/123456789 → 123456789).
 * Passes the value through unchanged if it is already numeric.
 */
function toNumericVariantId(variantId: string): string {
  const match = variantId.match(/\/(\d+)$/);
  return match ? match[1] : variantId;
}

/**
 * Bepaal het land van de bezoeker (alleen NL/BE) zodat Shopify checkout de
 * lokale betaalmethoden zoals iDEAL en Bancontact bovenaan toont in plaats van
 * onder "andere betaalmethoden".
 */
let cachedBuyerCountry: 'NL' | 'BE' | null | undefined;

async function getBuyerCountry(
  locale?: 'nl' | 'en' | 'fr'
): Promise<'NL' | 'BE' | null> {
  if (cachedBuyerCountry !== undefined) return cachedBuyerCountry;

  let country: 'NL' | 'BE' | null = null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const response = await fetch('/cdn-cgi/trace', { signal: controller.signal });
    clearTimeout(timeout);
    if (response.ok) {
      const text = await response.text();
      const loc = text.match(/^loc=(\w+)$/m)?.[1];
      if (loc === 'NL' || loc === 'BE') country = loc;
    }
  } catch {
    country = null;
  }

  if (!country) {
    // Nederlandstalige bezoekers krijgen standaard de Nederlandse betaalmethoden.
    const lang = locale ?? (typeof document !== 'undefined' ? document.documentElement.lang : '');
    if (lang === 'nl') country = 'NL';
  }

  cachedBuyerCountry = country;
  return country;
}

/** Maak een echte Shopify-cart aan en geef de beveiligde checkout-URL terug. */
export async function createStorefrontCheckout(
  items: CheckoutItem[],
  discountCodes: string[] = [],
  locale?: 'nl' | 'en' | 'fr'
): Promise<string> {
  const validatedItems = checkoutItemsSchema.parse(items);

  const mutation = `
    mutation CreateCart($input: CartInput!) {
      cartCreate(input: $input) {
        cart { id checkoutUrl }
        userErrors { field message }
      }
    }
  `;
  const buyerCountry = await getBuyerCountry(locale);
  const cartAttributes = attributionCartAttributes();
  const data = await storefrontApiRequest(mutation, {
    input: {
      lines: validatedItems.map((item) => ({
        merchandiseId: item.variantId.startsWith('gid://')
          ? item.variantId
          : `gid://shopify/ProductVariant/${toNumericVariantId(item.variantId)}`,
        quantity: item.quantity,
      })),
      discountCodes,
      ...(buyerCountry ? { buyerIdentity: { countryCode: buyerCountry } } : {}),
      // Herkomst ook op de order zelf (note_attributes), als reserve wanneer de
      // eigen backend-opslag mislukt.
      ...(cartAttributes.length ? { attributes: cartAttributes } : {}),
    },
  });
  const result = data as {
    data?: {
      cartCreate?: {
        cart?: { checkoutUrl?: string };
        userErrors?: Array<{ message?: string }>;
      };
    };
  } | undefined;
  const errors = result?.data?.cartCreate?.userErrors || [];
  if (errors.length > 0) {
    throw new Error(errors.map((error) => error.message || 'Shopify cart error').join(', '));
  }
  const checkoutUrl = result?.data?.cartCreate?.cart?.checkoutUrl;
  if (!checkoutUrl) throw new Error('Shopify checkout URL ontbreekt');

  const url = new URL(checkoutUrl);
  url.hostname = SHOPIFY_CHECKOUT_DOMAIN;
  url.searchParams.set('channel', 'online_store');
  // Shopify Markets gebruikt deze parameter om de checkouttaal te kiezen.
  const checkoutLocale = locale ?? (typeof document !== 'undefined' && ['nl', 'en', 'fr'].includes(document.documentElement.lang)
    ? document.documentElement.lang
    : undefined);
  if (checkoutLocale) url.searchParams.set('locale', checkoutLocale);
  // Leg vast waar deze winkelwagen vandaan komt, zodat de bestelling later
  // alsnog aan de advertentieklik gekoppeld kan worden.
  // Wacht kort tot dit is opgeslagen: een directe doorverwijzing kan het
  // verzoek anders afbreken (order #1009 verloor zo zijn herkomst).
  await Promise.race([
    storeCheckoutAttribution(url.pathname),
    new Promise<void>((resolve) => setTimeout(resolve, 1500)),
  ]);
  // Neem de Google Ads klik-informatie mee zodat attributie blijft werken.
  return appendClickIdsToUrl(url.toString());
}

export interface CartPreview {
  discounts: Array<{ title: string; amount: number }>;
  total: number;
}

/**
 * Laat Shopify de winkelwagen doorrekenen (incl. automatische kortingen),
 * zonder checkout of attributie. Geeft null als dat niet lukt.
 */
export async function previewCart(
  items: CheckoutItem[],
  discountCodes: string[] = []
): Promise<CartPreview | null> {
  if (!items.length) return null;
  const alloc = `discountedAmount { amount }
    ... on CartAutomaticDiscountAllocation { title }
    ... on CartCodeDiscountAllocation { code }
    ... on CartCustomDiscountAllocation { title }`;
  const mutation = `
    mutation PreviewCart($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          cost { totalAmount { amount } }
          discountAllocations { ${alloc} }
          lines(first: 50) { edges { node { discountAllocations { ${alloc} } } } }
        }
      }
    }
  `;
  try {
    const buyerCountry = await getBuyerCountry();
    const data = (await storefrontApiRequest(mutation, {
      input: {
        lines: items.map((item) => ({
          merchandiseId: item.variantId.startsWith('gid://')
            ? item.variantId
            : `gid://shopify/ProductVariant/${toNumericVariantId(item.variantId)}`,
          quantity: item.quantity,
        })),
        discountCodes,
        ...(buyerCountry ? { buyerIdentity: { countryCode: buyerCountry } } : {}),
      },
    })) as any;
    const cart = data?.data?.cartCreate?.cart;
    if (!cart?.cost?.totalAmount) return null;
    const sums = new Map<string, number>();
    const add = (a: any) => {
      const amount = parseFloat(a?.discountedAmount?.amount ?? '0');
      if (!amount) return;
      const title = a.title || a.code || 'Korting';
      sums.set(title, (sums.get(title) ?? 0) + amount);
    };
    (cart.discountAllocations ?? []).forEach(add);
    for (const edge of cart.lines?.edges ?? []) (edge.node.discountAllocations ?? []).forEach(add);
    return {
      discounts: Array.from(sums, ([title, amount]) => ({ title, amount: Math.round(amount * 100) / 100 })),
      total: parseFloat(cart.cost.totalAmount.amount),
    };
  } catch {
    return null;
  }
}

/** Cookiekeuze van de bezoeker voor advertentiemeting (marketing). */
function readAdConsent(): 'granted' | 'denied' | null {
  try {
    return adConsentStatus();
  } catch {
    return null;
  }
}

/** Herkomst als Shopify cart-attributes (komen als note_attributes op de order). */
export function attributionCartAttributes(): Array<{ key: string; value: string }> {
  try {
    const attribution = getStoredAttribution();
    const consent = readAdConsent();
    const out = Object.entries(attribution)
      .filter(([, value]) => typeof value === 'string' && value.length > 0 && value.length <= 500)
      .map(([key, value]) => ({ key: `_sg_${key}`, value }));
    if (out.length && consent) out.push({ key: '_sg_ad_consent', value: consent });
    return out;
  } catch {
    return [];
  }
}

/** Bewaar cart-kenmerk plus herkomst in de eigen backend. Faalt stil. */
async function storeCheckoutAttribution(checkoutPath: string): Promise<void> {
  try {
    const token = checkoutPath.match(/\/cart\/c\/([^/?#]+)/)?.[1];
    if (!token) return;
    const attribution = getStoredAttribution();
    const landingPath = typeof window !== 'undefined' ? window.location.pathname : undefined;
    if (Object.keys(attribution).length === 0 && !landingPath) return;
    await supabase.functions.invoke('attribution-capture', {
      body: { cart_token: token, landing_path: landingPath, ad_consent: readAdConsent(), ...attribution },
    });
  } catch {
    // meting mag het afrekenen nooit blokkeren
  }
}

/**
 * Fetch the current Shopify price for a set of variant IDs.
 * Used to keep cart line prices in sync with what checkout will charge.
 */
export async function fetchVariantPrices(
  variantIds: string[]
): Promise<Record<string, { amount: string; currencyCode: string }>> {
  const ids = Array.from(new Set(variantIds.filter(Boolean))).slice(0, 100);
  if (ids.length === 0) return {};

  try {
    const query = `
      query VariantPrices($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on ProductVariant {
            id
            price { amount currencyCode }
          }
        }
      }
    `;
    const data = await storefrontApiRequest(query, { ids });
    const nodes =
      (data as {
        data?: {
          nodes?: Array<{ id?: string; price?: { amount: string; currencyCode: string } } | null>;
        };
      } | undefined)?.data?.nodes || [];

    const map: Record<string, { amount: string; currencyCode: string }> = {};
    for (const node of nodes) {
      if (node?.id && node.price) map[node.id] = node.price;
    }
    return map;
  } catch {
    return {};
  }
}
