import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import { ARBITRUM, ARBITRUM_CHAIN_ID } from "../../src/lib/contracts/arbitrum";
import { ROBINHOOD, ROBINHOOD_CHAIN_ID } from "../../src/lib/contracts/robinhood";
import { CARD_PROVIDERS, OVER_YIELD, RAILS, TEST_SEND, cardKey, checkCardSend, linkCard, markTestSent, markVerified, parseLinkedCards, protocolAddresses, providerById, providersFor, storageKey, supports, unlinkCard, validateCardAddress, type LinkedCard } from "../../src/lib/linkedCards/cards";

const CARD = "0x00000000000000000000000000000000c0ffee01";
const CARD_CS = getAddress(CARD);
const SAFE = "0x1111111111111111111111111111111111111111";
const OWNER = "0x2222222222222222222222222222222222222222";
const ctx = (network: "arbitrum" | "robinhood" = "arbitrum") => ({ network, own: [SAFE, OWNER] as const });

describe("rails and providers", () => {
  it("only two chain/token rails exist: USDC on Arbitrum One and USDG on Robinhood Chain", () => {
    expect(Object.keys(RAILS).sort()).toEqual(["arbitrum", "robinhood"]);
    expect(RAILS.arbitrum).toEqual({ network: "arbitrum", chainId: ARBITRUM_CHAIN_ID, chainName: "Arbitrum One", token: "USDC" });
    expect(RAILS.robinhood).toEqual({ network: "robinhood", chainId: ROBINHOOD_CHAIN_ID, chainName: "Robinhood Chain", token: "USDG" });
  });
  it("RedotPay, Avici, SolCard and Other card, each listed with the networks it accepts", () => {
    expect(CARD_PROVIDERS.map((p) => [p.id, [...p.networks]])).toEqual([
      ["redotpay", ["arbitrum"]],
      ["avici", ["arbitrum"]],
      ["solcard", ["robinhood"]],
      ["other", ["arbitrum", "robinhood"]],
    ]);
    expect(providersFor("arbitrum").map((p) => p.id)).toEqual(["redotpay", "avici", "other"]);
    expect(providersFor("robinhood").map((p) => p.id)).toEqual(["solcard", "other"]);
  });
  it("every provider accepts at least one supported rail and nothing else", () => {
    for (const p of CARD_PROVIDERS) {
      expect(p.networks.length).toBeGreaterThan(0);
      for (const n of p.networks) expect(Object.keys(RAILS)).toContain(n);
    }
  });
  it("links go to the provider's own https site: no referral, affiliate or tracking parameters, no credentials", () => {
    for (const p of CARD_PROVIDERS) {
      if (p.id === "other") {
        expect(p.siteUrl).toBeNull();
        continue;
      }
      const u = new URL(p.siteUrl!);
      expect(u.protocol).toBe("https:");
      expect(u.search).toBe("");
      expect(u.hash).toBe("");
      expect(u.username + u.password).toBe("");
      expect(["www.redotpay.com", "avici.money", "www.solcard.cc"]).toContain(u.host);
    }
  });
  it("every provider explains the steps for each of its rails and warns that it is a third party", () => {
    for (const p of CARD_PROVIDERS) {
      for (const n of p.networks) {
        const steps = p.steps(RAILS[n]).join(" ");
        expect(p.steps(RAILS[n]).length).toBeGreaterThanOrEqual(4);
        expect(steps).toContain(RAILS[n].token);
        expect(steps).toContain(RAILS[n].chainName);
      }
      expect(p.caution).toContain("not affiliated");
      expect(p.caution).toContain("KYC");
    }
  });
  it("lookup by id", () => {
    expect(providerById("avici")?.networks).toEqual(["arbitrum"]);
    expect(providerById("nope")).toBeUndefined();
    expect(supports(providerById("solcard")!, "arbitrum")).toBe(false);
  });
});

describe("validateCardAddress: only a plausible, safe deposit address is accepted", () => {
  it("accepts a lowercase and a correctly checksummed address, and returns the checksummed form", () => {
    expect(validateCardAddress(CARD, ctx())).toEqual({ ok: true, address: CARD_CS });
    expect(validateCardAddress(`  ${CARD_CS}  `, ctx())).toEqual({ ok: true, address: CARD_CS });
  });
  it("rejects empty input and internal whitespace", () => {
    expect(validateCardAddress("", ctx()).ok).toBe(false);
    expect(validateCardAddress("   ", ctx()).ok).toBe(false);
    const r = validateCardAddress("0x0000 0000000000000000000000000000c0ffee01", ctx());
    expect(r).toEqual({ ok: false, reason: "Remove the spaces from the address." });
  });
  it("rejects other chains' formats (Tron, Solana, Bitcoin) and malformed hex with a clear reason", () => {
    for (const bad of ["TJRabPrwbZy45sbavfcjinPJC18kjpRTv8", "4Nd1m8f1c5y3VnoNPLmQ5vVTK8rD6pXQjQk2Z8xYbKp", "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq", "0x1234", "0xZZ00000000000000000000000000000000c0ffee", "c0ffee01"]) {
      const r = validateCardAddress(bad, ctx());
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.reason).toContain("EVM address");
    }
  });
  it("catches a single mistyped or mis-copied character through the checksum", () => {
    // flip the case of the first letter in the checksummed form
    const i = CARD_CS.slice(2).search(/[a-fA-F]/) + 2;
    const flipped = CARD_CS.slice(0, i) + (CARD_CS[i] === CARD_CS[i]!.toUpperCase() ? CARD_CS[i]!.toLowerCase() : CARD_CS[i]!.toUpperCase()) + CARD_CS.slice(i + 1);
    expect(flipped).not.toBe(CARD_CS);
    const r = validateCardAddress(flipped, ctx());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("typo");
  });
  it("rejects the zero and burn addresses", () => {
    expect(validateCardAddress("0x0000000000000000000000000000000000000000", ctx()).ok).toBe(false);
    expect(validateCardAddress("0x000000000000000000000000000000000000dEaD", ctx()).ok).toBe(false);
  });
  it("rejects the user's own wallet and Safe (any case), but only the ones that are known", () => {
    expect(validateCardAddress(SAFE.toUpperCase().replace("0X", "0x"), ctx()).ok).toBe(false);
    expect(validateCardAddress(OWNER, ctx())).toMatchObject({ ok: false });
    expect(validateCardAddress(OWNER, { network: "arbitrum", own: [undefined, undefined] }).ok).toBe(true);
  });
  it("rejects every token / protocol / Safe contract we use, on each chain", () => {
    for (const net of ["arbitrum", "robinhood"] as const) {
      for (const a of protocolAddresses(net)) expect(validateCardAddress(a, ctx(net)).ok, `${net} ${a}`).toBe(false);
    }
    expect(protocolAddresses("arbitrum")).toContain(ARBITRUM.usdc);
    expect(protocolAddresses("arbitrum")).toContain(ARBITRUM.aavePool);
    expect(protocolAddresses("arbitrum")).toContain(ARBITRUM.aUsdc);
    expect(protocolAddresses("robinhood")).toContain(ROBINHOOD.usdg);
    expect(protocolAddresses("robinhood")).toContain(ROBINHOOD.steakhouseUsdgVault);
    expect(protocolAddresses("robinhood")).toContain(ROBINHOOD.morphoBlue);
  });
  it("USDC is a forbidden target on Arbitrum", () => {
    expect(validateCardAddress(ARBITRUM.usdc, ctx("arbitrum")).ok).toBe(false);
  });
});

describe("state machine: linked -> test sent -> verified", () => {
  const redot = providerById("redotpay")!;
  const solcard = providerById("solcard")!;
  const other = providerById("other")!;
  it("a new link starts at 'linked'; relinking a provider replaces it and resets to 'linked'", () => {
    let list = linkCard([], redot, "arbitrum", CARD_CS, 1);
    expect(list).toEqual([{ provider: "redotpay", network: "arbitrum", token: "USDC", address: CARD_CS, status: "linked", linkedAt: 1 }]);
    list = markVerified(markTestSent(list, "redotpay:arbitrum"), "redotpay:arbitrum");
    expect(list[0]!.status).toBe("verified");
    const next = getAddress("0x00000000000000000000000000000000c0ffee02");
    list = linkCard(list, redot, "arbitrum", next, 2);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ address: next, status: "linked" }); // a new address must be tested again
  });
  it("a provider can never be linked on a network it does not accept", () => {
    expect(linkCard([], solcard, "arbitrum", CARD_CS, 1)).toEqual([]);
    expect(linkCard([], redot, "robinhood", CARD_CS, 1)).toEqual([]);
    expect(linkCard([], providerById("avici")!, "robinhood", CARD_CS, 1)).toEqual([]);
  });
  it("the token always comes from the network, never from the caller", () => {
    expect(linkCard([], other, "robinhood", CARD_CS, 1)[0]).toMatchObject({ network: "robinhood", token: "USDG" });
    expect(linkCard([], other, "arbitrum", CARD_CS, 1)[0]).toMatchObject({ network: "arbitrum", token: "USDC" });
  });
  it("cannot be verified without a test, and a verified card is not downgraded by a repeated test mark", () => {
    const list = linkCard([], redot, "arbitrum", CARD_CS, 1);
    expect(markVerified(list, "redotpay:arbitrum")[0]!.status).toBe("linked");
    const verified = markVerified(markTestSent(list, "redotpay:arbitrum"), "redotpay:arbitrum");
    expect(markTestSent(verified, "redotpay:arbitrum")[0]!.status).toBe("verified");
  });
  it("cards are independent per provider and per network (Other card can be linked once on each chain)", () => {
    let list = linkCard(linkCard([], redot, "arbitrum", CARD_CS, 1), solcard, "robinhood", getAddress("0x00000000000000000000000000000000c0ffee03"), 1);
    list = linkCard(list, other, "arbitrum", getAddress("0x00000000000000000000000000000000c0ffee04"), 1);
    list = linkCard(list, other, "robinhood", getAddress("0x00000000000000000000000000000000c0ffee05"), 1);
    expect(list.map(cardKey)).toEqual(["redotpay:arbitrum", "solcard:robinhood", "other:arbitrum", "other:robinhood"]);
    list = markTestSent(list, "other:robinhood");
    expect(list.find((c) => cardKey(c) === "other:arbitrum")!.status).toBe("linked");
    expect(unlinkCard(list, "redotpay:arbitrum").map(cardKey)).toEqual(["solcard:robinhood", "other:arbitrum", "other:robinhood"]);
  });
});

describe("checkCardSend: what each step allows, and only ever from earned yield", () => {
  const card = (status: LinkedCard["status"]) => ({ status, token: "USDC" as const });
  const big = 10n ** 12n;
  it("test send is exactly $1.00, only before verification, and needs that much earned yield", () => {
    expect(checkCardSend(card("linked"), "test", TEST_SEND, big)).toEqual({ ok: true });
    expect(checkCardSend(card("test-sent"), "test", TEST_SEND, big)).toEqual({ ok: true }); // can be resent
    expect(checkCardSend(card("linked"), "test", TEST_SEND + 1n, big).ok).toBe(false);
    expect(checkCardSend(card("linked"), "test", TEST_SEND - 1n, big).ok).toBe(false);
    expect(checkCardSend(card("linked"), "test", TEST_SEND, TEST_SEND - 1n).ok).toBe(false);
    expect(checkCardSend(card("linked"), "test", TEST_SEND, 0n).ok).toBe(false); // no yield yet: no fallback to principal
    expect(checkCardSend(card("verified"), "test", TEST_SEND, big).ok).toBe(false);
  });
  it("adding money needs a verified card", () => {
    for (const s of ["linked", "test-sent"] as const) expect(checkCardSend(card(s), "add", 5_000_000n, big)).toEqual({ ok: false, reason: "Send the $1 test and confirm it arrived before adding more." });
    expect(checkCardSend(card("verified"), "add", 5_000_000n, big)).toEqual({ ok: true });
  });
  it("zero and negative are refused; the yield limit is exact (boundary, dust and one base unit over)", () => {
    expect(checkCardSend(card("verified"), "add", 0n, big).ok).toBe(false);
    expect(checkCardSend(card("verified"), "add", -1n, big).ok).toBe(false);
    expect(checkCardSend(card("verified"), "add", 12_345_678n, 12_345_678n).ok).toBe(true);
    expect(checkCardSend(card("verified"), "add", 12_345_679n, 12_345_678n)).toEqual({ ok: false, reason: OVER_YIELD });
    expect(checkCardSend(card("verified"), "add", 1n, 1n).ok).toBe(true); // dust
    expect(checkCardSend(card("verified"), "add", 1n, 0n)).toEqual({ ok: false, reason: OVER_YIELD });
  });
  it("max values: a huge amount over a huge yield is still refused exactly at the boundary", () => {
    const max = 2n ** 255n;
    expect(checkCardSend(card("verified"), "add", max, max).ok).toBe(true);
    expect(checkCardSend(card("verified"), "add", max + 1n, max).ok).toBe(false);
  });
});

describe("parseLinkedCards: nothing read back from storage is trusted", () => {
  const good = { provider: "redotpay", network: "arbitrum", token: "USDC", address: CARD, status: "verified", linkedAt: 5 };
  const own = [SAFE, OWNER];
  it("round-trips a valid record (address comes back checksummed)", () => {
    expect(parseLinkedCards(JSON.stringify([good]), own)).toEqual([{ ...good, address: CARD_CS }]);
  });
  it("garbage, wrong shape and empty input give an empty list, never a throw", () => {
    for (const raw of [null, "", "not json", "{}", "123", "null", "[1,2,3]", "[null]"]) expect(parseLinkedCards(raw, own)).toEqual([]);
  });
  it("drops tampered records: unknown provider, provider on the wrong chain/token, bad status, bad address", () => {
    const bad = [
      { ...good, provider: "evilpay" },
      { ...good, network: "robinhood" },
      { ...good, network: "ethereum" },
      { ...good, provider: "solcard" },
      { ...good, provider: "avici", network: "robinhood", token: "USDG" },
      { ...good, token: "USDG" },
      { ...good, status: "approved" },
      { ...good, address: "0x1234" },
      { ...good, address: ARBITRUM.usdc },
      { ...good, address: SAFE },
      { ...good, address: OWNER },
    ];
    expect(parseLinkedCards(JSON.stringify(bad), own)).toEqual([]);
  });
  it("keeps one card per provider per network and ignores the rest", () => {
    const second = { ...good, address: "0x00000000000000000000000000000000c0ffee09" };
    expect(parseLinkedCards(JSON.stringify([good, second]), own)).toHaveLength(1);
    const o1 = { ...good, provider: "other" };
    const o2 = { ...good, provider: "other", network: "robinhood", token: "USDG" };
    expect(parseLinkedCards(JSON.stringify([good, o1, o2]), own).map(cardKey)).toEqual(["redotpay:arbitrum", "other:arbitrum", "other:robinhood"]);
  });
  it("records saved by the previous version (RedotPay / SolCard) still load", () => {
    const old = [good, { provider: "solcard", network: "robinhood", token: "USDG", address: "0x00000000000000000000000000000000c0ffee07", status: "linked", linkedAt: 1 }];
    expect(parseLinkedCards(JSON.stringify(old), own)).toHaveLength(2);
  });
  it("storage is keyed per wallet, case-insensitively, so one wallet never sees another's cards", () => {
    expect(storageKey("0xABCDEF0000000000000000000000000000000001")).toBe(storageKey("0xabcdef0000000000000000000000000000000001"));
    expect(storageKey(OWNER)).not.toBe(storageKey(SAFE));
  });
});

import { readFileSync } from "node:fs";

describe("source guards for the card-link feature", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  const PANEL = "src/components/dashboard/cards/LinkedCardPanel.tsx";
  const FILES = [PANEL, "src/features/card/useLinkedCards.ts", "src/lib/linkedCards/cards.ts"];
  it("no raw 40-hex address literal anywhere in the feature: addresses only come from the verified constants or the user's input", () => {
    // The only literals allowed are the two burn addresses the validator rejects.
    const burn = ["0x0000000000000000000000000000000000000000", "0x000000000000000000000000000000000000dead"];
    for (const f of FILES) expect((read(f).match(/0x[0-9a-fA-F]{40}\b/g) ?? []).filter((a) => !burn.includes(a.toLowerCase())), f).toEqual([]);
  });
  it("the only external link is the provider's configured site, opened with noopener noreferrer", () => {
    const src = read(PANEL);
    expect([...src.matchAll(/href=\{([^}]+)\}/g)].map((m) => m[1])).toEqual(["linkable.siteUrl"]);
    expect(src).toContain('rel="noopener noreferrer"');
    expect(src).toContain('target="_blank"');
    expect(src).not.toMatch(/https?:\/\//); // no URL literal in the component at all
  });
  it("no HTML injection and no direct chain access from the UI: React text only, wagmi/viem calls stay in hooks", () => {
    for (const f of [PANEL]) {
      const src = read(f);
      expect(src, f).not.toMatch(/dangerouslySetInnerHTML|innerHTML|eval\(/);
      expect(src, f).not.toMatch(/from "wagmi"|from "viem\/actions"|useWriteContract|sendTransaction/);
    }
    expect(read("src/features/card/useLinkedCards.ts")).not.toMatch(/from "wagmi"/);
  });
  it("sending re-validates the stored address and the step before any money moves, and only ever pays from yield", () => {
    const src = read(PANEL);
    const send = src.slice(src.indexOf("const send = async"));
    expect(send.indexOf("validateCardAddress")).toBeGreaterThan(-1);
    expect(send.indexOf("checkCardSend")).toBeGreaterThan(send.indexOf("validateCardAddress"));
    expect(send.indexOf("f.payFromYield")).toBeGreaterThan(send.indexOf("checkCardSend"));
  });
  it("no principal path to a card exists anywhere: not in the panel, the rules or the account hooks", () => {
    for (const f of [...FILES, "src/features/account/useSafeAccount.ts", "src/features/account/useMorphoAccount.ts", "src/components/dashboard/MainnetDashboard.tsx", "src/components/dashboard/robinhood/RobinhoodDashboard.tsx"]) {
      expect(read(f), f).not.toMatch(/payFromPrincipal|principalMax|CardSource|setSource/);
    }
  });
  it("guide steps and description are tucked behind a collapsible '?' button", () => {
    const src = read(PANEL);
    expect(src).toContain('data-testid="card-help-toggle"');
    expect(src).toContain('data-testid="card-help-guide"');
    expect(src).toContain("showHelp");
  });
});

import { freshHead } from "../../src/lib/aave/account";

describe("freshHead: log reads never stop at a cached, older block", () => {
  it("asks the node for the head with the block-number cache disabled", async () => {
    const calls: unknown[] = [];
    const client = { getBlockNumber: async (o?: unknown) => (calls.push(o), 123n) };
    expect(await freshHead(client)).toBe(123n);
    expect(calls).toEqual([{ cacheTime: 0 }]);
  });
  it("every log reader and account query uses it (no plain getBlockNumber() left in the engines)", () => {
    for (const f of ["src/lib/aave/account.ts", "src/lib/morpho/account.ts"]) {
      expect(readFileSync(f, "utf8").match(/\.getBlockNumber\(\)/g), f).toBeNull();
    }
    for (const f of ["src/features/account/useSafeAccount.ts", "src/features/account/useMorphoAccount.ts"]) {
      expect(readFileSync(f, "utf8")).toContain("getBlockNumber({ cacheTime: 0 })");
    }
  });
});
