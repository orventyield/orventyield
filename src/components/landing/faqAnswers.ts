/** FAQ answers shared by the landing page and /faq, so the two can never say different things. */
export const FAQ_ANSWERS = {
  spendNow: {
    q: "Can I spend my yield now?",
    a: "Yes. Top up any crypto card you already have (RedotPay, SolCard, Avici and others) straight from your yield. Our own OrventYield Card is coming soon.",
  },
  custodial: {
    q: "Is OrventYield custodial?",
    a: "No. Your assets live in your own Safe smart account and you sign every transaction from your own wallet. We hold no keys and no funds.",
  },
  principal: {
    q: "Is my principal locked?",
    a: "No, and we don't claim it is. Your principal stays in Aave (or the Morpho vault on Robinhood Chain), and you can withdraw it to your own wallet at any time. What the app enforces is that only the yield is spendable: card top-ups, vouchers and cashout are capped at earned yield, and principal can never be sent to a card or a spending provider.",
  },
  chains: {
    q: "Which chains and assets?",
    a: "Two. USDC on Arbitrum One, supplied to Aave v3. And USDG on Robinhood Chain, deposited into the Steakhouse USDG vault on Morpho. You switch between them in the app.",
  },
  affiliated: {
    q: "Is this affiliated with Safe, Aave, Morpho or the card providers?",
    a: "No. OrventYield is independent. It uses the audited Safe smart account, Aave v3 and the Steakhouse USDG vault on Morpho as they are, and deploys no contracts of its own. It is not affiliated with RedotPay, Avici, SolCard or any other card provider, and none of them has endorsed it. Each provider's own KYC, fees and country limits apply.",
  },
  kyc: {
    q: "Do I need KYC?",
    a: "Not with OrventYield: depositing, earning and withdrawing need only your wallet, and we never see ID documents. Your card provider runs its own identity check for its card, and voucher or cashout providers can have their own requirements.",
  },
  risks: {
    q: "What are the risks?",
    a: "Yield is variable and not guaranteed. A bug or exploit in Safe, Aave, Morpho or the vault, or a problem with the USDC or USDG stablecoins, could cause loss of funds. Sending to a card on the wrong network can lose that money, which is why the app only allows supported networks and asks for a $1.00 test first. Nothing here is financial advice.",
  },
  when: {
    q: "When can I use it?",
    a: "Now. Open the dashboard and connect a wallet to deposit on Arbitrum One or Robinhood Chain, then spend your yield with a crypto card you already have. The Playground is a separate, simulated demo if you just want to look around.",
  },
} as const;
