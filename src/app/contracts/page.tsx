import type { Metadata } from "next";
import Link from "next/link";
import { ContractTables } from "@/components/pages/ContractTables";
import { Block, Notice, PageShell } from "@/components/pages/PageShell";
import { BRIDGE_SOURCES, addressUrl } from "@/lib/contracts/registry";
import { PROOF_RUN, proofDone, proofSafeUrl, proofTxUrl } from "@/lib/proofRun";

export const metadata: Metadata = {
  title: "Contracts · OrventYield",
  description: "Every contract address OrventYield uses on Arbitrum One and Robinhood Chain, with explorer links, and the public mainnet proof run.",
};

export default function ContractsPage() {
  const done = proofDone(PROOF_RUN);
  const total = PROOF_RUN.steps.length;
  const safeUrl = proofSafeUrl(PROOF_RUN.explorer, PROOF_RUN.safe);

  return (
    <PageShell
      eyebrow="Contracts"
      title="Every contract we use."
      intro="OrventYield deploys no contracts of its own. These are the existing, public contracts the app talks to, read from the same code the app runs. Check any of them on the block explorer."
      next={{ href: "/docs", label: "Docs" }}
    >
      <Block title="Mainnet proof run" lead="A real run on Robinhood Chain, done through the app with a normal wallet: create a Safe, deposit about $30 USDG into the Steakhouse USDG vault (Morpho), wait about a week, then withdraw only the earned yield.">
        <div data-testid="proof-run" className="space-y-4">
          <p data-testid="proof-status" className="font-mono text-xs uppercase tracking-widest text-muted">
            {done === total ? (
              <span className="text-emerald">Complete · {total} of {total} transactions on {PROOF_RUN.chain}</span>
            ) : (
              <span className="text-amber">In progress · {done} of {total} transactions published</span>
            )}
          </p>
          <ol className="overflow-hidden rounded-3xl border border-line">
            {PROOF_RUN.steps.map((s, i) => {
              const url = proofTxUrl(PROOF_RUN.explorer, s.txHash);
              return (
                <li key={s.id} data-testid={`proof-${s.id}`} className={`grid gap-3 bg-surface p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6 ${i ? "border-t border-line" : ""}`}>
                  <div className="flex items-start gap-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-cyan/50 font-mono text-sm font-bold text-cyan">{i + 1}</span>
                    <div>
                      <p className="font-bold">{s.title}</p>
                      <p className="mt-1 text-sm text-muted">{s.detail}</p>
                      {url && s.result && <p className="mt-1 text-sm text-emerald">{s.result}</p>}
                    </div>
                  </div>
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-full border border-emerald/40 bg-emerald/10 px-4 text-sm font-semibold text-emerald hover:bg-emerald/20">
                      View on Blockscout ↗
                    </a>
                  ) : (
                    <span className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/10 px-4 font-mono text-xs uppercase tracking-wider text-muted">
                      Pending
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          {safeUrl && (
            <p className="text-sm text-muted">
              The Safe used:{" "}
              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-fg/80 hover:text-cyan">
                {PROOF_RUN.safe}
              </a>
            </p>
          )}
          <p className="text-xs text-muted">Links appear here as each transaction confirms. Nothing is listed as done before it is on-chain.</p>
        </div>
      </Block>

      <Block title="Contract addresses" lead="Every address below comes from the app's own source. The app refuses to call anything outside this list before your wallet is asked to sign.">
        <div id="addresses">
          <ContractTables />
        </div>
      </Block>

      <Block title="Bridge & Deposit source tokens" lead="Optional: tokens the Bridge & Deposit widget (LI.FI) may spend from on other chains. The route and its contracts are chosen by LI.FI and shown in your wallet before you sign. Funds always arrive in your own Safe.">
        <ul className="overflow-hidden rounded-2xl border border-line">
          {BRIDGE_SOURCES.map((t, i) => (
            <li key={`${t.chain}-${t.symbol}`} className={`grid gap-1 bg-surface p-4 sm:grid-cols-[240px_1fr] sm:gap-6 ${i ? "border-t border-line" : ""}`}>
              <span className="text-sm font-semibold">
                {t.symbol} · {t.chain}
              </span>
              <a href={addressUrl(t.explorer, t.address)} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-xs text-fg/80 hover:text-cyan sm:text-sm">
                {t.address}
              </a>
            </li>
          ))}
        </ul>
      </Block>

      <Block>
        <Notice>
          Your own Safe is not listed because it is yours: its address is shown in the app after you connect. Card providers&rsquo; deposit
          addresses are also yours to paste and are never stored on a server. See the <Link href="/docs" className="text-cyan hover:underline">Docs</Link> for how
          it all fits together.
        </Notice>
      </Block>
    </PageShell>
  );
}
