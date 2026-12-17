import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import { SOURCE_TOKENS } from "../../src/features/deposit/lifiWidgetConfig";
import { ARBITRUM } from "../../src/lib/contracts/arbitrum";
import { BRIDGE_SOURCES, CONTRACT_REGISTRY, MULTICALL3, addressUrl } from "../../src/lib/contracts/registry";
import { ROBINHOOD } from "../../src/lib/contracts/robinhood";

const arb = CONTRACT_REGISTRY.find((c) => c.chainId === 42161)!;
const rh = CONTRACT_REGISTRY.find((c) => c.chainId === 4663)!;
const lower = (xs: readonly string[]) => xs.map((x) => x.toLowerCase());

describe("/contracts registry", () => {
  it("lists EVERY pinned address of each chain (nothing the app uses is left off the public page)", () => {
    for (const [name, a] of Object.entries(ARBITRUM)) expect(lower(arb.rows.map((r) => r.address)), `arbitrum.${name}`).toContain(a.toLowerCase());
    for (const [name, a] of Object.entries(ROBINHOOD)) expect(lower(rh.rows.map((r) => r.address)), `robinhood.${name}`).toContain(a.toLowerCase());
  });
  it("lists NOTHING that is not a pinned constant (no typed-in addresses)", () => {
    const allowedArb = lower([...Object.values(ARBITRUM), MULTICALL3]);
    const allowedRh = lower([...Object.values(ROBINHOOD), MULTICALL3]);
    for (const r of arb.rows) expect(allowedArb, r.name).toContain(r.address.toLowerCase());
    for (const r of rh.rows) expect(allowedRh, r.name).toContain(r.address.toLowerCase());
  });
  it("addresses are checksummed, unique per chain, and link to that chain's explorer over https", () => {
    for (const c of CONTRACT_REGISTRY) {
      expect(new Set(lower(c.rows.map((r) => r.address))).size, c.chain).toBe(c.rows.length);
      for (const r of c.rows) {
        expect(r.address).toBe(getAddress(r.address));
        const u = new URL(addressUrl(c.explorer, r.address));
        expect(u.protocol).toBe("https:");
        expect(u.pathname).toBe(`/address/${r.address}`);
      }
    }
    expect(arb.explorer).toBe("https://arbiscan.io");
    expect(rh.explorer).toBe("https://robinhoodchain.blockscout.com");
  });
  it("bridge sources mirror the widget allowlist, minus native ETH (no contract)", () => {
    expect(BRIDGE_SOURCES).toHaveLength(SOURCE_TOKENS.filter((t) => !/^0x0{40}$/.test(t.address)).length);
    expect(BRIDGE_SOURCES.every((t) => !/^0x0{40}$/.test(t.address))).toBe(true);
  });
});
