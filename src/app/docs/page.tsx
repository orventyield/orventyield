import type { Metadata } from "next";
import Link from "next/link";
import { Block, Notice, PageShell } from "@/components/pages/PageShell";
import { ContractTables } from "@/components/pages/ContractTables";
import { CARD_PROVIDERS, RAILS } from "@/lib/linkedCards/cards";

export const metadata: Metadata = {
  title: "Docs · OrventYield",
  description: "Supported networks, the contracts OrventYield talks to, and how card top-ups from yield work.",
};

const RULES = [
  "Only earned yield can be spent: card top-ups, vouchers and cashout are capped at it, on-chain amounts in exact base units.",
  "Principal can only leave through Withdraw principal, which pays your own connected wallet. It never goes to a card or a spending provider.",
  "Every transaction is shown before you sign: the contract, the amount and the chain. Approvals are for the exact amount, never unlimited.",
  "The app only calls the contracts listed below. Anything else is refused in code before your wallet is asked to sign.",
];

const GUIDE = [
  ["Pick a network", "Arbitrum One (USDC on Aave) or Robinhood Chain (USDG on Morpho). Switch at the top of the dashboard."],
  ["Connect and deposit", "Your Safe is created on your first deposit. You are its only owner."],
  ["Link a card", "Choose RedotPay, Avici, SolCard or Other card, paste the card's deposit address and confirm the network and token."],
  ["Send a $1.00 test", "Check it arrived in your card app, then confirm. Only then can you top up more."],
  ["Top up from yield", "Send any amount up to your earned yield. Keep your first top-up small."],
];

export default function DocsPage() {
  return (
    <PageShell
      eyebrow="Docs"
      title="How it fits together."
      intro="Supported networks, the exact contracts the app talks to, and the rules it enforces. Everything here is read from the same code the app runs."
      next={{ href: "/contracts", label: "Contracts" }}
    >
      <Block title="Supported networks">
        <div className="overflow-hidden rounded-3xl border border-line">
          {(Object.values(RAILS)).map((r, i) => (
            <div key={r.network} className={`grid gap-1 bg-surface p-5 sm:grid-cols-[220px_1fr] sm:gap-6 ${i ? "border-t border-line" : ""}`}>
              <p className="font-bold">{r.chainName}</p>
              <p className="text-sm text-muted sm:text-base">
                {r.token} · {r.network === "arbitrum" ? "earns yield on Aave v3" : "earns yield in the Steakhouse USDG vault on Morpho"} · gas is paid in ETH
              </p>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Getting started">
        <ol className="space-y-3">
          {GUIDE.map(([t, d], i) => (
            <li key={t} className="glass flex items-start gap-4 rounded-2xl p-4">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-cyan/50 font-mono text-sm font-bold text-cyan">{i + 1}</span>
              <div>
                <p className="font-bold">{t}</p>
                <p className="text-sm text-muted sm:text-base">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </Block>

      <Block title="Card top-ups" lead="Spend today with the crypto card you already have. Our own OrventYield Card is coming soon.">
        <div className="overflow-hidden rounded-3xl border border-line">
          {CARD_PROVIDERS.map((p, i) => (
            <div key={p.id} className={`grid gap-1 bg-surface p-5 sm:grid-cols-[220px_1fr] sm:gap-6 ${i ? "border-t border-line" : ""}`}>
              <p className="font-bold">{p.name}</p>
              <p className="text-sm text-muted sm:text-base">{p.networks.map((n) => `${RAILS[n].token} on ${RAILS[n].chainName}`).join(" · ")}</p>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <Notice tone="warn">
            Only these two network and token pairs are accepted: sending on a wrong network can lose funds. OrventYield is not affiliated with any card
            provider; their KYC, fees and country limits apply.
          </Notice>
        </div>
      </Block>

      <Block title="Rules the app enforces">
        <ul className="space-y-3">
          {RULES.map((r) => (
            <li key={r} className="glass rounded-2xl p-4 text-fg/90">{r}</li>
          ))}
        </ul>
      </Block>

      <Block title="Contracts" lead="We deploy no contracts of our own. These are the existing contracts the app calls. The Contracts page also has the bridge tokens and live mainnet activity on the vault.">
        <div id="contracts">
          <ContractTables />
        </div>
        <p className="mt-6">
          <Link href="/contracts" className="text-sm font-semibold text-cyan hover:underline">
            Contracts and mainnet proof →
          </Link>
        </p>
      </Block>

      <Block>
        <p className="text-sm text-muted">
          More: <Link href="/contracts" className="text-cyan hover:underline">Contracts</Link> · <Link href="/security" className="text-cyan hover:underline">Security</Link> · <Link href="/faq" className="text-cyan hover:underline">FAQ</Link>
        </p>
      </Block>
    </PageShell>
  );
}
