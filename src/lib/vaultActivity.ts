/**
 * A dated snapshot of REAL activity on the Steakhouse USDG vault (Morpho) on Robinhood Chain: the same vault the app deposits into.
 *
 * These are OTHER people's transactions. They were not made through OrventYield and are NOT part of our proof run (see proofRun.ts);
 * the page must always say so. They show that the vault the app uses is live, liquid and in use: people deposit and withdraw every
 * few seconds.
 *
 * How it was read (2026-12-17): ERC-4626 `Deposit` / `Withdraw` logs of the vault from the public Robinhood Chain RPC
 * (eth_getLogs over the last 150,000 blocks before the snapshot block), amounts from the event's `assets` field (USDG, 6 decimals),
 * every receipt checked as status 1. To refresh: re-read the logs the same way and replace this snapshot.
 */
import { ROBINHOOD, ROBINHOOD_EXPLORER } from "./contracts/robinhood";

export type VaultEventKind = "deposit" | "withdraw";

export interface VaultEvent {
  kind: VaultEventKind;
  txHash: string;
  /** USDG base units (6 decimals), from the event's `assets`. */
  assets: bigint;
  /** Block time, ISO 8601 UTC. */
  time: string;
}

export interface VaultActivity {
  vault: string;
  explorer: string;
  /** Snapshot block and its time (UTC). */
  asOfBlock: number;
  asOf: string;
  /** Counts of Deposit / Withdraw events in the window before the snapshot. */
  window: { blocks: number; hours: number; deposits: number; withdrawals: number };
  events: readonly VaultEvent[];
}

export const VAULT_ACTIVITY: VaultActivity = {
  vault: ROBINHOOD.steakhouseUsdgVault,
  explorer: ROBINHOOD_EXPLORER,
  asOfBlock: 139_983_793,
  asOf: "2026-12-17T02:36:19Z",
  window: { blocks: 150_000, hours: 4.4, deposits: 779, withdrawals: 242 },
  events: [
    { kind: "deposit", txHash: "0xa4ac25c8ffeb0a3ad7dcc92ba40b1943913f4b2bb68a30f02ba331a4fa5debf0", assets: 61_530_000n, time: "2026-12-17T02:35:40Z" },
    { kind: "deposit", txHash: "0xb3d519a09722ad0c7d1770b0fec2fdbf58172b78d6be240ae70a680a412ef6e6", assets: 35_000_000_000n, time: "2026-12-17T02:34:39Z" },
    { kind: "deposit", txHash: "0xb2323f00470a4e02335ef19bb78f6f262fa92876c89947543866daa3b1afec06", assets: 100_000_000n, time: "2026-12-17T02:33:49Z" },
    { kind: "withdraw", txHash: "0xbd2e44b05b10ad2973bd6858a92f2702ee11395df0f472d8285925d94ae76a6e", assets: 116_000_000n, time: "2026-12-17T02:34:36Z" },
    { kind: "withdraw", txHash: "0x3f9cde73eb6796e1515535dabcffeac9a7fa33915451857e61fdd1641ca157ff", assets: 10_000_000n, time: "2026-12-17T02:34:28Z" },
    { kind: "withdraw", txHash: "0x07d08ac639c9a59aea16c65bad90b7a71b703655c7a50ae18becedfd23a8df56", assets: 19_710_000n, time: "2026-12-17T02:32:34Z" },
  ],
};

/** "2026-12-17T02:35:40Z" -> "17 Dec 2026, 02:35 UTC" (fixed format, so server and client render the same text). */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtUtc(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}, ${m[4]}:${m[5]} UTC`;
}
