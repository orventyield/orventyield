import { describe, expect, it } from "vitest";
import { MARQUEE_ITEMS } from "../../src/components/landing/marqueeItems";

describe('homepage "Designed to work with" strip', () => {
  it("leads with the main chain's stack: Robinhood Chain, USDG, Morpho", () => {
    expect(MARQUEE_ITEMS.slice(0, 3)).toEqual(["Robinhood Chain", "USDG", "Morpho"]);
  });
  it("keeps the Arbitrum stack and lists every item once", () => {
    for (const t of ["Aave v3", "Safe", "Arbitrum", "USDC"]) expect(MARQUEE_ITEMS).toContain(t);
    expect(new Set(MARQUEE_ITEMS).size).toBe(MARQUEE_ITEMS.length);
  });
});
