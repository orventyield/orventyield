"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { Plus } from "../ui/Icons";
import { Reveal, SplitWords } from "../ui/motion";

import { FAQ_ANSWERS as A } from "./faqAnswers";

const FAQ = [A.spendNow, A.custodial, A.principal, A.chains, A.affiliated, A.kyc, A.risks, A.when];

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const uid = useId();
  return (
        <Reveal className="mt-12">
          <div className="space-y-3">
            {items.map((f, i) => {
              const isOpen = open === i;
              return (
                <div key={f.q} className={`glass overflow-hidden rounded-2xl transition-colors ${isOpen ? "border-cyan/30" : ""}`}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`${uid}-${i}`}
                      onClick={() => setOpen(isOpen ? null : i)}
                      className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold sm:px-6 sm:text-lg"
                    >
                      {f.q}
                      <motion.span
                        animate={{ rotate: isOpen ? 135 : 0 }}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-cyan"
                      >
                        <Plus />
                      </motion.span>
                    </button>
                  </h3>
                  {/* Closed answers stay in the HTML (hidden), so readers, crawlers and link previews always get the full text. */}
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="open"
                        id={`${uid}-${i}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <p className="px-5 pb-5 text-muted sm:px-6">{f.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {!isOpen && (
                    <div id={`${uid}-${i}`} hidden>
                      <p className="px-5 pb-5 text-muted sm:px-6">{f.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Reveal>
  );
}

export function Faq() {
  return (
    <section id="faq" className="relative px-5 py-24 sm:px-6 sm:py-32">
      <div className="mx-auto max-w-3xl">
        <p className="text-center font-mono text-xs uppercase tracking-[0.3em] text-cyan">FAQ</p>
        <h2 className="mt-5 text-center text-[clamp(2rem,6vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.035em]">
          <SplitWords text="Straight answers." wordClassName="text-gradient" />
        </h2>

        <FaqList items={FAQ} />
      </div>
    </section>
  );
}
