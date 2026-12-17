import { createPublicClient, type PublicClient } from "viem";
import { ROBINHOOD_RPC } from "./contracts/robinhood";
import { resilientTransport, rpcUrlList } from "./rpc";

let client: PublicClient | null = null;

/**
 * A read-only Robinhood Chain client for public pages that run without the wallet providers (e.g. /contracts).
 * Same endpoints and retry/fallback policy as the app's wagmi transport.
 */
export function robinhoodPublicClient(): PublicClient {
  client ??= createPublicClient({
    transport: resilientTransport(rpcUrlList(process.env.NEXT_PUBLIC_RPC_ROBINHOOD, process.env.NEXT_PUBLIC_RPC_ROBINHOOD_2, ROBINHOOD_RPC)),
  }) as PublicClient;
  return client;
}
