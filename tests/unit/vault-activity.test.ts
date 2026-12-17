import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROBINHOOD, ROBINHOOD_EXPLORER } from "../../src/lib/contracts/robinhood";
import { PROOF_RUN, proofTxUrl } from "../../src/lib/proofRun";
import { VAULT_ACTIVITY, fmtUtc } from "../../src/lib/vaultActivity";

describe("live vault activity snapshot (other users of the Steakhouse USDG vault)", () => {
  it("is about the vault the app uses, linked to Robinhood Chain's Blockscout", () => {
    expect(VAULT_ACTIVITY.vault).toBe(ROBINHOOD.steakhouseUsdgVault);
    expect(VAULT_ACTIVITY.explorer).toBe(ROBINHOOD_EXPLORER);
  });
  it("every event is a well-formed, unique tx with a positive USDG amount and a UTC time", () => {
    const hashes = VAULT_ACTIVITY.events.map((e) => e.txHash.toLowerCase());
    expect(new Set(hashes).size).toBe(hashes.length);
    for (const e of VAULT_ACTIVITY.events) {
      expect(proofTxUrl(VAULT_ACTIVITY.explorer, e.txHash), e.txHash).toBe(`${ROBINHOOD_EXPLORER}/tx/${e.txHash}`);
      expect(e.assets > 0n).toBe(true);
      expect(e.time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
      expect(Date.parse(e.time) <= Date.parse(VAULT_ACTIVITY.asOf)).toBe(true);
    }
    expect(VAULT_ACTIVITY.events.some((e) => e.kind === "deposit")).toBe(true);
    expect(VAULT_ACTIVITY.events.some((e) => e.kind === "withdraw")).toBe(true);
  });
  it("never leaks into the proof run: other people's transactions are not our proof", () => {
    const ours = new Set(PROOF_RUN.steps.map((s) => s.txHash?.toLowerCase()).filter(Boolean));
    for (const e of VAULT_ACTIVITY.events) expect(ours.has(e.txHash.toLowerCase())).toBe(false);
  });
  it("the page labels them as not made through OrventYield", () => {
    const page = readFileSync("src/app/contracts/page.tsx", "utf8");
    expect(page).toContain("They were not made through OrventYield");
    expect(page).toContain("Our own run through the app");
  });
  it("formats times the same on server and client", () => {
    expect(fmtUtc("2026-12-17T02:35:40Z")).toBe("17 Dec 2026, 02:35 UTC");
    expect(fmtUtc("garbage")).toBe("garbage");
  });
});
