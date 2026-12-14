import { ButtonLink } from "../ui/Button";
import { Check, XIcon } from "../ui/Icons";
import { Reveal } from "../ui/motion";
import { CARD_PROVIDERS, RAILS, SHARED_CAUTION } from "@/lib/linkedCards/cards";
import { X_PROFILE_URL } from "@/lib/site";
import { VirtualCard } from "./VirtualCard";

const HOW = [
  "Pick your card: RedotPay, Avici, SolCard or any other card with a supported deposit address.",
  "Paste the card's deposit address and confirm the network and token.",
  "Send a $1.00 test, see it arrive, then top up from your earned yield.",
];

/**
 * The card story, told honestly: spending with a card works TODAY through cards people already have (live), and our own card
 * is a separate, later thing (coming soon). Rendered on the server so the text is in the HTML for readers, bots and previews.
 */
export function CardSplitBody() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Reveal className="h-full">
        <div data-testid="card-live" className="glass flex h-full flex-col rounded-3xl border-emerald/30 p-6 sm:p-8">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald/40 bg-emerald/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald" aria-hidden="true" />
            Live now
          </span>
          <h3 className="mt-4 text-2xl font-bold tracking-tight">Top up any crypto card with your yield</h3>
          <p className="mt-2 text-muted">Already have a crypto card? Send your earned yield straight to it. Spending works today.</p>

          <ul className="mt-5 space-y-2" aria-label="Supported cards and networks">
            {CARD_PROVIDERS.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-black/20 px-4 py-3">
                <span className="font-semibold">{p.name}</span>
                <span className="flex flex-wrap gap-1.5">
                  {p.networks.map((n) => (
                    <span key={n} className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-muted">
                      {RAILS[n].token} · {RAILS[n].chainName}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>

          <ol className="mt-5 space-y-2.5">
            {HOW.map((h, i) => (
              <li key={h} className="flex items-start gap-3 text-sm text-fg/90">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald/15 font-mono text-[11px] text-emerald">{i + 1}</span>
                {h}
              </li>
            ))}
          </ol>

          <p className="mt-5 flex items-start gap-2 text-xs text-muted">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
            Only USDC on Arbitrum One and USDG on Robinhood Chain are accepted, because a wrong network can lose funds. Only earned yield can go to a card, never principal.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted/80">{SHARED_CAUTION}</p>

          <div className="mt-auto pt-6">
            <ButtonLink href="/dashboard" arrow className="w-full sm:w-auto">
              Top up your card
            </ButtonLink>
          </div>
        </div>
      </Reveal>

      <Reveal delay={0.1} className="h-full">
        <div data-testid="card-soon" className="glass flex h-full flex-col rounded-3xl border-cyan/30 p-6 sm:p-8">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan">
            Coming soon
          </span>
          <h3 className="mt-4 text-2xl font-bold tracking-tight">OrventYield Card</h3>
          <p className="mt-2 text-muted">Our own card, spending straight from your yield. You don&rsquo;t need to wait for it: the card you already have works today.</p>
          <div className="my-8 flex flex-1 items-center">
            <VirtualCard label="Coming soon" className="mx-auto w-full max-w-[380px]" />
          </div>
          <a
            href={X_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-white/15 px-6 text-sm font-semibold transition-colors hover:border-cyan/50 hover:text-cyan sm:w-auto"
          >
            <XIcon className="h-4 w-4" />
            Follow @orventyield for launch
          </a>
        </div>
      </Reveal>
    </div>
  );
}

export function CardSplit() {
  return (
    <section id="card" className="relative px-5 py-24 sm:px-6 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <p className="text-center font-mono text-xs uppercase tracking-[0.3em] text-cyan">Card</p>
        <h2 className="mx-auto mt-5 max-w-3xl text-center text-[clamp(2rem,6vw,3.6rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-gradient">
          Spend today with your card, or ours when it launches.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-center text-muted">Spending your yield with a card works today. It never waits on our own card.</p>
        <div className="mt-14">
          <CardSplitBody />
        </div>
      </div>
    </section>
  );
}
