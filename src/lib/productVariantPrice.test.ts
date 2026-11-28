import { describe, expect, it } from "vitest";
import { findVariant, type Variant } from "@/components/product/FunnelBuy";
import { quoteQty } from "./quantityOffer";
import { higherCompareAt } from "./price";

const variant = (color: string, size: string, amount: string): Variant => ({
  id: `${color}-${size}`, title: `${color} ${size}`, availableForSale: true,
  price: { amount, currencyCode: "EUR" },
  selectedOptions: [{ name: "Kleur", value: color }, { name: "Maat", value: size }],
});

describe("gekozen Shopify-variantprijs", () => {
  const variants = [variant("Zwart", "30 cm", "29.95"), variant("Zwart", "40 cm", "39.95"), variant("Zilver", "30 cm", "31.95")];
  it("maatkeuze gebruikt de prijs van de gekozen variant, niet de vanaf-prijs", () => {
    expect(findVariant(variants, "Zwart", "40 cm")?.price.amount).toBe("39.95");
  });
  it("kleurkeuze gebruikt ook de eigen Shopify-prijs", () => {
    expect(findVariant(variants, "Zilver", "30 cm")?.price.amount).toBe("31.95");
  });
  it("de 1/2/4-keuze rekent met de gekozen variantprijs na Black Friday", () => {
    const selected = findVariant(variants, "Zwart", "40 cm");
    expect(selected).toBeDefined();
    const price = Number(selected?.price.amount);
    const date = new Date("2026-12-01T12:00:00Z");
    expect([1, 2, 4].map((qty) => quoteQty(price, qty, date).total)).toEqual([39.95, 71.92, 135.84]);
  });
  it("de gekozen Shopify-setprijs blijft onafhankelijk van de lampenstaffel", () => {
    const sets = [variant("Wit", "4-delige set", "31.95"), variant("Wit", "8-delige set", "51.95")];
    expect(findVariant(sets, "Wit", "8-delige set")?.price.amount).toBe("51.95");
  });
  it("een oude prijs bestaat uitsluitend met een hogere Shopify compare-at", () => {
    expect(higherCompareAt(29.95, null)).toBeNull();
    expect(higherCompareAt(29.95, 29.95)).toBeNull();
    expect(higherCompareAt(29.95, 24.95)).toBeNull();
    expect(higherCompareAt(29.95, 39.95)).toBe(39.95);
  });
});