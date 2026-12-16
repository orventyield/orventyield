import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import { SOURCE_TOKENS } from "../../src/features/deposit/lifiWidgetConfig";
import { ARBITRUM } from "../../src/lib/contracts/arbitrum";
import { BRIDGE_SOURCES, CONTRACT_REGISTRY, MULTICALL3, addressUrl } from "../../src/lib/contracts/registry";
import { ROBINHOOD, ROBINHOOD_EXPLORER } from "../../src/lib/contracts/robinhood";
import { PROOF_RUN, proofDone, proofSafeUrl, proofTxUrl, type ProofRun } from "../../src/lib/proofRun";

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

describe("mainnet proof run", () => {
  const H = `0x${"ab".repeat(32)}`;
  it("a step is a link only with a well-formed 32-byte hash; anything else stays 'pending'", () => {
    expect(proofTxUrl("https://arbiscan.io", H)).toBe(`https://arbiscan.io/tx/${H}`);
    for (const bad of [null, undefined, "", "0x", "0x1234", `${H}00`, H.slice(0, -1), `0x${"zz".repeat(32)}`, `https://evil.example/${H}`]) {
      expect(proofTxUrl("https://arbiscan.io", bad), String(bad)).toBeNull();
    }
  });
  it("the Safe link needs a real address", () => {
    expect(proofSafeUrl("https://arbiscan.io", ARBITRUM.usdc)).toBe(`https://arbiscan.io/address/${ARBITRUM.usdc}`);
    expect(proofSafeUrl("https://arbiscan.io", "0xnope")).toBeNull();
    expect(proofSafeUrl("https://arbiscan.io", null)).toBeNull();
  });
  it("has the three client-requested steps on Robinhood Chain (the main chain), in order, linked to Blockscout", () => {
    expect(PROOF_RUN.chain).toBe("Robinhood Chain");
    expect(PROOF_RUN.explorer).toBe(ROBINHOOD_EXPLORER);
    expect(PROOF_RUN.explorer).toBe("https://robinhoodchain.blockscout.com");
    // USDG into the Steakhouse vault, never USDC/Aave (that was the old Arbitrum plan)
    const text = PROOF_RUN.steps.map((s) => `${s.title} ${s.detail}`).join(" ");
    expect(text).toMatch(/USDG/);
    expect(text).toMatch(/Steakhouse USDG vault/);
    expect(text).not.toMatch(/USDC|Aave|Arbitrum/);
    expect(proofTxUrl(PROOF_RUN.explorer, H)).toBe(`https://robinhoodchain.blockscout.com/tx/${H}`);
    expect(PROOF_RUN.steps.map((s) => s.id)).toEqual(["create-safe", "deposit", "withdraw-yield"]);
  });
  it("whatever is filled in is well formed: nothing half-pasted can ship", () => {
    for (const s of PROOF_RUN.steps) if (s.txHash !== null) expect(proofTxUrl(PROOF_RUN.explorer, s.txHash), s.id).not.toBeNull();
    if (PROOF_RUN.safe !== null) expect(proofSafeUrl(PROOF_RUN.explorer, PROOF_RUN.safe)).not.toBeNull();
  });
  it("counts only published steps", () => {
    const run: ProofRun = { ...PROOF_RUN, steps: PROOF_RUN.steps.map((s, i) => ({ ...s, txHash: i === 0 ? H : i === 1 ? "0xbad" : null })) };
    expect(proofDone(run)).toBe(1);
  });
});
