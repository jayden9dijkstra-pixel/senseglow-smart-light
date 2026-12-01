import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// De onderste knop op de Wall Lamp-productpagina roept addRef aan. Die moet de set en kleur
// uit het TrapFunnelPanel toevoegen, niet de standaardvariant van de pagina.
describe("Wall Lamp: herhaalde koopknop", () => {
  const panel = readFileSync("src/components/landing/TrapFunnel.tsx", "utf8");
  const hero = readFileSync("src/components/product/ProductFunnelHero.tsx", "utf8");

  it("TrapFunnelPanel registreert zijn eigen add via onAddRef", () => {
    expect(panel).toMatch(/onAddRef\?: \(fn: \(\) => void\) => void/);
    expect(panel).toMatch(/onAddRef\?\.\(add\);/);
  });

  it("de hero geeft onAddRef door aan het paneel en registreert zelf niet voor de Wall Lamp", () => {
    expect(hero).toMatch(/<TrapFunnelPanel[^>]*onAddRef=\{onAddRef\}/);
    expect(hero).toMatch(/if \(handle !== STEP_PRODUCT_HANDLE\) onAddRef\?\.\(add\);/);
  });
});
