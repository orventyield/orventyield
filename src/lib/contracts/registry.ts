import type { Address } from "viem";
import { SOURCE_TOKENS } from "../../features/deposit/lifiWidgetConfig";
import { ARBITRUM, ARBITRUM_CHAIN_ID } from "./arbitrum";
import { ROBINHOOD, ROBINHOOD_CHAIN_ID, ROBINHOOD_EXPLORER } from "./robinhood";

/**
 * The public list of every contract address OrventYield uses, built ONLY from the constants the app itself runs on, so the
 * /contracts and /docs pages can never drift from the code. Adding an address here means adding it to arbitrum.ts /
 * robinhood.ts first (with its on-chain check), never typing it in.
 */

export const ARBISCAN = "https://arbiscan.io";
/** Multicall3 at its canonical address (same on every chain; code checked on Arbitrum One and Robinhood Chain). Read batching only. */
export const MULTICALL3: Address = "0xcA11bde05977b3631167028862bE2a173976CA11";

export interface ContractRow {
  name: string;
  address: Address;
  /** What the app does with it, in plain words. */
  role: string;
}

export interface ChainContracts {
  chainId: number;
  chain: string;
  explorer: string;
  rows: ContractRow[];
}

export const CONTRACT_REGISTRY: readonly ChainContracts[] = [
  {
    chainId: ARBITRUM_CHAIN_ID,
    chain: "Arbitrum One",
    explorer: ARBISCAN,
    rows: [
      { name: "USDC (native, Circle)", address: ARBITRUM.usdc, role: "The stablecoin you deposit; earned yield is paid out in it." },
      { name: "Aave v3 Pool", address: ARBITRUM.aavePool, role: "Your Safe supplies USDC here and withdraws yield or principal." },
      { name: "Aave aUSDC (aArbUSDCn)", address: ARBITRUM.aUsdc, role: "Receipt token held by your Safe; its balance grows as yield accrues. Read only." },
      { name: "Safe v1.4.1 proxy factory", address: ARBITRUM.safeProxyFactory, role: "Creates your Safe on your first deposit." },
      { name: "Safe v1.4.1 L2 singleton", address: ARBITRUM.safeL2Singleton, role: "The Safe code your account runs." },
      { name: "Safe fallback handler", address: ARBITRUM.safeFallbackHandler, role: "Standard Safe handler set when your Safe is created." },
      { name: "Safe MultiSendCallOnly", address: ARBITRUM.safeMultiSendCallOnly, role: "Bundles steps (e.g. approve + supply) into one Safe transaction." },
      { name: "Multicall3", address: MULTICALL3, role: "Batches reads into one request. Never used to move funds." },
    ],
  },
  {
    chainId: ROBINHOOD_CHAIN_ID,
    chain: "Robinhood Chain",
    explorer: ROBINHOOD_EXPLORER,
    rows: [
      { name: "USDG (Paxos)", address: ROBINHOOD.usdg, role: "The stablecoin you deposit; earned yield is paid out in it." },
      { name: "Steakhouse USDG vault (Morpho)", address: ROBINHOOD.steakhouseUsdgVault, role: "The only vault the app allows. Your Safe deposits and withdraws here." },
      { name: "Morpho Blue", address: ROBINHOOD.morphoBlue, role: "The lending core under the vault. Reference only; the app never calls it." },
      { name: "Safe v1.4.1 proxy factory", address: ROBINHOOD.safeProxyFactory, role: "Creates your Safe on your first deposit (same address as on Arbitrum)." },
      { name: "Safe v1.4.1 L2 singleton", address: ROBINHOOD.safeL2Singleton, role: "The Safe code your account runs." },
      { name: "Safe fallback handler", address: ROBINHOOD.safeFallbackHandler, role: "Standard Safe handler set when your Safe is created." },
      { name: "Safe MultiSendCallOnly", address: ROBINHOOD.safeMultiSendCallOnly, role: "Bundles steps into one Safe transaction." },
      { name: "Multicall3", address: MULTICALL3, role: "Batches reads into one request. Never used to move funds." },
    ],
  },
];

const EXPLORERS: Record<number, { chain: string; url: string }> = {
  1: { chain: "Ethereum", url: "https://etherscan.io" },
  8453: { chain: "Base", url: "https://basescan.org" },
  10: { chain: "Optimism", url: "https://optimistic.etherscan.io" },
  137: { chain: "Polygon", url: "https://polygonscan.com" },
  [ARBITRUM_CHAIN_ID]: { chain: "Arbitrum One", url: ARBISCAN },
};

/** Tokens "Bridge & Deposit" may spend from, straight from the widget's allowlist (native ETH has no contract, so it is left out). */
export const BRIDGE_SOURCES: readonly { chain: string; explorer: string; symbol: string; address: Address }[] = SOURCE_TOKENS.filter(
  (t) => !/^0x0{40}$/i.test(t.address),
).map((t) => ({ chain: EXPLORERS[t.chainId]!.chain, explorer: EXPLORERS[t.chainId]!.url, symbol: t.symbol, address: t.address }));

export const addressUrl = (explorer: string, address: string): string => `${explorer}/address/${address}`;
