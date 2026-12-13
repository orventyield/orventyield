/**
 * "Link your card": the user already has (or gets) a crypto card from a third-party provider (their KYC, their card), copies
 * that card's deposit address, and links it here. OrventYield never issues, holds or sees the card; it only sends the user's
 * own EARNED YIELD from the user's Safe to that address, on the one chain and token we support for that card.
 *
 * Principal never goes to a card. It can only leave through "Withdraw principal", which pays the user's own wallet.
 *
 * Everything that decides whether money may move is a pure function in this file, so it is unit tested:
 *  - which chain/token combinations exist at all (RAILS: USDC on Arbitrum One, USDG on Robinhood Chain, nothing else),
 *  - which provider may be used on which of those (CardProvider.networks),
 *  - which address is acceptable (validateCardAddress),
 *  - what a saved record must look like to be trusted again (parseLinkedCards),
 *  - the order of steps (linked -> test sent -> verified) and what each step allows (checkCardSend).
 */
import { getAddress, isAddress, type Address } from "viem";
import { ARBITRUM, ARBITRUM_CHAIN_ID } from "../contracts/arbitrum";
import { ROBINHOOD, ROBINHOOD_CHAIN_ID } from "../contracts/robinhood";

export type CardNetwork = "arbitrum" | "robinhood";
export type CardToken = "USDC" | "USDG";
export type ProviderId = "redotpay" | "avici" | "solcard" | "other";
export type CardStatus = "linked" | "test-sent" | "verified";

/** The only chain + token pairs a card can be topped up on. Anything else is refused, because a wrong network can lose funds. */
export interface CardRail {
  network: CardNetwork;
  chainId: number;
  chainName: string;
  token: CardToken;
}

export const RAILS: Readonly<Record<CardNetwork, CardRail>> = {
  arbitrum: { network: "arbitrum", chainId: ARBITRUM_CHAIN_ID, chainName: "Arbitrum One", token: "USDC" },
  robinhood: { network: "robinhood", chainId: ROBINHOOD_CHAIN_ID, chainName: "Robinhood Chain", token: "USDG" },
};

export const railLabel = (network: CardNetwork): string => `${RAILS[network].token} on ${RAILS[network].chainName}`;

export interface CardProvider {
  id: ProviderId;
  name: string;
  /** The supported rails this provider accepts deposits on. A provider is only listed if it accepts at least one. */
  networks: readonly CardNetwork[];
  /** Plain link to the provider's own site: no referral, affiliate or tracking parameters. Null for "Other card". */
  siteUrl: string | null;
  /** One line for lists: what this option is. */
  blurb: string;
  steps: (rail: CardRail) => string[];
  caution: string;
}

export const SHARED_CAUTION =
  "OrventYield is not affiliated with any card provider and never issues, holds or sees your card. Money you send is held by the provider under its own terms. Its identity checks (KYC), fees, limits and country availability apply.";

const providerSteps = (name: string, extra: string) => (r: CardRail) => [
  `Open ${name}, sign up and finish its identity check. ${name} does this, not OrventYield.`,
  `Create your card in the ${name} app.${extra}`,
  `In the app, open Deposit, choose ${r.token} and the ${r.chainName} network, and copy the deposit address it shows.`,
  "Come back here and paste that address.",
];

export const CARD_PROVIDERS: readonly CardProvider[] = [
  {
    id: "redotpay",
    name: "RedotPay",
    networks: ["arbitrum"],
    siteUrl: "https://www.redotpay.com",
    blurb: "Crypto card. Top up with USDC on Arbitrum One.",
    steps: providerSteps("RedotPay", ""),
    caution: `${SHARED_CAUTION} RedotPay lists the networks it accepts on its in-app Deposit page: confirm USDC on Arbitrum One is shown there before you send.`,
  },
  {
    id: "avici",
    name: "Avici",
    networks: ["arbitrum"],
    siteUrl: "https://avici.money",
    blurb: "Crypto card. Top up with USDC on Arbitrum One.",
    steps: providerSteps("Avici", ""),
    caution: `${SHARED_CAUTION} Avici does not publish its deposit networks on its website: confirm Arbitrum One is offered on Avici's deposit screen before you send.`,
  },
  {
    id: "solcard",
    name: "SolCard",
    networks: ["robinhood"],
    siteUrl: "https://www.solcard.cc",
    blurb: "Crypto card. Top up with USDG on Robinhood Chain.",
    steps: providerSteps("SolCard", ""),
    caution: `${SHARED_CAUTION} SolCard lists USDG on Robinhood Chain as a deposit option: confirm the network name in its app before you send anything.`,
  },
  {
    id: "other",
    name: "Other card",
    networks: ["arbitrum", "robinhood"],
    siteUrl: null,
    blurb: "Any card with a USDC (Arbitrum One) or USDG (Robinhood Chain) deposit address.",
    steps: (r) => [
      "Open your card app and go to its Deposit or Top up screen.",
      `Choose ${r.token} and the ${r.chainName} network. If your card does not offer ${r.token} on ${r.chainName}, it cannot be used here: do not pick a different network.`,
      "Copy the deposit address it shows.",
      "Come back here and paste that address.",
    ],
    caution: `${SHARED_CAUTION} Only use a card whose app clearly shows a deposit address for the exact network and token above.`,
  },
];

export const providerById = (id: string): CardProvider | undefined => CARD_PROVIDERS.find((p) => p.id === id);
export const supports = (p: CardProvider, network: CardNetwork): boolean => p.networks.includes(network);
export const providersFor = (network: CardNetwork): CardProvider[] => CARD_PROVIDERS.filter((p) => supports(p, network));

/** The test send: exactly $1.00 (6-decimal USDC/USDG base units). Nothing larger is allowed until the user has seen it arrive. */
export const TEST_SEND = 1_000_000n;

/** Contracts that must never be a card deposit address: a transfer there would be lost or would hit our own flow. */
export function protocolAddresses(network: CardNetwork): Address[] {
  const safe = [ARBITRUM.safeProxyFactory, ARBITRUM.safeL2Singleton, ARBITRUM.safeFallbackHandler, ARBITRUM.safeMultiSendCallOnly];
  return network === "arbitrum"
    ? [ARBITRUM.usdc, ARBITRUM.aavePool, ARBITRUM.aUsdc, ...safe]
    : [ROBINHOOD.usdg, ROBINHOOD.steakhouseUsdgVault, ROBINHOOD.morphoBlue, ROBINHOOD.safeProxyFactory, ROBINHOOD.safeL2Singleton, ROBINHOOD.safeFallbackHandler, ROBINHOOD.safeMultiSendCallOnly];
}

const BURN = ["0x0000000000000000000000000000000000000000", "0x000000000000000000000000000000000000dead"];

export type AddressCheck = { ok: true; address: Address } | { ok: false; reason: string };

export interface AddressContext {
  network: CardNetwork;
  /** The user's own wallet and Safe (any may be undefined while loading). Sending a "card top-up" to these is a mistake. */
  own: readonly (string | undefined)[];
}

/** Refuse anything that is not a plausible, safe card deposit address on this chain. Returns the checksummed address. */
export function validateCardAddress(input: string, ctx: AddressContext): AddressCheck {
  const v = input.trim();
  if (!v) return { ok: false, reason: "Paste the deposit address from your card app." };
  if (/\s/.test(v)) return { ok: false, reason: "Remove the spaces from the address." };
  if (!/^0x[0-9a-fA-F]{40}$/.test(v)) {
    return { ok: false, reason: "That is not an EVM address. It must start with 0x and be 42 characters long. Tron, Solana and Bitcoin addresses will not work here." };
  }
  // A mixed-case address carries a checksum: if it does not match, a character was mistyped or mis-copied.
  if (!isAddress(v, { strict: true })) return { ok: false, reason: "That address has a typo (its capital letters do not match). Copy it again from your card app." };
  const address = getAddress(v);
  const lower = address.toLowerCase();
  if (BURN.includes(lower)) return { ok: false, reason: "That is not a real deposit address." };
  if (ctx.own.some((o) => o && o.toLowerCase() === lower)) return { ok: false, reason: "That is your own wallet or Safe, not a card deposit address." };
  if (protocolAddresses(ctx.network).some((p) => p.toLowerCase() === lower)) return { ok: false, reason: "That is a token or protocol contract, not a card deposit address." };
  return { ok: true, address };
}

export interface LinkedCard {
  provider: ProviderId;
  network: CardNetwork;
  token: CardToken;
  address: Address;
  status: CardStatus;
  linkedAt: number;
}

/** One linked card per provider per network: "Other card" can be linked once on each chain. */
export type CardKey = `${ProviderId}:${CardNetwork}`;
export const cardKey = (c: Pick<LinkedCard, "provider" | "network">): CardKey => `${c.provider}:${c.network}`;

const STATUSES: readonly CardStatus[] = ["linked", "test-sent", "verified"];

/**
 * Read saved cards back from storage. Nothing in storage is trusted: every record is re-checked (known provider, a network that
 * provider supports, that network's token, a valid status, an address that passes validateCardAddress), and one card per
 * provider per network is kept. Bad records are dropped.
 */
export function parseLinkedCards(raw: string | null, own: readonly (string | undefined)[]): LinkedCard[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: LinkedCard[] = [];
  for (const r of data) {
    const rec = r as Partial<LinkedCard> | null;
    const p = typeof rec?.provider === "string" ? providerById(rec.provider) : undefined;
    if (!rec || !p || (rec.network !== "arbitrum" && rec.network !== "robinhood")) continue;
    const network = rec.network;
    if (!supports(p, network) || rec.token !== RAILS[network].token) continue;
    if (!STATUSES.includes(rec.status as CardStatus) || typeof rec.address !== "string") continue;
    const ok = validateCardAddress(rec.address, { network, own });
    if (!ok.ok || out.some((c) => cardKey(c) === cardKey({ provider: p.id, network }))) continue;
    out.push({ provider: p.id, network, token: RAILS[network].token, address: ok.address, status: rec.status as CardStatus, linkedAt: typeof rec.linkedAt === "number" ? rec.linkedAt : 0 });
  }
  return out;
}

/**
 * Link (or replace) the user's card for a provider on a network. A new or changed address always starts again at "linked": it
 * must be tested. A provider on a network it does not support is refused (the list comes back unchanged).
 */
export function linkCard(list: readonly LinkedCard[], provider: CardProvider, network: CardNetwork, address: Address, now: number): LinkedCard[] {
  if (!supports(provider, network)) return [...list];
  const key = cardKey({ provider: provider.id, network });
  return [...list.filter((c) => cardKey(c) !== key), { provider: provider.id, network, token: RAILS[network].token, address, status: "linked", linkedAt: now }];
}

/** The $1 test went out. Only a card that is still being tested can move to "test-sent". */
export function markTestSent(list: readonly LinkedCard[], key: CardKey): LinkedCard[] {
  return list.map((c) => (cardKey(c) === key && c.status !== "verified" ? { ...c, status: "test-sent" as const } : c));
}

/** The user saw the test arrive in the card app. Only possible after a test was sent. */
export function markVerified(list: readonly LinkedCard[], key: CardKey): LinkedCard[] {
  return list.map((c) => (cardKey(c) === key && c.status === "test-sent" ? { ...c, status: "verified" as const } : c));
}

export const unlinkCard = (list: readonly LinkedCard[], key: CardKey): LinkedCard[] => list.filter((c) => cardKey(c) !== key);

export type SendKind = "test" | "add";
export type SendCheck = { ok: true } | { ok: false; reason: string };

export const OVER_YIELD = "That is more than the yield you have earned. Only earned yield can go to a card; your principal stays in the vault.";

/**
 * May this amount go to this card right now? "test" is exactly $1.00 and only before verification; "add" needs a verified card.
 * `yieldLimit` is the earned yield that can be withdrawn right now: the ONLY source a card can be paid from. Never reduced
 * silently: refused.
 */
export function checkCardSend(card: Pick<LinkedCard, "status" | "token">, kind: SendKind, amount: bigint, yieldLimit: bigint): SendCheck {
  if (amount <= 0n) return { ok: false, reason: "Enter an amount greater than zero." };
  if (kind === "test") {
    if (card.status === "verified") return { ok: false, reason: "This card is already verified." };
    if (amount !== TEST_SEND) return { ok: false, reason: "The test send is exactly $1.00." };
    if (yieldLimit < TEST_SEND) return { ok: false, reason: `You need at least $1.00 of earned ${card.token} yield for the test. Yield accrues every second: check back soon.` };
    return { ok: true };
  }
  if (card.status !== "verified") return { ok: false, reason: "Send the $1 test and confirm it arrived before adding more." };
  if (amount > yieldLimit) return { ok: false, reason: OVER_YIELD };
  return { ok: true };
}

export const storageKey = (owner: string): string => `oy.linkedcards.v1.${owner.toLowerCase()}`;
