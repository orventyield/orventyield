import type { Metadata } from "next";
import { FaqList } from "@/components/landing/Faq";
import { FAQ_ANSWERS as A } from "@/components/landing/faqAnswers";
import { Block, PageShell } from "@/components/pages/PageShell";

export const metadata: Metadata = {
  title: "FAQ · OrventYield",
  description: "Straight answers about custody, risk, cost, chains and status.",
};

const GROUPS: { title: string; items: { q: string; a: string }[] }[] = [
  {
    title: "The basics",
    items: [
      { q: "What is OrventYield?", a: "A non-custodial yield neobank. You deposit into your own Safe: USDC earns yield on Aave v3 (Arbitrum One), or USDG earns yield in the Steakhouse USDG vault on Morpho (Robinhood Chain). You spend only that yield: top up a crypto card you already have, buy vouchers or cash out. Your principal stays in the vault, and only the yield is spendable." },
      A.spendNow,
      A.when,
      A.affiliated,
    ],
  },
  {
    title: "Safety & custody",
    items: [
      { q: "Is OrventYield custodial?", a: "No. Your assets live in your own Safe smart account and you sign every transaction from your own wallet. We hold no keys and no funds." },
      { q: "What if the site goes down?", a: "Your funds are in your Safe on-chain, not on our servers. You can still interact with the contracts through other interfaces." },
      { q: "Do you ever ask for my seed phrase?", a: "Never. If anything asks for it, it is not us." },
      A.principal,
      A.risks,
    ],
  },
  {
    title: "Money",
    items: [
      A.kyc,
      { q: "Which cards can I top up?", a: "RedotPay and Avici (USDC on Arbitrum One), SolCard (USDG on Robinhood Chain), or any other card whose app gives you a deposit address for one of those two networks. Other networks and tokens are refused, because sending on the wrong network can lose the money. Each new card starts with a $1.00 test." },
      { q: "What does it cost?", a: "The interface is free to use. You pay network gas, and any fees charged by Aave, Morpho, your card provider or other third-party providers. Exact figures are shown before you sign." },
      { q: "Does spending touch my principal?", a: "No. Card top-ups, vouchers and cashout are capped at the yield you have earned. Principal can only leave through Withdraw principal, which pays your own wallet. Yield is variable and not guaranteed, and a bug or exploit in the underlying protocols could still cause loss of funds." },
    ],
  },
  {
    title: "Technical",
    items: [
      A.chains,
      { q: "Which wallets work?", a: "MetaMask, Rainbow, Coinbase Wallet and anything supporting WalletConnect." },
      { q: "Where do the numbers come from?", a: "Balances and yield are read live on-chain from Aave v3 or the Morpho vault and your Safe. Demos on this site use example values and are labelled as such." },
      { q: "Do you run a backend or database?", a: "Balances and positions live on-chain. The only server is a small one that brokers voucher and bank-cashout orders so provider keys stay off your browser. It holds no balances and no personal data." },
    ],
  },
];

export default function FaqPage() {
  return (
    <PageShell
      eyebrow="FAQ"
      title="Straight answers."
      intro="The questions people ask first, answered without the spin."
      next={{ href: "/how-it-works", label: "How it works" }}
    >
      {GROUPS.map((g) => (
        <Block key={g.title} width="max-w-3xl">
          <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-cyan">{g.title}</h2>
          <FaqList items={g.items} />
        </Block>
      ))}
    </PageShell>
  );
}
