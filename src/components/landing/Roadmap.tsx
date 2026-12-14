import { CardIcon, Check, XIcon } from "../ui/Icons";
import { Reveal } from "../ui/motion";
import { X_PROFILE_URL } from "@/lib/site";

const LIVE = [
  "Earn on Aave: USDC on Arbitrum One",
  "Earn on Morpho (Steakhouse USDG vault): USDG on Robinhood Chain",
  "Top up the crypto card you already have from your yield",
  "Gift vouchers and bank / UPI cashout from your yield",
];

/** What works today, and what is next. Only lists things that exist or are announced: no invented dates. */
export function RoadmapBody() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Reveal className="h-full">
        <div className="glass h-full rounded-3xl p-6 sm:p-8">
          <p className="font-mono text-xs uppercase tracking-widest text-emerald">Live now</p>
          <ul className="mt-5 space-y-3">
            {LIVE.map((l) => (
              <li key={l} className="flex items-start gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald/15 text-emerald">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="text-fg/90">{l}</span>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
      <Reveal delay={0.1} className="h-full">
        <div data-testid="roadmap-card" className="glass h-full rounded-3xl border-cyan/30 p-6 sm:p-8">
          <p className="font-mono text-xs uppercase tracking-widest text-cyan">Coming soon</p>
          <div className="mt-5 flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan/10 text-2xl text-cyan">
              <CardIcon />
            </span>
            <div>
              <h3 className="text-xl font-bold tracking-tight">OrventYield Card</h3>
              <p className="mt-1 text-muted">Our own card, spending straight from your yield. Until then, top up any supported crypto card from your yield.</p>
            </div>
          </div>
          <a
            href={X_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cyan hover:underline"
          >
            <XIcon className="h-4 w-4" />
            Follow @orventyield for launch
          </a>
        </div>
      </Reveal>
    </div>
  );
}

export function Roadmap() {
  return (
    <section id="roadmap" className="relative px-5 py-24 sm:px-6 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <p className="text-center font-mono text-xs uppercase tracking-[0.3em] text-cyan">Roadmap</p>
        <h2 className="mx-auto mt-5 max-w-3xl text-center text-[clamp(2rem,6vw,3.6rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-gradient">
          What works today, and what&rsquo;s next.
        </h2>
        <div className="mt-14">
          <RoadmapBody />
        </div>
      </div>
    </section>
  );
}
