import type { Metadata } from "next";
import Link from "next/link";
import { ContractTables } from "@/components/pages/ContractTables";
import { Block, Notice, PageShell } from "@/components/pages/PageShell";
import { BRIDGE_SOURCES, addressUrl } from "@/lib/contracts/registry";
import { fmtUsdc } from "@/lib/aave/format";
import { proofTxUrl } from "@/lib/proofRun";
import { VAULT_ACTIVITY, fmtUtc } from "@/lib/vaultActivity";

export const metadata: Metadata = {
  title: "Contracts · OrventYield",
  description: "Every contract address OrventYield uses on Arbitrum One and Robinhood Chain, with explorer links, and live mainnet activity on the Steakhouse USDG vault.",
};

export default function ContractsPage() {
  return (
    <PageShell
      eyebrow="Contracts"
      title="Every contract we use."
      intro="OrventYield deploys no contracts of its own. These are the existing, public contracts the app talks to, read from the same code the app runs. Check any of them on the block explorer."
      next={{ href: "/docs", label: "Docs" }}
    >
      <Block
        title="Mainnet proof"
        lead="Real deposits and withdrawals on Robinhood Chain mainnet, on the Steakhouse USDG vault (Morpho) that the app deposits into. Every one is checkable on Blockscout."
      >
        <div className="space-y-4">
          <p data-testid="vault-activity-label" className="text-sm text-muted">
            These are other users&rsquo; transactions on the same vault, not made through OrventYield. They show the vault the app uses is
            live and in use.
          </p>
          <div data-testid="vault-activity" className="space-y-4">
            <p data-testid="vault-activity-stats" className="text-sm text-muted">
              <span className="font-semibold text-fg">{VAULT_ACTIVITY.window.deposits.toLocaleString("en-US")} deposits</span> and{" "}
              <span className="font-semibold text-fg">{VAULT_ACTIVITY.window.withdrawals.toLocaleString("en-US")} withdrawals</span> in the{" "}
              {VAULT_ACTIVITY.window.blocks.toLocaleString("en-US")} blocks (about {VAULT_ACTIVITY.window.hours} hours) before block{" "}
              {VAULT_ACTIVITY.asOfBlock.toLocaleString("en-US")}, read from Robinhood Chain on {fmtUtc(VAULT_ACTIVITY.asOf)}. A few of them:
            </p>
            <ul className="overflow-hidden rounded-3xl border border-line">
              {VAULT_ACTIVITY.events.map((e, i) => {
                const url = proofTxUrl(VAULT_ACTIVITY.explorer, e.txHash);
                return (
                  <li key={e.txHash} data-testid={`vault-event-${e.kind}`} className={`flex flex-wrap items-center justify-between gap-3 bg-surface p-4 ${i ? "border-t border-line" : ""}`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider ${e.kind === "deposit" ? "bg-emerald/10 text-emerald" : "bg-cyan/10 text-cyan"}`}>
                        {e.kind === "deposit" ? "Deposit" : "Withdrawal"}
                      </span>
                      <span className="whitespace-nowrap font-mono text-sm text-fg">{fmtUsdc(e.assets)} USDG</span>
                      <span className="whitespace-nowrap text-xs text-muted">{fmtUtc(e.time)}</span>
                    </div>
                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-white/10 px-4 text-sm font-semibold text-fg/80 hover:border-cyan/40 hover:text-cyan">
                        View on Blockscout ↗
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            <a
              href={addressUrl(VAULT_ACTIVITY.explorer, VAULT_ACTIVITY.vault)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-cyan hover:underline"
            >
              See every transaction on the vault on Blockscout ↗
            </a>
          </div>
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
