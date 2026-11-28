import { describe, it, expect } from "vitest";
import { removeFallStatistics } from "./safetyCopy";

describe("onbewezen valstatistieken uit catalogus", () => {
  it("verwijdert de upstream claim en de daaraan gekoppelde risicobelofte", () => {
    const input = "Eén op de drie 65-plussers valt jaarlijks. De meeste valpartijen gebeuren op de trap, 's nachts. Dit is de simpelste manier om dat risico te verkleinen. USB-C oplaadbaar.";
    expect(removeFallStatistics(input)).toBe("USB-C oplaadbaar.");
  });
  it("verwijdert ook de numerieke claim", () => {
    expect(removeFallStatistics("1 op de 3 65-plussers valt jaarlijks. Warm licht.")).toBe("Warm licht.");
  });
});