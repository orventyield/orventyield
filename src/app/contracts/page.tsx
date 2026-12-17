import type { Metadata } from "next";
import Link from "next/link";
import { ContractTables } from "@/components/pages/ContractTables";
import { Block, Notice, PageShell } from "@/components/pages/PageShell";
import { BRIDGE_SOURCES, addressUrl } from "@/lib/contracts/registry";
import { MainnetActivity } from "@/components/pages/MainnetActivity";

export const metadata: Metadata = {
  title: "Contracts · OrventYield",
  description: "Every contract address OrventYield uses on Arbitrum One and Robinhood Chain, with explorer links, and live mainnet activity on the Steakhouse USDG vault, including transactions made through OrventYield.",
};

export default function ContractsPage() {
  return (
    <PageShell
      eyebrow="Contracts"
      title="Every contract we use."
      intro="OrventYield deploys no contracts of its own. These are the existing, public contracts the app talks to, read from the same code the app runs. Check any of them on the block explorer."
      next={{ href: "/docs", label: "Docs" }}
    >
      <Block title="Mainnet Activity" lead="Live deposits and withdrawals on the Steakhouse USDG vault (Morpho) on Robinhood Chain, the vault OrventYield deposits into.">
        <MainnetActivity />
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
