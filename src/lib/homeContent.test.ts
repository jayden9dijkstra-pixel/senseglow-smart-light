import { describe, expect, it } from "vitest";
import { HOME_TILES, homeTileImage } from "./homeContent";
import { ENABLED_PRODUCT_HANDLES } from "./productConfig";

describe("homepage-productkaarten", () => {
  it("Flex staat niet in de winkel of de homepage", () => {
    expect(ENABLED_PRODUCT_HANDLES).not.toContain("senseglow_flex");
    expect(HOME_TILES.some((tile) => tile.href === "/product/senseglow_flex")).toBe(false);
    expect(HOME_TILES).toHaveLength(4);
  });
  it("kiest voor alle kaarten de bestaande foto met de passende alt-tekst", () => {
    for (const tile of HOME_TILES) {
      const fallback = { altText: "Een andere Shopify-foto" };
      const matching = { altText: tile.imageAlt };
      expect(homeTileImage(tile, [fallback, matching], fallback)).toBe(matching);
    }
  });

  it("laat de huidige foto staan als de passende alt-tekst ontbreekt", () => {
    const fallback = { altText: "Huidige foto" };
    expect(homeTileImage(HOME_TILES[0], [{ altText: "Alleen een trapfoto" }], fallback)).toBe(fallback);
  });
});
