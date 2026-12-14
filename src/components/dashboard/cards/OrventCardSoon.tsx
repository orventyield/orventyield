"use client";

import { VirtualCard } from "@/components/landing/VirtualCard";
import { XIcon } from "@/components/ui/Icons";
import { X_PROFILE_URL } from "@/lib/site";

/** Our own card, not issued yet. Shown next to the live "Top up your card" flow so nobody thinks spending waits on it. */
export function OrventCardSoon() {
  return (
    <section data-testid="orvent-card-soon" aria-label="OrventYield Card, coming soon" className="h-full space-y-4 rounded-2xl glass-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-fg">OrventYield Card</h2>
        <span className="rounded-full border border-cyan/30 bg-cyan/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan">Coming soon</span>
      </div>
      <VirtualCard interactive={false} label="Coming soon" className="mx-auto w-full max-w-[340px]" />
      <p className="text-xs text-muted">
        Our own card, spending straight from your yield. Until it launches, top up the crypto card you already have from your yield: that works today.
      </p>
      <a
        href={X_PROFILE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-semibold text-fg transition-colors hover:border-cyan/40 hover:text-cyan"
      >
        <XIcon className="h-4 w-4" />
        Follow @orventyield for launch
      </a>
    </section>
  );
}
