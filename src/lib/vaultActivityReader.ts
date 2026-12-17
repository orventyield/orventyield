/** Chain readers for the Mainnet Activity section (see vaultActivity.ts for the model). */
import type { Address, Hex, PublicClient } from "viem";
import { chunked, freshHead } from "./aave/account";
import { isOrventYieldInput } from "./attribution";
import { morphoVaultV2Abi } from "./contracts/abis/MorphoVaultV2";
import { ROBINHOOD } from "./contracts/robinhood";
import { safeFactoryAbi } from "./safe/safe";
import { FEED_SIZE, PLATFORM_FROM_BLOCK, VAULT, WINDOW_SECONDS, newestFirst, totals, windowStart, type NetworkActivity, type PlatformActivity, type VaultFlow } from "./vaultActivity";

export type ActivityClient = Pick<PublicClient, "getLogs" | "getBlockNumber" | "getBlock" | "getTransaction">;

/** Indexed-address filters are sent in groups this size, to stay within RPC topic limits. */
const OWNER_GROUP = 100;

// Same indices morpho/account.ts reads; pinned by tests/unit/vault-activity.test.ts.
export const DEPOSIT = morphoVaultV2Abi[11];
export const WITHDRAW = morphoVaultV2Abi[12];
export const PROXY_CREATION = safeFactoryAbi[2];

async function readFlows(client: ActivityClient, from: bigint, to: bigint, owners?: readonly Address[]): Promise<VaultFlow[]> {
  const groups: (readonly Address[] | undefined)[] = owners ? Array.from({ length: Math.ceil(owners.length / OWNER_GROUP) }, (_, i) => owners.slice(i * OWNER_GROUP, (i + 1) * OWNER_GROUP)) : [undefined];
  const per = await Promise.all(
    groups.map(async (g) => {
      const owner = g ? [...g] : undefined;
      const [d, w] = await Promise.all([
        chunked(from, to, (a, b) => client.getLogs({ address: VAULT, event: DEPOSIT, args: owner ? { owner } : undefined, fromBlock: a, toBlock: b })),
        chunked(from, to, (a, b) => client.getLogs({ address: VAULT, event: WITHDRAW, args: owner ? { owner } : undefined, fromBlock: a, toBlock: b })),
      ]);
      return [
        ...d.map((l) => ({ kind: "deposit" as const, txHash: l.transactionHash, block: l.blockNumber, logIndex: l.logIndex, assets: l.args.assets!, owner: l.args.owner! })),
        ...w.map((l) => ({ kind: "withdraw" as const, txHash: l.transactionHash, block: l.blockNumber, logIndex: l.logIndex, assets: l.args.assets!, owner: l.args.owner! })),
      ];
    }),
  );
  return per.flat();
}

/** Block times (ms) for the given flows; a block that cannot be read is left without a time. */
async function withTimes(client: ActivityClient, flows: VaultFlow[]): Promise<VaultFlow[]> {
  const times = new Map<bigint, number>();
  await Promise.all(
    [...new Set(flows.map((f) => f.block))].map(async (b) => {
      try {
        times.set(b, Number((await client.getBlock({ blockNumber: b })).timestamp) * 1000);
      } catch {
        /* time unknown */
      }
    }),
  );
  return flows.map((f) => ({ ...f, time: times.get(f.block) }));
}

/** Unique tx hashes whose input carries the OrventYield attribution. */
async function attributed(client: ActivityClient, hashes: readonly Hex[]): Promise<Set<string>> {
  const out = new Set<string>();
  await Promise.all(
    [...new Set(hashes.map((h) => h.toLowerCase() as Hex))].map(async (hash) => {
      const tx = await client.getTransaction({ hash });
      if (isOrventYieldInput(tx.input)) out.add(hash);
    }),
  );
  return out;
}

/** Every deposit and withdrawal on the vault in the last `seconds`, from anyone. */
export async function readNetworkActivity(client: ActivityClient, { seconds = WINDOW_SECONDS, feed = FEED_SIZE } = {}): Promise<NetworkActivity> {
  const head = await freshHead(client);
  const headBlock = await client.getBlock({ blockNumber: head });
  const headTime = Number(headBlock.timestamp);
  const probe = head > 100_000n ? head - 100_000n : 0n;
  const probeTime = Number((await client.getBlock({ blockNumber: probe })).timestamp);
  const guess = windowStart(head, headTime, probe, probeTime, seconds);
  // One refinement over the whole window, so "24 hours" is measured, not assumed.
  const guessTime = Number((await client.getBlock({ blockNumber: guess })).timestamp);
  const from = windowStart(head, headTime, guess, guessTime, seconds);

  const flows = await readFlows(client, from, head);
  // The newest `feed` of each kind, so withdrawals are never crowded out of the feed by busier deposits.
  const sorted = newestFirst(flows);
  const recent = await withTimes(client, newestFirst([...sorted.filter((f) => f.kind === "deposit").slice(0, feed), ...sorted.filter((f) => f.kind === "withdraw").slice(0, feed)]));
  return { fromBlock: from, toBlock: head, asOf: headTime * 1000, deposits: totals(flows, "deposit"), withdrawals: totals(flows, "withdraw"), recent };
}

/** Vault transactions sent through OrventYield since PLATFORM_FROM_BLOCK, each verified by its own attribution. */
export async function readPlatformActivity(client: ActivityClient, { from = PLATFORM_FROM_BLOCK, feed = FEED_SIZE } = {}): Promise<PlatformActivity> {
  const head = await freshHead(client);
  const empty: PlatformActivity = { fromBlock: from, toBlock: head, safes: 0, deposits: { count: 0, volume: 0n }, withdrawals: { count: 0, volume: 0n }, events: [] };
  if (from > head) return empty;

  const creations = await chunked(from, head, (a, b) => client.getLogs({ address: ROBINHOOD.safeProxyFactory, event: PROXY_CREATION, fromBlock: a, toBlock: b }));
  const ours = await attributed(client, creations.map((l) => l.transactionHash));
  const safes = [...new Set(creations.filter((l) => ours.has(l.transactionHash.toLowerCase())).map((l) => l.args.proxy!))];
  if (!safes.length) return empty;

  const candidates = await readFlows(client, from, head, safes);
  const verified = await attributed(client, candidates.map((f) => f.txHash));
  const flows = newestFirst(candidates.filter((f) => verified.has(f.txHash.toLowerCase())));
  const timed = await withTimes(client, flows.slice(0, feed));
  return {
    ...empty,
    safes: safes.length,
    deposits: totals(flows, "deposit"),
    withdrawals: totals(flows, "withdraw"),
    events: [...timed, ...flows.slice(feed)],
  };
}
