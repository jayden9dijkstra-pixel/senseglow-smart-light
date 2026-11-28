/**
 * Postbuild prerender: schrijft per route een statische HTML met de juiste
 * head (title, description, canonical, og/twitter, JSON-LD) op basis van
 * dist/index.html. De body blijft de SPA-root; React hydrateert client-side.
 *
 * Faalt een Shopify-fetch, dan valt die route terug op de statische SEO-head
 * zonder Product JSON-LD. De build breekt nooit.
 */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { ENABLED_PRODUCT_HANDLES, STEP_PRODUCT_HANDLE } from "../src/lib/productConfig";
import {
  SITE_URL,
  SITE_NAME,
  DEFAULT_SEO,
  getRouteSeo,
  getProductSeo,
  type SeoEntry,
} from "../src/lib/seoContent";
import {
  organizationSchema,
  productSchema,
  breadcrumbSchema,
} from "../src/lib/structuredData";
import type { ShopifyProduct } from "../src/lib/shopify";
import { responsiveImg } from "../src/lib/shopifyImage";
import { getProductContent } from "../src/lib/productContent";
import { LANDING_PAGES, landingOfferPrice, offerImage, offerProductHref, type LandingPage } from "../src/lib/landingPages";
import { WHY_HEADING, WHY_CONTACT_TEXT, whyItems } from "../src/lib/whySenseGlow";
import { WARRANTY_TEXT } from "../src/lib/productFaqs";
import { deliveryBetweenText } from "../src/lib/delivery";
import { pickDefaultVariant } from "../src/lib/defaultVariant";
import { USE_CASES, USE_CASE_HEADING } from "../src/lib/angles";
import { OFFER_TEXT, MIX_NOTE, isOfferProduct } from "../src/lib/quantityOffer";
import { getProductFaqs, SHIPPING_RETURNS } from "../src/lib/productFaqs";
import { blueprintFor } from "../src/lib/productBlueprint";
import { lampsInSet } from "../src/lib/productBlueprint";
import { setUnitPrice } from "../src/lib/setUnitPrice";
import { productQuestions, productFaqSchema, boxContents, supportsUsbCharging, type SourceQuestion } from "../src/lib/productQuestions";
import { removeFallStatistics, SAFETY_ADVICE, SAFETY_SOURCE } from "../src/lib/safetyCopy";
import { HOME_HERO, HOME_HERO_PRODUCT, HOME_TILES, HOME_TILES_HEADING, HOME_TILES_SUBTITLE, HOME_PILLARS, HOME_PILLARS_HEADING, HOME_STORY, HOME_FAQS, homeTileImage, tileHandle } from "../src/lib/homeContent";
import React, { createElement, type ComponentType } from "react";
(globalThis as { React?: typeof React }).React = React;
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { ContactContent } from "../src/pages/content/ContactContent";
import { TermsContent } from "../src/pages/content/TermsContent";
import { PrivacyContent } from "../src/pages/content/PrivacyContent";
import { ReturnsContent } from "../src/pages/content/ReturnsContent";
import { ShippingContent } from "../src/pages/content/ShippingContent";
import { ReviewPolicyContent } from "../src/pages/content/ReviewPolicyContent";
import { PlacementGuideContent } from "../src/pages/content/PlacementGuideContent";
import { hasPlacementGuideBonus, PLACEMENT_GUIDE_BONUS, PLACEMENT_GUIDE_PATH } from "../src/lib/placementGuide";
import { FOOTER_BUSINESS_LINE } from "../src/lib/businessInfo";
import { BehindSenseGlow } from "../src/components/product/BehindSenseGlow";
import { SUPPORT_TRUST, returnAwareDictionary, translateReturnFragments } from "../src/lib/purchaseTrust";
import { GOOGLE_REVIEW, googleRatingLabel, googleReviewAttribution, googleReviewText } from "../src/lib/googleReviews";
import en from "../src/i18n/en.json";
import fr from "../src/i18n/fr.json";

type Locale = "nl" | "en" | "fr";
const DICTS: Record<Exclude<Locale, "nl">, Record<string, string>> = { en: returnAwareDictionary(en, "en"), fr: returnAwareDictionary(fr, "fr") };
const localeOf = (path: string): Locale =>
  path === "/en" || path.startsWith("/en/") ? "en" : path === "/fr" || path.startsWith("/fr/") ? "fr" : "nl";
const translate = (locale: Locale, text: string) => (locale === "nl" ? text : translateReturnFragments(DICTS[locale][text] ?? text, locale));
const localizeSeo = (locale: Locale, seo: SeoEntry): SeoEntry => ({
  ...seo,
  title: translate(locale, seo.title),
  description: translate(locale, seo.description),
});

const DIST = resolve("dist");
const TEMPLATE_PATH = resolve(DIST, "index.html");

const BASE_STATIC_ROUTES = [
  "/",
  "/producten",
  "/verzending",
  "/retourneren",
  "/herroepingsformulier",
  "/voorwaarden",
  "/privacy",
  "/over",
  "/duurzaamheid",
  "/contact",
  "/bestelling-volgen",
  "/volg-je-bestelling",
  "/quiz",
];
const STATIC_ROUTES = [
  ...BASE_STATIC_ROUTES.flatMap((path) => [path, `/en${path === "/" ? "/" : path}`, `/fr${path === "/" ? "/" : path}`]),
  "/reviews-beleid",
  PLACEMENT_GUIDE_PATH,
];

/* ---------------------------------------------------------------- Shopify */

const SHOPIFY_API_VERSION = "2025-07";
const SHOPIFY_STORE_PERMANENT_DOMAIN = "senseglow-smart-light-5jjoq.myshopify.com";
const SHOPIFY_STOREFRONT_URL = `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;
const SHOPIFY_STOREFRONT_TOKEN = "d888e2f5ee17de858e6626f4c34cf9b7";
const FETCH_TIMEOUT_MS = 10000;

const PRODUCT_QUERY = `
  query GetProductByHandle($handle: String!) {
    productByHandle(handle: $handle) {
      id title description descriptionHtml handle
      priceRange { minVariantPrice { amount currencyCode } }
      featuredImage { url altText }
      images(first: 20) { edges { node { url altText } } }
      variants(first: 30) {
        edges { node {
          id title
          price { amount currencyCode }
          compareAtPrice { amount currencyCode }
          availableForSale
          selectedOptions { name value }
        } }
      }
      options { name values }
    }
  }
`;

async function fetchProduct(handle: string): Promise<ShopifyProduct | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(SHOPIFY_STOREFRONT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_TOKEN,
      },
      body: JSON.stringify({ query: PRODUCT_QUERY, variables: { handle } }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      errors?: Array<{ message?: string }>;
      data?: { productByHandle?: ShopifyProduct["node"] };
    };
    if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join(", "));
    const node = json.data?.productByHandle;
    return node ? { node: { ...node, description: removeFallStatistics(node.description), descriptionHtml: removeFallStatistics(node.descriptionHtml ?? "") } } : null;
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------- HTML */

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function jsonLdScript(data: unknown): string {
  // </script> in data zou de tag vroegtijdig sluiten.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

interface HeadInput {
  path: string;
  seo: SeoEntry;
  schemas: unknown[];
  ogType: string;
  ogImage?: string;
  dutchOnly?: boolean;
  noindex?: boolean;
}

function buildHead({ path, seo, schemas, ogType, ogImage, dutchOnly, noindex }: HeadInput): string {
  const cleanPath = path.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
  const url = `${SITE_URL}${path === "/" ? "/" : path}`;
  const lines = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeAttr(seo.description)}" />`,
    `<link rel="canonical" href="${escapeAttr(url)}" />`,
    ...(noindex ? [`<meta name="robots" content="noindex, nofollow" />`] : []),
    ...(dutchOnly
      ? []
      : [
          `<link rel="alternate" hreflang="nl" href="${SITE_URL}${cleanPath}" />`,
          `<link rel="alternate" hreflang="en" href="${SITE_URL}/en${cleanPath}" />`,
          `<link rel="alternate" hreflang="fr" href="${SITE_URL}/fr${cleanPath}" />`,
          `<link rel="alternate" hreflang="x-default" href="${SITE_URL}${cleanPath}" />`,
        ]),
    `<meta property="og:site_name" content="${escapeAttr(SITE_NAME)}" />`,
    `<meta property="og:type" content="${ogType}" />`,
    `<meta property="og:url" content="${escapeAttr(url)}" />`,
    `<meta property="og:title" content="${escapeAttr(seo.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(seo.description)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(seo.description)}" />`,
  ];
  if (ogImage) {
    lines.push(`<meta property="og:image" content="${escapeAttr(ogImage)}" />`);
    lines.push(`<meta name="twitter:image" content="${escapeAttr(ogImage)}" />`);
  }
  for (const schema of schemas) lines.push(jsonLdScript(schema));
  return lines.map((l) => `    ${l}`).join("\n");
}

/**
 * Verwijdert de tags uit de template die we per route zelf zetten, zodat er
 * geen dubbele title/canonical/og in de ruwe HTML staat.
 */
function stripTemplateHead(html: string): string {
  return html
    .replace(/[ \t]*<title>[\s\S]*?<\/title>\s*\n?/gi, "")
    .replace(/[ \t]*<meta\s+name=["']description["'][^>]*>\s*\n?/gi, "")
    .replace(/[ \t]*<link\s+rel=["']canonical["'][^>]*>\s*\n?/gi, "")
    .replace(/[ \t]*<meta\s+property=["']og:(?:type|url|title|description|site_name|image)["'][^>]*>\s*\n?/gi, "")
    .replace(/[ \t]*<meta\s+name=["']twitter:(?:card|title|description|image)["'][^>]*>\s*\n?/gi, "")
    .replace(
      /[ \t]*<script type="application\/ld\+json">[\s\S]*?<\/script>\s*\n?/gi,
      "",
    );
}

function extractOgImage(html: string): string | undefined {
  const m = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
  return m?.[1];
}

/**
 * Statische catalogus-markup in de SPA-root. React vervangt deze inhoud bij
 * hydratie; crawlers en HTML-only checks zien wel de echte producten.
 */
function catalogFallback(products: ShopifyProduct[], heading: "h1" | "h2" = "h1"): string {
  if (!products.length) return "";
  const items = products
    .map((p) => {
      const n = p.node;
      const img = n.images?.edges?.[0]?.node;
      const price = n.priceRange?.minVariantPrice;
      return [
        `<li>`,
        img?.url
          ? `<img src="${escapeAttr(img.url)}" alt="${escapeAttr(img.altText || n.title)}" width="600" height="600" />`
          : "",
        `<a href="${escapeAttr(`${SITE_URL}/product/${n.handle}`)}"><h2>${escapeHtml(n.title)}</h2></a>`,
        price
          ? `<p>Vanaf &euro;${escapeHtml(parseFloat(price.amount).toFixed(2))} ${escapeHtml(price.currencyCode)}</p>`
          : "",
        `</li>`,
      ].join("");
    })
    .join("");
  // Visueel verborgen (blijft leesbaar voor crawlers) zodat bezoekers bij een
  // refresh geen flits van productafbeeldingen zien voor React hydrateert.
  const hidden =
    "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0";
  return `<section id="prerendered-catalog" style="${hidden}"><${heading}>SenseGlow collectie</${heading}><ul>${items}</ul></section>`;
}

function catalogSchema(products: ShopifyProduct[], path: string): unknown {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "SenseGlow collectie",
    url: `${SITE_URL}${path}`,
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}/product/${p.node.handle}`,
      name: p.node.title,
    })),
  };
}

/**
 * Leesbare productinhoud in de server-HTML. Zichtbaar zonder JavaScript;
 * met JavaScript verbergt een klasse op <html> hem tot React de pagina toont.
 */
function placementGuideBonusMarkup(handle: string): string {
  return hasPlacementGuideBonus(handle)
    ? `<p><a href="${escapeAttr(`${SITE_URL}${PLACEMENT_GUIDE_PATH}`)}">${escapeHtml(PLACEMENT_GUIDE_BONUS)}</a></p>`
    : "";
}

function productFallback(handle: string, product: ShopifyProduct | null, locale: Locale, faqs: SourceQuestion[]): string {
  const t = (x: string) => escapeHtml(translate(locale, x));
  const content = getProductContent(handle);
  const title = content?.hero.h1 ?? product?.node.title ?? "";
  const parts: string[] = [`<article id="prerendered-product" style="max-width:48rem;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.5">`];
  parts.push(`<h1>${t(title)}</h1>`);
  if (content?.hero.subtitle) parts.push(`<p>${t(content.hero.subtitle)}</p>`);
  const variants = product?.node.variants.edges.map((edge) => edge.node) ?? [];
  // The existing Wall Lamp funnel initially selects the black 8-lamp variant.
  const variant = handle === STEP_PRODUCT_HANDLE
    ? variants.find((v) => v.selectedOptions.some((o) => o.value === "8-delige set") && v.selectedOptions.some((o) => /zwart/i.test(o.value))) ?? variants[0]
    : product ? pickDefaultVariant(product) : null;
  const price = variant?.price;
  if (price) {
    const amount = Number(price.amount);
    const was = Number(variant?.compareAtPrice?.amount ?? 0);
    const money = (value: number) => escapeHtml(new Intl.NumberFormat(locale === "en" ? "en-IE" : locale === "fr" ? "fr-FR" : "nl-NL", { style: "currency", currency: "EUR" }).format(value));
    parts.push(`<p>${was > amount ? `<s class="text-muted-foreground">${money(was)}</s> ` : ""}<span class="${was > amount ? "text-sale" : "text-foreground"}">${money(amount)}</span></p>`);
    const perLamp = setUnitPrice(amount, lampsInSet(variant));
    if (perLamp != null) parts.push(`<p>${money(perLamp)} per lamp</p>`);
    if (supportsUsbCharging(product?.node.descriptionHtml)) parts.push(`<p>${t("Oplaadbaar via USB-C – geen batterijen nodig")}</p>`);
  }
  parts.push(`<p>${escapeHtml(deliveryBetweenText(new Date(), locale))}</p>`);
  parts.push(placementGuideBonusMarkup(handle));
  if (content?.hero.bullets?.length) parts.push(`<ul>${content.hero.bullets.map((b) => `<li>${t(b)}</li>`).join("")}</ul>`);
  parts.push(whyMarkup([handle], locale));
  parts.push(`<p><a href="${escapeAttr(`${SITE_URL}${locale === "nl" ? "" : `/${locale}`}/retourneren`)}">${t(SUPPORT_TRUST)}</a></p>`);
  parts.push(googleRatingMarkup());
  if (product?.node.description) parts.push(descriptionMarkup(product.node.description, locale));
  if (isOfferProduct(handle)) parts.push(`<p>${t(OFFER_TEXT)}</p><p>${t(MIX_NOTE)}</p>`);
  const uses = USE_CASES[handle];
  if (uses?.length) parts.push(`<h2>${t(USE_CASE_HEADING)}</h2><ul>${uses.map((u) => `<li>${t(u)}</li>`).join("")}</ul>`);
  parts.push(`<h2>${t("Verzending en retour")}</h2><ul>${SHIPPING_RETURNS.map((x) => `<li>${t(x)}</li>`).join("")}</ul>`);
  parts.push(renderToStaticMarkup(createElement(BehindSenseGlow)));
  if (handle === STEP_PRODUCT_HANDLE) parts.push(`<p>${t(SAFETY_ADVICE)} <a href="${escapeAttr(SAFETY_SOURCE)}">bron: VeiligheidNL</a></p>`);
  parts.push(`<h2>${t("Veelgestelde vragen")}</h2>${faqs.map((f) => `<details><summary>${escapeHtml(f.question)}</summary><p data-faq-answer>${escapeHtml(f.answer)}</p>${f.returnsLink ? `<a href="${SITE_URL}${locale === "nl" ? "" : `/${locale}`}/retourneren">${t("Retourbeleid bekijken")}</a>` : ""}</details>`).join("")}`);
  const contents = boxContents(product?.node.descriptionHtml);
  if (contents.length) parts.push(`<details><summary>${t("In de doos")}</summary><ul>${contents.map((s) => `<li>${t(s)}</li>`).join("")}</ul></details>`);
  parts.push(`<p>Vragen? Mail <a href="mailto:support@senseglow.shop">support@senseglow.shop</a> – we antwoorden binnen 1 werkdag.</p>`);
  parts.push(`</article>`);
  return parts.join("");
}

/**
 * Shopify-omschrijving als leesbare blokken: 'Dit doet hij', 'Voor wie?' en
 * 'Specificaties' worden H2's. Zinnen zonder bron worden weggelaten.
 */
const UNSOURCED = [/Eén op de drie 65-plussers[^.]*\.\s*De meeste valpartijen[^.]*\.\s*(Dit is de simpelste[^.]*\.)?/i];
function descriptionMarkup(description: string, locale: Locale): string {
  let text = description;
  for (const re of UNSOURCED) text = text.replace(re, "");
  const lang = locale === "nl" ? "" : ' lang="nl"';
  const parts = text.split(/\s*(Dit doet hij|Voor wie\?|Specificaties)\s+/);
  let out = `<p${lang}>${escapeHtml(parts[0].trim())}</p>`;
  for (let i = 1; i < parts.length; i += 2) {
    out += `<h2${lang}>${escapeHtml(parts[i])}</h2><p${lang}>${escapeHtml((parts[i + 1] ?? "").trim())}</p>`;
  }
  return out;
}

/** /producten in de server-HTML: per product naam, vanaf-prijs, één zin uit Shopify en link, plus het aanbod. */
function firstSentence(description: string): string {
  let text = description;
  for (const re of UNSOURCED) text = text.replace(re, "");
  text = text.split(/\s*(?:Dit doet hij|Voor wie\?|Specificaties)\s+/)[0].trim();
  const m = text.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : text).trim();
}
function productsPageFallback(products: ShopifyProduct[], locale: Locale): string {
  const t = (x: string) => escapeHtml(translate(locale, x));
  const prefix = locale === "nl" ? "" : `/${locale}`;
  const money = (a: string) => `&euro;${locale === "en" ? parseFloat(a).toFixed(2) : parseFloat(a).toFixed(2).replace(".", ",")}`;
  const from = locale === "nl" ? "Vanaf" : locale === "fr" ? "Dès" : "From";
  const lang = locale === "nl" ? "" : ' lang="nl"';
  const p: string[] = [`<article id="prerendered-products" style="max-width:48rem;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.5">`];
  p.push(`<h1>${t("SenseGlow collectie")}</h1><ul>`);
  for (const prod of products) {
    const n = prod.node;
    const content = getProductContent(n.handle);
    const price = n.priceRange?.minVariantPrice;
    const url = `${SITE_URL}${prefix}/product/${n.handle}`;
    p.push(`<li><h2><a href="${escapeAttr(url)}">${escapeHtml(n.title)}</a></h2>`);
    if (price) p.push(`<p>${from} ${money(price.amount)}</p>`);
    if (content?.hero.subtitle) p.push(`<p>${t(content.hero.subtitle)}</p>`);
    if (n.description) p.push(`<p${lang}>${escapeHtml(firstSentence(n.description))}</p>`);
    p.push(`<p><a href="${escapeAttr(url)}">${escapeHtml(n.title)}</a></p></li>`);
  }
  p.push(`</ul><h2>${t("Meer lampen, lagere prijs")}</h2><p>${t(OFFER_TEXT)}</p><p>${t(MIX_NOTE)}</p><ul>`);
  for (const lp of LANDING_PAGES.filter((page) => !page.noindex)) p.push(`<li><a href="${escapeAttr(`${SITE_URL}${lp.path}`)}">${escapeHtml(lp.h1)}</a></li>`);
  p.push(`</ul><h2>${t("Verzending en retour")}</h2><ul>${SHIPPING_RETURNS.map((x) => `<li>${t(x)}</li>`).join("")}</ul>`);
  p.push(`</article>`);
  return p.join("");
}

/** 'Waarom SenseGlow'-checklist in de server-HTML. */
function whyMarkup(handles: string[], locale: Locale): string {
  const t = (x: string) => escapeHtml(translate(locale, x));
  const prefix = locale === "nl" ? "" : `/${locale}`;
  return `<h2>${t(WHY_HEADING)}</h2><ul>${whyItems(handles).map((x) => `<li>${t(x)}</li>`).join("")}<li><a href="${escapeAttr(`${SITE_URL}${prefix}/contact`)}">${t(WHY_CONTACT_TEXT)}</a></li></ul>`;
}

const euro = (n: number) => `€${n.toFixed(2).replace(".", ",")}`;
const googleRatingMarkup = () => `<p>★★★★★ ${escapeHtml(googleRatingLabel())}</p>`;
/** Voorgeselecteerde keuze met totaal en prijs per lamp, uit de Shopify-prijs. */
function offerLine(o: LandingPage["offers"][number], prod: ShopifyProduct | undefined): string {
  const q = landingOfferPrice(o, prod?.node.variants.edges.map((x) => x.node) ?? []);
  if (!q) return "";
  if (q.qty === 1) return euro(q.total);
  return `${q.qty} lampen (${Math.round(q.rate * 100)}% korting): ${euro(q.total)}, ${euro(q.perLamp)} per lamp`;
}

/** Landingspagina in de server-HTML: zelfde inhoud als de React-pagina. */
function landingFallback(page: LandingPage, products: Record<string, ShopifyProduct>): string {
  const e = escapeHtml;
  const p: string[] = [`<article id="prerendered-landing" style="max-width:60rem;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.5">`];
  const pushSteps = () => {
    if (!page.steps) return;
    p.push(`<h2>${e(page.steps.heading)}</h2><ol>${page.steps.items.map((step) => `<li>${e(step.text)}</li>`).join("")}</ol>`);
  };
  const pushOffers = () => {
    p.push(`<ul>`);
    for (const o of page.offers) {
      const prod = products[o.handle];
      const img = offerImage(o, prod?.node.images?.edges?.map((x) => x.node) ?? []);
      p.push(`<li>${img ? `<img src="${escapeAttr(img.url)}" alt="${escapeAttr(img.altText || o.label)}" width="400" height="400" />` : ""}<h2>${e(o.label)}</h2>${o.note ? `<p>${e(o.note)}</p>` : ""}${o.choices ? `<p>${e(o.choices.join(" of "))}</p>` : ""}${o.stepQuestion && o.stepChoices ? `<p>${e(o.stepQuestion)} ${e(o.stepChoices.map((c) => `${c.label}: ${c.optionValue}`).join(". "))}.</p>` : ""}${o.choiceNote ? `<p>${e(o.choiceNote)}</p>` : ""}<p>${e(offerLine(o, prod))}</p><a href="${escapeAttr(`${SITE_URL}${offerProductHref(o)}`)}">In winkelwagen</a>${placementGuideBonusMarkup(o.handle)}</li>`);
    }
    p.push(`</ul><p>${e(deliveryBetweenText())}</p>`);
    p.push(`<p><a href="${SITE_URL}/retourneren">${e(SUPPORT_TRUST)}</a></p>`);
    p.push(googleRatingMarkup());
  };
  const pushFaqs = () => p.push(`<h2>Veelgestelde vragen</h2>${page.faqs.map((f) => `<h3>${e(f.question)}</h3><p>${e(f.answer)}</p>`).join("")}`);

  p.push(`<h1>${e(page.h1)}</h1><p>${e(page.intro)}</p>`);
  if (page.layout === "steps-first") pushSteps();
  pushOffers();
  if (page.layout === "steps-after-buy" || (!page.layout && page.steps)) pushSteps();
  if (page.layout) {
    pushFaqs();
    p.push(`</article>`);
    return p.join("");
  }

  if (page.pickerNote) p.push(`<p>${e(page.pickerNote)}</p>`);
  if (page.offers.some((o) => isOfferProduct(o.handle))) p.push(`<p>${e(OFFER_TEXT)}</p><p>${e(MIX_NOTE)}</p>`);
  if (page.why) p.push(whyMarkup([...new Set(page.offers.map((o) => o.handle))], "nl"));
  if (page.extra) {
    p.push(`<h2>${e(page.extra.heading)}</h2><p>${e(page.extra.text)}</p><ul>`);
    for (const o of page.offers) p.push(`<li>${e(o.label)}: ${e(offerLine(o, products[o.handle]))}</li>`);
    p.push(`</ul>`);
  }
  p.push(`<h2>${e(page.benefitsHeading ?? "Waarom deze keuze")}</h2><ul>${[...page.benefits, WARRANTY_TEXT].map((b) => `<li>${e(b)}</li>`).join("")}</ul>`);
  for (const sec of page.sections ?? []) p.push(`<h2>${e(sec.heading)}</h2><ul>${sec.items.map((x) => `<li>${e(x)}</li>`).join("")}</ul>`);
  p.push(`<h2>Specificaties</h2>`);
  for (const t of page.specs) {
    p.push(`<table><caption>${e(t.product)}</caption><tbody>${t.rows.map(([k, v]) => `<tr><th scope="row">${e(k)}</th><td>${e(v)}</td></tr>`).join("")}</tbody></table>`);
  }
  pushFaqs();
  if (page.alternative) p.push(`<h2>${e(page.alternative.heading)}</h2><p>${e(page.alternative.text)}</p><p><a href="${escapeAttr(`${SITE_URL}${page.alternative.href}`)}">${e(page.alternative.label)}</a></p>`);
  p.push(`</article>`);
  return p.join("");
}

function homeTilePrice(products: ShopifyProduct[], href: string, locale: Locale): string {
  const n = products.find((p) => `/product/${p.node.handle}` === href)?.node;
  const a = n?.priceRange?.minVariantPrice?.amount;
  if (!a) return "";
  const v = locale === "en" ? parseFloat(a).toFixed(2) : parseFloat(a).toFixed(2).replace(".", ",");
  return `<p>${escapeHtml(translate(locale, "Vanaf"))} &euro;${v}</p>`;
}

/** Leesbare homepage-tekst in de server-HTML, zichtbaar zonder JavaScript. */
function homeFallback(locale: Locale, products: ShopifyProduct[] = []): string {
  const t = (x: string) => escapeHtml(translate(locale, x));
  const prefix = locale === "nl" ? "" : `/${locale}`;
  const p: string[] = [`<article id="prerendered-home" style="max-width:48rem;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.5">`];
  p.push(`<p>${t(HOME_HERO.eyebrow)}</p><h1>${t(HOME_HERO.h1)}</h1><p>${t(HOME_HERO.subtitle)}</p>`);
  const heroProduct = products.find((x) => x.node.handle === HOME_HERO_PRODUCT)?.node;
  if (heroProduct) {
    const a = heroProduct.priceRange?.minVariantPrice?.amount;
    const v = a ? (locale === "en" ? parseFloat(a).toFixed(2) : parseFloat(a).toFixed(2).replace(".", ",")) : null;
    p.push(`<p><a href="${escapeAttr(`${SITE_URL}${prefix}/product/${heroProduct.handle}`)}">${escapeHtml(heroProduct.title)}</a>${v ? ` ${escapeHtml(translate(locale, "Vanaf"))} &euro;${v}` : ""}</p>`);
  }
  p.push(`<p>${t(OFFER_TEXT)}</p>`);
  p.push(`<section><h2>${locale === "en" ? "Customer experience" : "Ervaring van onze klant"}</h2><p>★★★★★</p><p>${GOOGLE_REVIEW.count} ${GOOGLE_REVIEW.count === 1 ? "review" : "reviews"}</p><blockquote>${escapeHtml(googleReviewText(locale))}</blockquote><p>${escapeHtml(googleReviewAttribution(locale))}</p>${locale === "nl" ? "<p><small>(vertaald uit het Engels)</small></p>" : ""}</section>`);
  p.push(`<h2>${t(HOME_TILES_HEADING)}</h2><p>${t(HOME_TILES_SUBTITLE)}</p><ul>${HOME_TILES.map((x) => {
    const product = products.find((prod) => prod.node.handle === tileHandle(x))?.node;
    const image = homeTileImage(x, product?.images.edges.map((edge) => edge.node) ?? [], product?.featuredImage);
    return `<li><a href="${escapeAttr(`${SITE_URL}${prefix}${x.href}`)}">${image ? `<img src="${escapeAttr(image.url)}" alt="${escapeAttr(image.altText ?? product?.title ?? x.title)}" width="400" height="400" loading="lazy" />` : ""}<h3>${t(x.title)}</h3></a><p>${t(x.body)}</p>${homeTilePrice(products, `/product/${tileHandle(x)}`, locale)}</li>`;
  }).join("")}</ul>`);
  p.push(`<h2>${t(HOME_PILLARS_HEADING)}</h2><ul>${HOME_PILLARS.map((x) => `<li><h3>${t(x.title)}</h3><p>${t(x.body)}</p></li>`).join("")}</ul>`);
  p.push(`<h2>${t(HOME_STORY.heading)}</h2>${HOME_STORY.paragraphs.map((x) => `<p>${t(x)}</p>`).join("")}`);
  p.push(`<h2>${t("Veelgestelde vragen")}</h2>${HOME_FAQS.map((f) => `<h3>${t(f.question)}</h3><p>${t(f.answer)}</p>`).join("")}`);
  p.push(`</article>`);
  return p.join("");
}

const LEGAL_PAGES: Record<string, ComponentType> = {
  "/contact": ContactContent,
  "/voorwaarden": TermsContent,
  "/privacy": PrivacyContent,
  "/retourneren": ReturnsContent,
  "/verzending": ShippingContent,
  "/reviews-beleid": ReviewPolicyContent,
  [PLACEMENT_GUIDE_PATH]: PlacementGuideContent,
};

/** Vertaal losse tekstknopen in statische markup met het woordenboek. */
function translateMarkup(locale: Locale, html: string): string {
  if (locale === "nl") return html;
  return html.replace(/>([^<>]+)</g, (m, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return m;
    const decoded = trimmed.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
    const hit = DICTS[locale][decoded];
    return hit ? `>${text.replace(trimmed, escapeHtml(hit))}<` : m;
  });
}

function legalFallback(path: string, locale: Locale): string | null {
  if (path === "/over") return `<article id="prerendered-legal">${renderToStaticMarkup(createElement(BehindSenseGlow))}</article>`;
  const Comp = LEGAL_PAGES[path];
  if (!Comp) return null;
  try {
    const markup = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Comp)));
    return `<article id="prerendered-legal">${translateMarkup(locale, markup)}</article>`;
  } catch (error) {
    console.warn(`[prerender] ${path}: inhoud niet te renderen`, error);
    return null;
  }
}

const FOOTER_MARKUP = `<footer id="prerendered-footer" style="max-width:48rem;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;font-size:12px"><p>Vragen? Mail <a href="mailto:support@senseglow.shop">support@senseglow.shop</a> – we antwoorden binnen 1 werkdag.</p><address style="font-style:normal"><p>${escapeHtml(FOOTER_BUSINESS_LINE)}</p></address></footer>`;

function writeRoute(path: string, html: string) {
  html = html
    .replace(
      /<\/head>/i,
      `    <style>.js-on #prerendered-footer{display:none}</style><script>document.documentElement.classList.add("js-on")</script>\n  </head>`,
    )
    .replace(/(<script type="module")/i, `${FOOTER_MARKUP}\n    $1`);
  const outPath =
    path === "/" ? resolve(DIST, "index.html") : resolve(DIST, `.${path}/index.html`);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
}

/* ------------------------------------------------------------------- main */

async function main() {
  if (!existsSync(TEMPLATE_PATH)) {
    console.warn("[prerender] dist/index.html niet gevonden, overgeslagen.");
    return;
  }

  const rawTemplate = readFileSync(TEMPLATE_PATH, "utf8");
  const ogImage = extractOgImage(rawTemplate);
  const template = stripTemplateHead(rawTemplate);

  if (!/<\/head>/i.test(template)) {
    console.warn("[prerender] geen </head> in template, overgeslagen.");
    return;
  }

  const render = (input: HeadInput) => {
    const locale = localeOf(input.path);
    return template
      .replace(/<html([^>]*)\blang="[^"]*"/i, `<html$1lang="${locale}"`)
      .replace(
        /<\/head>/i,
        `${buildHead({ ogImage, ...input, seo: localizeSeo(locale, input.seo) })}\n  </head>`,
      );
  };

  let written = 0;
  let degraded = 0;

  // Catalogus eenmalig ophalen voor home en /producten.
  const catalogProducts: ShopifyProduct[] = [];
  const fetched = await Promise.all(
    ENABLED_PRODUCT_HANDLES.map(async (handle) => {
      try {
        return await fetchProduct(handle);
      } catch {
        return null;
      }
    }),
  );
  for (const p of fetched) if (p) catalogProducts.push(p);
  if (catalogProducts.length !== ENABLED_PRODUCT_HANDLES.length) {
    console.warn(
      `[prerender] catalogus onvolledig: ${catalogProducts.length}/${ENABLED_PRODUCT_HANDLES.length} producten opgehaald.`,
    );
  }
  // Op de homepage staat de H1 al in de homepagetekst; daar wordt de catalogus een H2.
  const homeCatalogMarkup = catalogFallback(catalogProducts, "h2");

  // Vaste routes
  for (const path of STATIC_ROUTES) {
    const cleanPath = path.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
    const seo = getRouteSeo(cleanPath) ?? DEFAULT_SEO;
    const schemas: unknown[] = [];
    if (path === "/") schemas.push(organizationSchema());
    schemas.push(
      breadcrumbSchema(
        path === "/"
          ? [{ name: "Home", path: "/" }]
          : [
              { name: "Home", path: "/" },
              { name: seo.title.split(",")[0].split("|")[0].trim(), path },
            ],
      ),
    );
    const withCatalog = cleanPath === "/" || cleanPath === "/producten";
    if (withCatalog && catalogProducts.length) schemas.push(catalogSchema(catalogProducts, path));
    let html = render({ path, seo, schemas, ogType: "website" });
    if (cleanPath === "/" && homeCatalogMarkup) {
      html = html.replace(/(<div id="root">)/i, `$1${homeCatalogMarkup}`);
    }
    if (cleanPath === "/producten" && catalogProducts.length) {
      html = html
        .replace(
          /<\/head>/i,
          `    <style>.js-on #prerendered-products{display:none}</style><script>document.documentElement.classList.add("js-on")</script>\n  </head>`,
        )
        .replace(/(<div id="root">)/i, `$1${productsPageFallback(catalogProducts, localeOf(path))}`);
    }
    if (cleanPath === "/") {
      html = html
        .replace(
          /<\/head>/i,
          `    <style>.js-on #prerendered-home{display:none}</style><script>document.documentElement.classList.add("js-on")</script>\n  </head>`,
        )
        .replace(/(<div id="root">)/i, `$1${homeFallback(localeOf(path), catalogProducts)}`);
    }
    const legal = legalFallback(cleanPath, localeOf(path));
    if (legal) {
      html = html
        .replace(/<\/head>/i, `    <style>.js-on #prerendered-legal{display:none}</style>\n  </head>`)
        .replace(/(<div id="root">)/i, `$1${legal}`);
    }
    writeRoute(path, html);
    written++;
  }

  // Landingspagina's (alleen Nederlands)
  const byHandle: Record<string, ShopifyProduct> = {};
  for (const prod of catalogProducts) byHandle[prod.node.handle] = prod;
  for (const page of LANDING_PAGES) {
    const first = page.offers[0];
    const images = first ? byHandle[first.handle]?.node.images?.edges?.map((e) => e.node) ?? [] : [];
    // De trapfunnel toont trapfoto's eerst; overige landingspagina's volgen hun scènekeuze.
    const lcpImage = page.funnel ? images.find((image) => /trap/i.test(image.altText ?? "")) ?? images[0] : first ? offerImage(first, images) : undefined;
    const lcp = lcpImage ? responsiveImg(lcpImage.url, "(min-width: 768px) 50vw, 100vw") : undefined;
    const imagePreload = lcp ? `<link rel="preload" as="image" href="${escapeAttr(lcp.src)}"${lcp.srcSet ? ` imagesrcset="${escapeAttr(lcp.srcSet)}" imagesizes="${escapeAttr(lcp.sizes)}"` : ""} fetchpriority="high" />` : "";
    const handles = [...new Set(page.offers.map((o) => o.handle))];
    const schemas: unknown[] = handles
      .filter((h) => byHandle[h])
      .map((h) => productSchema(byHandle[h], { path: page.path, description: page.description }));
    if (schemas.length < handles.length) {
      degraded++;
      console.warn(`[prerender] ${page.path}: niet alle producten opgehaald, Product-schema onvolledig.`);
    }
    schemas.push(breadcrumbSchema([{ name: "Home", path: "/" }, { name: page.h1, path: page.path }]));
    const html = render({ path: page.path, seo: { title: page.title, description: page.description }, schemas, ogType: "website", dutchOnly: true, noindex: page.noindex })
      .replace(
        /<\/head>/i,
        `    ${imagePreload}\n    <style>.js-on #prerendered-landing{display:none}</style><script>document.documentElement.classList.add("js-on")</script>\n  </head>`,
      )
      .replace(/(<div id="root">)/i, `$1${landingFallback(page, byHandle)}`);
    writeRoute(page.path, html);
    written++;
  }

  // Productroutes (parallel, faalveilig per route)
  await Promise.all(
    ENABLED_PRODUCT_HANDLES.flatMap((handle) => ["nl", "en", "fr"].map(async (locale) => {
      const path = `${locale === "nl" ? "" : `/${locale}`}/product/${handle}`;
      const seo = getProductSeo(handle) ?? DEFAULT_SEO;
      const schemas: unknown[] = [];
      let productImage: string | undefined;
      let fetchedProduct: ShopifyProduct | null = null;

      try {
        const product = await fetchProduct(handle);
        if (!product) throw new Error("product niet gevonden in Shopify");
        fetchedProduct = product;
        schemas.push(productSchema(product, { path, description: seo.description }));
        const firstImage = product.node.images?.edges?.[0]?.node?.url;
        if (firstImage) {
          productImage = firstImage.includes("?")
            ? `${firstImage}&width=1200&height=630&crop=center`
            : `${firstImage}?width=1200&height=630&crop=center`;
        }
        schemas.push(
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Producten", path: "/producten" },
            { name: product.node.title, path },
          ]),
        );
      } catch (error) {
        degraded++;
        console.warn(
          `[prerender] ${path}: Shopify-data niet beschikbaar (${
            error instanceof Error ? error.message : String(error)
          }), fallback naar client-render voor JSON-LD.`,
        );
        schemas.push(
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Producten", path: "/producten" },
            { name: seo.title.split(",")[0].split("|")[0].trim(), path },
          ]),
        );
      }

      const faqs = productQuestions(fetchedProduct?.node.descriptionHtml, new Date(), locale, (s) => translate(locale as Locale, s));
      if (fetchedProduct) schemas.push(productFaqSchema(faqs));
      const html = render({ path, seo, schemas, ogType: "product", ogImage: productImage ?? ogImage })
        .replace(
          /<\/head>/i,
          `    <style>.js-on #prerendered-product{display:none}</style><script>document.documentElement.classList.add("js-on")</script>\n  </head>`,
        )
        .replace(/(<div id="root">)/i, `$1${productFallback(handle, fetchedProduct, locale as Locale, faqs)}`);
      writeRoute(path, html);
      written++;
    })),
  );

  console.log(
    `[prerender] ${written} routes geschreven${degraded ? `, ${degraded} zonder Shopify-data` : ""}.`,
  );
}

main().catch((error) => {
  // Nooit de build breken.
  console.warn("[prerender] overgeslagen door fout:", error);
});
