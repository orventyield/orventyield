/**
 * The public mainnet proof run on Robinhood Chain (chain id 4663), the main chain: a real Safe, a real ~$30 USDG deposit into the
 * Steakhouse USDG vault (Morpho), and a withdrawal of ONLY the earned yield about a week later, all done through the app with a
 * normal wallet. Links go to the Robinhood Chain Blockscout explorer.
 *
 * TO PUBLISH A STEP: paste its transaction hash into `txHash` (and the Safe address into `safe` after step 1), then rebuild.
 * Nothing is shown as done until a well-formed hash is here; a malformed value is treated as "pending", never as a link.
 */
import { ROBINHOOD_EXPLORER } from "./contracts/robinhood";

export type ProofStepId = "create-safe" | "deposit" | "withdraw-yield";

export interface ProofStep {
  id: ProofStepId;
  title: string;
  detail: string;
  /** 0x + 64 hex characters, once the transaction is confirmed on Robinhood Chain. */
  txHash: string | null;
  /** Optional one-line result, e.g. "Deposited 30.00 USDG" or "Withdrew 0.04 USDG of yield; principal 30.00 USDG unchanged". */
  result?: string;
}

export interface ProofRun {
  chain: "Robinhood Chain";
  explorer: string;
  /** The Safe created in step 1 (checksummed), once known. */
  safe: string | null;
  steps: readonly ProofStep[];
}

export const PROOF_RUN: ProofRun = {
  chain: "Robinhood Chain",
  explorer: ROBINHOOD_EXPLORER,
  safe: null,
  steps: [
    {
      id: "create-safe",
      title: "Create a Safe through the app on Robinhood Chain",
      detail: "The canonical Safe v1.4.1 factory deploys a Safe owned only by the depositor's wallet. Done as part of the first deposit.",
      txHash: null,
    },
    {
      id: "deposit",
      title: "Deposit about $30 USDG into the Steakhouse USDG vault (Morpho)",
      detail: "The Safe approves exactly the amount of USDG and deposits it into the vault. Principal starts earning.",
      txHash: null,
    },
    {
      id: "withdraw-yield",
      title: "About a week later: withdraw only the earned yield",
      detail: "The Safe withdraws just the yield (even a few cents). The ~$30 USDG principal stays in the Steakhouse USDG vault, unchanged.",
      txHash: null,
    },
  ],
};

const TX = /^0x[0-9a-fA-F]{64}$/;
const ADDR = /^0x[0-9a-fA-F]{40}$/;

/** Explorer link for a step, or null while it is pending (no hash, or a malformed one). */
export const proofTxUrl = (explorer: string, hash: string | null | undefined): string | null => (hash && TX.test(hash) ? `${explorer}/tx/${hash}` : null);
export const proofSafeUrl = (explorer: string, safe: string | null | undefined): string | null => (safe && ADDR.test(safe) ? `${explorer}/address/${safe}` : null);

/** How many steps are published, for the status line. */
export const proofDone = (run: ProofRun): number => run.steps.filter((s) => proofTxUrl(run.explorer, s.txHash)).length;
