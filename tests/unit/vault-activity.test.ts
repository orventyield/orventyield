import { readFileSync } from "node:fs";
import { encodeFunctionData, erc20Abi, type Address, type Hex } from "viem";
import { Attribution } from "ox/erc8021";
import { describe, expect, it, vi } from "vitest";
import { ATTRIBUTION_SUFFIX, isOrventYieldInput, withAttribution } from "../../src/lib/attribution";
import { ROBINHOOD, ROBINHOOD_EXPLORER } from "../../src/lib/contracts/robinhood";
import { DEPOSIT, PROXY_CREATION, WITHDRAW, readNetworkActivity, readPlatformActivity, type ActivityClient } from "../../src/lib/vaultActivityReader";
import {
  PLATFORM_FROM_BLOCK,
  VAULT,
  addrUrl,
  fmtAgo,
  fmtCompact,
  fmtUtc,
  newestFirst,
  totals,
  txUrl,
  windowStart,
  type VaultFlow,
} from "../../src/lib/vaultActivity";

const h = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hex;
const a = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as Address;
const approve = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [ROBINHOOD.steakhouseUsdgVault, 30_000_000n] });

describe("ERC-8021 attribution", () => {
  it("is the schema-0 suffix for the single code 'orventyield'", () => {
    expect(ATTRIBUTION_SUFFIX).toBe("0x6f7276656e747969656c640b0080218021802180218021802180218021");
    expect(Attribution.fromData(`0x${ATTRIBUTION_SUFFIX.slice(2)}` as Hex)).toEqual({ codes: ["orventyield"], id: 0 });
  });
  it("appends once and leaves the ABI-encoded call untouched in front", () => {
    const tagged = withAttribution(approve);
    expect(tagged.startsWith(approve)).toBe(true);
    expect(tagged.length).toBe(approve.length + ATTRIBUTION_SUFFIX.length - 2);
    expect(withAttribution(tagged)).toBe(tagged);
  });
  it("recognises only inputs that END with an attribution listing orventyield", () => {
    expect(isOrventYieldInput(withAttribution(approve))).toBe(true);
    expect(isOrventYieldInput(withAttribution("0x"))).toBe(true);
    expect(isOrventYieldInput(`${approve}${Attribution.toDataSuffix({ codes: ["baseapp", "orventyield"] }).slice(2)}` as Hex)).toBe(true);
    for (const bad of [approve, "0x", "", null, undefined, "nothex", `${withAttribution(approve)}00`, `${approve}${Attribution.toDataSuffix({ codes: ["baseapp"] }).slice(2)}`]) {
      expect(isOrventYieldInput(bad as Hex), String(bad)).toBe(false);
    }
  });
  it("both send loops tag every transaction (simulate, estimate and send use the tagged calldata)", () => {
    for (const f of ["src/features/account/useMorphoAccount.ts", "src/features/account/useSafeAccount.ts"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toContain("const data = withAttribution(step.data)");
      expect(src, f).toContain("sendTransactionAsync({ to: step.to, data, chainId, gas })");
      expect(src, f).not.toMatch(/sendTransactionAsync\(\{ to: step\.to, data: step\.data/);
    }
  });
});

describe("vault activity: pure helpers", () => {
  const f = (kind: "deposit" | "withdraw", block: number, logIndex: number, assets: bigint): VaultFlow => ({ kind, txHash: h(block * 100 + logIndex), block: BigInt(block), logIndex, assets, owner: a(1) });

  it("reads the vault's and the factory's real events", () => {
    expect(VAULT).toBe(ROBINHOOD.steakhouseUsdgVault);
    expect([DEPOSIT.name, WITHDRAW.name, PROXY_CREATION.name]).toEqual(["Deposit", "Withdraw", "ProxyCreation"]);
  });
  it("totals count and sum each kind, zero when empty", () => {
    const flows = [f("deposit", 1, 0, 1n), f("deposit", 2, 0, 2_000_000n), f("withdraw", 3, 0, 5n)];
    expect(totals(flows, "deposit")).toEqual({ count: 2, volume: 2_000_001n });
    expect(totals(flows, "withdraw")).toEqual({ count: 1, volume: 5n });
    expect(totals([], "deposit")).toEqual({ count: 0, volume: 0n });
  });
  it("sorts newest first by block, then log index", () => {
    const out = newestFirst([f("deposit", 1, 0, 1n), f("withdraw", 3, 1, 1n), f("deposit", 3, 4, 1n), f("deposit", 2, 9, 1n)]);
    expect(out.map((x) => `${x.block}:${x.logIndex}`)).toEqual(["3:4", "3:1", "2:9", "1:0"]);
  });
  it("finds the block about N seconds back from the measured block time", () => {
    // 100k blocks in 10,000 s = 10 blocks/s -> 24h is 864,000 blocks back
    expect(windowStart(1_000_000n, 20_000, 900_000n, 10_000, 86_400)).toBe(136_000n);
    expect(windowStart(500_000n, 20_000, 400_000n, 10_000, 86_400)).toBe(0n); // clamps at genesis
    expect(windowStart(10n, 100, 10n, 100, 60)).toBe(10n); // degenerate sample
  });
  it("formats compact USDG in bigint: zero, dust, thresholds, max, negative", () => {
    expect(fmtCompact(0n)).toBe("0.00");
    expect(fmtCompact(1n)).toBe("0.00");
    expect(fmtCompact(999_990_000n)).toBe("999.99");
    expect(fmtCompact(1_000_000_000n)).toBe("1.00K");
    expect(fmtCompact(1_534_000_000_000n)).toBe("1.53M");
    expect(fmtCompact(2n ** 256n - 1n)).toMatch(/B$/);
    expect(fmtCompact(-250_000_000_000n)).toBe("-250.00K");
  });
  it("formats times in fixed UTC and relative form", () => {
    expect(fmtUtc(Date.parse("2026-12-17T02:35:40Z"))).toBe("17 Dec 2026, 02:35:40 UTC");
    expect(fmtUtc(Number.NaN)).toBe("");
    const now = Date.parse("2026-12-17T03:00:00Z");
    expect(fmtAgo(now - 5_000, now)).toBe("5s ago");
    expect(fmtAgo(now - 4 * 60_000, now)).toBe("4m ago");
    expect(fmtAgo(now - 3 * 3_600_000, now)).toBe("3h ago");
    expect(fmtAgo(now - 2 * 86_400_000, now)).toBe("2d ago");
    expect(fmtAgo(now + 9_000, now)).toBe("0s ago");
  });
  it("links only well-formed hashes and addresses to Robinhood Chain's Blockscout", () => {
    expect(txUrl(h(1))).toBe(`${ROBINHOOD_EXPLORER}/tx/${h(1)}`);
    expect(addrUrl(VAULT)).toBe(`${ROBINHOOD_EXPLORER}/address/${VAULT}`);
    for (const bad of [null, undefined, "", "0x1234", `${h(1)}00`, `https://evil.example/${h(1)}`]) {
      expect(txUrl(bad), String(bad)).toBeNull();
      expect(addrUrl(bad), String(bad)).toBeNull();
    }
  });
});

// ---------- readers against a mocked chain ----------

type Log = { transactionHash: Hex; blockNumber: bigint; logIndex: number; args: Record<string, unknown> };
function mockClient(opts: { head: bigint; secondsPerBlock: number; logs: Record<string, Log[]>; inputs: Record<string, Hex> }) {
  const getLogs = vi.fn(async (q: { address: Address; event: { name: string }; args?: { owner?: Address[] } }) => {
    const all = opts.logs[q.event.name] ?? [];
    const owners = q.args?.owner?.map((o) => o.toLowerCase());
    return owners ? all.filter((l) => owners.includes(String(l.args.owner).toLowerCase())) : all;
  });
  const client = {
    getBlockNumber: vi.fn(async () => opts.head),
    getBlock: vi.fn(async ({ blockNumber }: { blockNumber: bigint }) => ({ timestamp: BigInt(Math.floor(Number(blockNumber) * opts.secondsPerBlock)) })),
    getTransaction: vi.fn(async ({ hash }: { hash: Hex }) => ({ input: opts.inputs[hash.toLowerCase()] ?? "0x" })),
    getLogs,
  };
  return { client: client as unknown as ActivityClient, getLogs };
}
const log = (tx: number, block: number, args: Record<string, unknown>, logIndex = 0): Log => ({ transactionHash: h(tx), blockNumber: BigInt(block), logIndex, args });

describe("readNetworkActivity", () => {
  it("counts every deposit and withdrawal in ~24h and returns the newest with block times", async () => {
    const { client } = mockClient({
      head: 2_000_000n,
      secondsPerBlock: 0.1,
      logs: {
        Deposit: [log(1, 1_999_000, { owner: a(1), assets: 10_000_000n }), log(2, 1_999_900, { owner: a(2), assets: 5_000_000n })],
        Withdraw: [log(3, 1_999_950, { owner: a(1), assets: 1_000_000n })],
      },
      inputs: {},
    });
    const n = await readNetworkActivity(client, { feed: 2 });
    expect(n.toBlock).toBe(2_000_000n);
    expect(n.fromBlock).toBe(2_000_000n - 864_000n);
    expect(n.deposits).toEqual({ count: 2, volume: 15_000_000n });
    expect(n.withdrawals).toEqual({ count: 1, volume: 1_000_000n });
    expect(n.recent.map((r) => r.kind)).toEqual(["withdraw", "deposit", "deposit"]);
    expect(n.recent[0]!.time).toBe(199_995_000);
    expect(n.asOf).toBe(200_000_000);
  });

  it("keeps the newest withdrawals in the feed even when deposits are far busier", async () => {
    const deposits = Array.from({ length: 50 }, (_, i) => log(100 + i, 1_999_900 + i, { owner: a(1), assets: 1n }));
    const { client } = mockClient({ head: 2_000_000n, secondsPerBlock: 0.1, logs: { Deposit: deposits, Withdraw: [log(3, 1_990_000, { owner: a(2), assets: 9n })] }, inputs: {} });
    const n = await readNetworkActivity(client, { feed: 8 });
    expect(n.recent.filter((r) => r.kind === "deposit")).toHaveLength(8);
    expect(n.recent.filter((r) => r.kind === "withdraw").map((r) => r.txHash)).toEqual([h(3)]);
    expect(n.recent[0]!.block).toBe(1_999_949n);
  });
});

describe("readPlatformActivity", () => {
  const ourSafe = a(0xaa);
  const otherSafe = a(0xbb);
  const tagged = (n: number) => [h(n).toLowerCase(), withAttribution(approve)] as const;

  it("keeps only vault transactions that are themselves attributed, from Safes created through OrventYield", async () => {
    const { client, getLogs } = mockClient({
      head: PLATFORM_FROM_BLOCK + 1_000n,
      secondsPerBlock: 0.1,
      logs: {
        ProxyCreation: [log(10, Number(PLATFORM_FROM_BLOCK) + 1, { proxy: ourSafe }), log(11, Number(PLATFORM_FROM_BLOCK) + 2, { proxy: otherSafe })],
        Deposit: [log(20, Number(PLATFORM_FROM_BLOCK) + 10, { owner: ourSafe, assets: 30_000_000n }), log(21, Number(PLATFORM_FROM_BLOCK) + 11, { owner: ourSafe, assets: 7n }), log(22, Number(PLATFORM_FROM_BLOCK) + 12, { owner: otherSafe, assets: 1n })],
        Withdraw: [log(30, Number(PLATFORM_FROM_BLOCK) + 900, { owner: ourSafe, assets: 40_000n })],
      },
      inputs: Object.fromEntries([tagged(10), tagged(20), tagged(30)]), // tx 21 (same Safe, another app) and 11 are untagged
    });
    const p = await readPlatformActivity(client);
    expect(p.safes).toBe(1);
    expect(p.deposits).toEqual({ count: 1, volume: 30_000_000n });
    expect(p.withdrawals).toEqual({ count: 1, volume: 40_000n });
    expect(p.events.map((e) => e.txHash)).toEqual([h(30), h(20)]);
    expect(p.events.every((e) => e.time !== undefined)).toBe(true);
    // vault logs are asked for the OrventYield Safes only
    const vaultQueries = getLogs.mock.calls.map((c) => c[0]).filter((q) => q.address === VAULT);
    expect(vaultQueries.every((q) => JSON.stringify(q.args?.owner) === JSON.stringify([ourSafe]))).toBe(true);
  });

  it("is empty (and skips vault queries) until a Safe is created through OrventYield", async () => {
    const { client, getLogs } = mockClient({ head: PLATFORM_FROM_BLOCK + 10n, secondsPerBlock: 0.1, logs: { ProxyCreation: [log(11, Number(PLATFORM_FROM_BLOCK) + 2, { proxy: otherSafe })] }, inputs: {} });
    const p = await readPlatformActivity(client);
    expect(p).toMatchObject({ safes: 0, deposits: { count: 0, volume: 0n }, withdrawals: { count: 0, volume: 0n }, events: [] });
    expect(getLogs.mock.calls.some((c) => c[0].address === VAULT)).toBe(false);
  });
});

describe("contracts page", () => {
  it("shows the live Mainnet Activity section, no hardcoded snapshot", () => {
    const page = readFileSync("src/app/contracts/page.tsx", "utf8");
    expect(page).toContain('title="Mainnet Activity"');
    expect(page).toContain("<MainnetActivity />");
    expect(page).not.toMatch(/VAULT_ACTIVITY|PROOF_RUN/);
  });
});
