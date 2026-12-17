/**
 * Live activity on the Steakhouse USDG vault (Morpho VaultV2) on Robinhood Chain, read from the chain on every load.
 *
 *  - Network activity: every ERC-4626 `Deposit` / `Withdraw` on the vault in the last 24 hours, from anyone.
 *  - OrventYield activity: only transactions sent through the app, proven by their ERC-8021 attribution (see attribution.ts).
 *    Found without an indexer: attributed Safe creations on the canonical Safe factory give the app's Safes; the vault's
 *    events for those Safes are then kept only if their own transaction is attributed too.
 *
 * Money is bigint (USDG, 6 decimals). Times are block times in milliseconds. This module holds the types and pure helpers;
 * the chain readers live in vaultActivityReader.ts, loaded only when the section mounts.
 */
import type { Address, Hex } from "viem";
import { fmtUsdc } from "./aave/format";
import { ROBINHOOD, ROBINHOOD_EXPLORER } from "./contracts/robinhood";

export const VAULT: Address = ROBINHOOD.steakhouseUsdgVault;
export const EXPLORER = ROBINHOOD_EXPLORER;
export const WINDOW_SECONDS = 86_400;
export const FEED_SIZE = 8;
/**
 * No OrventYield-attributed transaction can exist before this Robinhood Chain block (2026-12-17, before attribution shipped),
 * so the platform scan starts here instead of at genesis.
 */
export const PLATFORM_FROM_BLOCK = 139_990_000n;

export type FlowKind = "deposit" | "withdraw";

export interface VaultFlow {
  kind: FlowKind;
  txHash: Hex;
  block: bigint;
  logIndex: number;
  /** USDG base units, from the event's `assets`. */
  assets: bigint;
  /** The vault share owner (the depositor's account, or the Safe for OrventYield). */
  owner: Address;
  /** Block time in ms, when read. */
  time?: number;
}

export interface FlowTotals {
  count: number;
  volume: bigint;
}

export interface NetworkActivity {
  fromBlock: bigint;
  toBlock: bigint;
  /** Head block time (ms). */
  asOf: number;
  deposits: FlowTotals;
  withdrawals: FlowTotals;
  /** The newest FEED_SIZE deposits and FEED_SIZE withdrawals, newest first, with block times. */
  recent: VaultFlow[];
}

export interface PlatformActivity {
  fromBlock: bigint;
  toBlock: bigint;
  /** Safes created through OrventYield. */
  safes: number;
  deposits: FlowTotals;
  withdrawals: FlowTotals;
  /** Every attributed vault transaction, newest first; the newest FEED_SIZE carry block times. */
  events: VaultFlow[];
}

// ---------- pure helpers ----------

export function totals(flows: readonly VaultFlow[], kind: FlowKind): FlowTotals {
  let count = 0;
  let volume = 0n;
  for (const f of flows) {
    if (f.kind !== kind) continue;
    count++;
    volume += f.assets;
  }
  return { count, volume };
}

export const newestFirst = (flows: readonly VaultFlow[]): VaultFlow[] =>
  [...flows].sort((a, b) => (a.block === b.block ? b.logIndex - a.logIndex : a.block > b.block ? -1 : 1));

/**
 * The block about `seconds` before `head`, from the average block time between a sample block and the head.
 * Never below 0; a degenerate sample (same block or same second) falls back to the sample itself.
 */
export function windowStart(head: bigint, headTime: number, sample: bigint, sampleTime: number, seconds: number): bigint {
  const blocks = head - sample;
  const span = headTime - sampleTime;
  if (blocks <= 0n || span <= 0) return sample < 0n ? 0n : sample;
  const back = (BigInt(Math.ceil(seconds)) * blocks + BigInt(span) - 1n) / BigInt(span);
  return head > back ? head - back : 0n;
}

const TX = /^0x[0-9a-fA-F]{64}$/;
const ADDR = /^0x[0-9a-fA-F]{40}$/;
export const txUrl = (hash: string | null | undefined): string | null => (hash && TX.test(hash) ? `${EXPLORER}/tx/${hash}` : null);
export const addrUrl = (a: string | null | undefined): string | null => (a && ADDR.test(a) ? `${EXPLORER}/address/${a}` : null);
export const shortAddr = (a: string): string => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

/** USDG with a K / M / B suffix for metric cards, computed in bigint. */
export function fmtCompact(v: bigint, decimals = 6): string {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const scale = 10n ** BigInt(decimals);
  for (const [unit, s] of [
    [1_000_000_000n, "B"],
    [1_000_000n, "M"],
    [1_000n, "K"],
  ] as const) {
    const u = unit * scale;
    if (a >= u) {
      const h = (a * 100n) / u;
      return `${neg ? "-" : ""}${h / 100n}.${(h % 100n).toString().padStart(2, "0")}${s}`;
    }
  }
  return decimals === 6 ? fmtUsdc(v) : `${neg ? "-" : ""}${a / scale}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 1765938940000 -> "17 Dec 2026, 02:35:40 UTC". */
export function fmtUtc(ms: number): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => n.toString().padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`;
}

/** "12s ago", "4m ago", "3h ago", "2d ago". */
export function fmtAgo(ms: number, now: number): string {
  const s = Math.max(0, Math.floor((now - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86_400)}d ago`;
}

