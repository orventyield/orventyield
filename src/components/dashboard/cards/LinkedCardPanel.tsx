"use client";

import { useId, useMemo, useState } from "react";
import type { Address } from "viem";
import { AmountDialog } from "@/components/dashboard/mainnet/AmountDialog";
import { TxSteps } from "@/components/dashboard/mainnet/TxSteps";
import { Dialog } from "@/components/ui/Dialog";
import type { TxStep } from "@/features/account/useSafeAccount";
import { useLinkedCards } from "@/features/card/useLinkedCards";
import { fmtUsdc } from "@/lib/aave/format";
import {
  CARD_PROVIDERS,
  RAILS,
  SHARED_CAUTION,
  TEST_SEND,
  cardKey,
  checkCardSend,
  providerById,
  railLabel,
  supports,
  validateCardAddress,
  type CardKey,
  type CardNetwork,
  type CardProvider,
  type CardStatus,
  type LinkedCard,
  type ProviderId,
} from "@/lib/linkedCards/cards";

/** What the card section needs from whichever yield engine is on screen (Aave on Arbitrum One, Morpho on Robinhood Chain). */
export interface CardFunding {
  network: CardNetwork;
  owner?: Address;
  safe?: Address;
  /** Most earned yield that can leave right now (6-decimal base units). The ONLY thing a card can be paid from. */
  yieldMax: bigint;
  payFromYield: (amount: bigint, to: Address, label: string) => Promise<boolean>;
  steps: TxStep[];
  busy: boolean;
  error: string | null;
  lastDone: string | null;
  clearMessages: () => void;
  /** Upfront "no ETH for gas" message, when the wallet cannot pay for a transaction. */
  gasWarning?: string | null;
  explorer?: string;
  /** Show the other chain's dashboard (for a card that only takes the other network). */
  onSwitchNetwork?: (n: CardNetwork) => void;
}

type Dialogs = null | "link" | "test" | "add";

const STATUS: Record<CardStatus, { label: string; tone: string }> = {
  linked: { label: "Step 2 of 3 · test it", tone: "border-amber/30 bg-amber/10 text-amber" },
  "test-sent": { label: "Step 3 of 3 · confirm", tone: "border-cyan/30 bg-cyan/10 text-cyan" },
  verified: { label: "Verified", tone: "border-emerald/30 bg-emerald/10 text-emerald" },
};

const primary = "min-h-12 rounded-xl bg-cyan px-6 text-sm font-semibold text-bg shadow-[0_0_30px_rgba(0,240,255,0.25)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "min-h-12 rounded-xl border border-white/10 px-5 text-sm font-semibold text-fg hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50";

function RailChip({ network, active }: { network: CardNetwork; active: boolean }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${active ? "border-emerald/30 bg-emerald/10 text-emerald" : "border-white/10 bg-white/[0.04] text-muted"}`}>
      {RAILS[network].chainName} · {RAILS[network].token}
    </span>
  );
}

const cardName = (p: CardProvider) => (p.id === "other" ? "your card" : `your ${p.name} card`);

/**
 * "Top up your card": link the deposit address of a crypto card the user already has (RedotPay, Avici, SolCard or any other
 * card with a deposit address on a chain/token we support), prove the address with a $1 test, then send EARNED YIELD to it.
 * Principal can never go to a card. OrventYield never issues, holds or sees the card.
 */
export function LinkedCardPanel({ funding: f }: { funding: CardFunding }) {
  const rail = RAILS[f.network];
  const symbol = rail.token;
  const own = useMemo(() => [f.safe, f.owner], [f.safe, f.owner]);
  const store = useLinkedCards(f.owner, f.network, own);
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [activeKey, setActiveKey] = useState<CardKey | null>(null);
  const [picked, setPicked] = useState<ProviderId | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [text, setText] = useState("");
  const [ack, setAck] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const ids = { link: useId(), test: useId() };

  const active: LinkedCard | undefined = store.cards.find((c) => cardKey(c) === activeKey);
  const activeProvider = active ? providerById(active.provider) : undefined;
  const pickedProvider = picked ? providerById(picked) : undefined;
  const linkable = pickedProvider && supports(pickedProvider, f.network) ? pickedProvider : undefined;
  const noGas = !!f.gasWarning;
  const check = validateCardAddress(text, { network: f.network, own });
  const shownError = localError ?? f.error;
  // Why the test button is disabled, in words (e.g. not enough earned yield yet).
  const testCheck = checkCardSend({ status: active?.status ?? "linked", token: symbol }, "test", TEST_SEND, f.yieldMax);

  const open = (d: Dialogs, key: CardKey | null = null, provider: ProviderId | null = null) => {
    f.clearMessages();
    setLocalError(null);
    setActiveKey(key);
    if (d === "link") {
      setPicked(provider);
      setText("");
      setAck(false);
    }
    setDialog(d);
  };
  const close = () => {
    if (f.busy) return; // a transaction is in flight: leave the dialog up until it settles
    setDialog(null);
    setLocalError(null);
    f.clearMessages();
  };

  /** Re-check the address and the step right before any money moves: nothing read from storage is ever trusted. */
  const send = async (kind: "test" | "add", amount: bigint) => {
    if (!active || !activeProvider) return;
    const addr = validateCardAddress(active.address, { network: f.network, own });
    if (!addr.ok) return setLocalError(addr.reason);
    const ok = checkCardSend(active, kind, amount, f.yieldMax);
    if (!ok.ok) return setLocalError(ok.reason);
    setLocalError(null);
    try {
      const done = await f.payFromYield(amount, addr.address, activeProvider.id === "other" ? "your card" : `${activeProvider.name} card`);
      if (done && kind === "test") store.markTestSent(cardKey(active));
    } catch {
      setLocalError("Something went wrong. Nothing was sent. Please try again.");
    }
  };

  const destination = active && activeProvider && (
    <div data-testid="card-destination" className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs">
      <p className="font-mono uppercase tracking-wider text-muted">Sending to {cardName(activeProvider)}</p>
      <p className="mt-1 break-all font-mono text-sm text-fg">{active.address}</p>
      <p className="mt-1 text-muted">
        {rail.chainName} · {symbol}. Check these match the deposit screen in your card app.
      </p>
    </div>
  );
  const yieldOnly = (
    <p data-testid="card-yield-only" className="rounded-xl border border-emerald/25 bg-emerald/5 p-3 text-[11px] leading-relaxed text-emerald">
      Paid from earned yield only. Your principal stays in the vault and can only go back to your own wallet through Withdraw principal.
    </p>
  );

  return (
    <section data-testid="linked-card-panel" aria-label="Top up your card" className="space-y-5 rounded-2xl glass-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-fg">Top up your card</h2>
          <span className="rounded-full border border-emerald/30 bg-emerald/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald">Live now</span>
          <button
            type="button"
            data-testid="card-help-toggle"
            onClick={() => setShowHelp((prev) => !prev)}
            aria-label="How to link a card"
            title="How to link a card"
            aria-expanded={showHelp}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/5 font-mono text-xs font-bold text-muted transition hover:border-cyan/50 hover:bg-cyan/10 hover:text-cyan"
          >
            ?
          </button>
        </div>
        <span data-testid="card-network-badge" className="rounded-full border border-emerald/30 bg-emerald/10 px-3 py-1 font-mono text-[11px] font-semibold text-emerald">
          {rail.chainName} · {symbol}
        </span>
      </div>

      <p className="text-xs text-muted">Send your earned yield to a crypto card you already have. Spending works today, with any card that has a {railLabel(f.network)} deposit address.</p>

      {showHelp && (
        <div data-testid="card-help-guide" className="space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-xs">
          <div className="flex items-start justify-between gap-2">
            <p className="text-muted">Three steps: link the card&rsquo;s deposit address, send a $1.00 test, then top up from your yield.</p>
            <button type="button" onClick={() => setShowHelp(false)} className="text-xs text-muted hover:text-fg" aria-label="Hide guide">
              ✕
            </button>
          </div>
          <ul className="space-y-2">
            {CARD_PROVIDERS.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-fg">{p.name}</span>
                <span className="flex flex-wrap gap-1">
                  {p.networks.map((n) => (
                    <RailChip key={n} network={n} active={n === f.network} />
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted">We only support {railLabel("arbitrum")} and {railLabel("robinhood")}. A card on any other network or token cannot be used here.</p>
        </div>
      )}

      {noGas && (
        <div role="alert" data-testid="card-no-gas" className="rounded-xl border border-amber/30 bg-amber/10 p-3 text-sm text-amber">
          {f.gasWarning}
        </div>
      )}

      <p className="font-mono text-[11px] text-muted">
        Earned yield available now: <span data-testid="card-yield-max" className="text-fg">{fmtUsdc(f.yieldMax)}</span> {symbol}
      </p>

      {store.cards.length === 0 ? (
        <div data-testid="card-get" className="space-y-3">
          <button type="button" data-testid="link-card-open" onClick={() => open("link")} className={`${primary} w-full sm:w-auto`}>
            Link a card
          </button>
          <p className="text-[11px] text-muted">
            Works here with {CARD_PROVIDERS.filter((p) => supports(p, f.network)).map((p) => p.name).join(", ")}.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {store.cards.map((card) => {
            const p = providerById(card.provider)!;
            const key = cardKey(card);
            return (
              <div key={key} data-card={key} className="space-y-3">
                <div className="metal-card relative overflow-hidden rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-extrabold tracking-tight text-fg">{p.id === "other" ? "Your card" : `${p.name} card`}</span>
                    <span data-testid="card-status" className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${STATUS[card.status].tone}`}>
                      {STATUS[card.status].label}
                    </span>
                  </div>
                  <p data-testid="linked-address" className="mt-4 break-all font-mono text-sm text-fg/90">{card.address}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted">{rail.chainName} · {symbol} deposit address</p>
                </div>

                {card.status === "linked" && <p className="text-xs text-muted">Next: send a test of exactly $1.00 to prove the address is right. Only after you see it arrive can you add more.</p>}
                {card.status === "test-sent" && (
                  <p className="text-xs text-muted">
                    Open your card app. If +1.00 {symbol} shows, confirm below. If it does not show after a few minutes, <span className="font-semibold text-amber">do not add more</span>: remove this card and check the address and network.
                  </p>
                )}
                {card.status === "verified" && <p className="text-xs text-muted">Ready. Top up from your earned yield any time.</p>}

                <div className="flex flex-wrap gap-2">
                  {card.status === "verified" ? (
                    <button type="button" data-testid="card-add-open" disabled={noGas || f.yieldMax <= 0n} onClick={() => open("add", key)} className={primary}>
                      Top up from yield
                    </button>
                  ) : (
                    <>
                      {card.status === "test-sent" && (
                        <button type="button" data-testid="card-test-confirm" onClick={() => store.markVerified(key)} className={primary}>
                          I see it in my card app
                        </button>
                      )}
                      <button type="button" data-testid="card-test-open" disabled={noGas || f.busy} onClick={() => open("test", key)} className={card.status === "test-sent" ? secondary : primary}>
                        {card.status === "test-sent" ? "Send test again" : "Send $1.00 test"}
                      </button>
                    </>
                  )}
                  <button type="button" data-testid="card-replace" onClick={() => open("link", null, card.provider)} className={secondary}>
                    Replace address
                  </button>
                  <button type="button" data-testid="card-unlink" onClick={() => store.unlink(key)} className={secondary}>
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
          <button type="button" data-testid="link-card-another" onClick={() => open("link")} className={`${secondary} w-full sm:w-auto`}>
            Link another card
          </button>
        </div>
      )}

      <p data-testid="card-caution" className="text-[11px] leading-relaxed text-muted">{SHARED_CAUTION}</p>

      {/* 1. Pick the card, then link its address */}
      <Dialog open={dialog === "link"} onClose={close} labelledBy={ids.link} testId="card-link-dialog">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id={ids.link} className="text-lg font-bold text-fg">{linkable ? `Link ${cardName(linkable)}` : "Which card?"}</h2>
            <p className="mt-1 text-xs text-muted">
              {linkable ? `Paste the ${symbol} deposit address for ${rail.chainName} from your card app.` : "Pick the card you want to top up. Each one shows the networks it accepts."}
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={close} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-white/5 hover:text-fg">✕</button>
        </div>

        {!linkable ? (
          <div className="space-y-2" role="radiogroup" aria-label="Card provider">
            {CARD_PROVIDERS.map((p) => {
              const ok = supports(p, f.network);
              const other = p.networks.find((n) => n !== f.network);
              return (
                <div key={p.id} className={`rounded-xl border p-3 ${ok ? "border-white/10 bg-white/[0.04]" : "border-white/5 bg-white/[0.02]"}`}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={false}
                    data-testid={`card-provider-${p.id}`}
                    disabled={!ok}
                    onClick={() => setPicked(p.id)}
                    className="flex min-h-11 w-full flex-col items-start gap-1.5 text-left disabled:cursor-not-allowed"
                  >
                    <span className={`text-sm font-semibold ${ok ? "text-fg" : "text-muted"}`}>{p.name}</span>
                    <span className="text-[11px] text-muted">{p.blurb}</span>
                    <span className="flex flex-wrap gap-1">
                      {p.networks.map((n) => (
                        <RailChip key={n} network={n} active={n === f.network} />
                      ))}
                    </span>
                  </button>
                  {!ok && other && f.onSwitchNetwork && (
                    <button type="button" data-testid={`card-provider-switch-${p.id}`} onClick={() => { setDialog(null); f.onSwitchNetwork?.(other); }} className="mt-2 min-h-11 text-xs font-semibold text-cyan hover:underline">
                      Switch to {RAILS[other].chainName} to use {p.name} →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!check.ok || !ack) return;
              store.link(linkable, check.address);
              setDialog(null);
            }}
          >
            <div data-testid="card-link-rail" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald/30 bg-emerald/5 p-3 text-xs">
              <span className="text-muted">Network and token</span>
              <span className="font-mono font-semibold text-emerald">{symbol} on {rail.chainName}</span>
            </div>
            <ol className="space-y-1.5 text-[11px] text-muted">
              {linkable.steps(rail).map((s, i) => (
                <li key={s} className="flex gap-2">
                  <span aria-hidden="true" className="font-mono text-cyan">{i + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
            {linkable.siteUrl && (
              <a data-testid="card-provider-link" href={linkable.siteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-semibold text-cyan hover:underline">
                Open {linkable.name} ↗
              </a>
            )}
            <label className="block text-xs font-mono uppercase tracking-wider text-muted" htmlFor={`${ids.link}-addr`}>Deposit address</label>
            <input
              id={`${ids.link}-addr`}
              data-testid="card-address-input"
              data-autofocus
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="0x…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={text !== "" && !check.ok}
              className="min-h-12 w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 font-mono text-sm text-fg outline-none focus:border-cyan/60"
            />
            {text !== "" && !check.ok && (
              <p role="alert" data-testid="card-address-error" className="text-xs text-danger">{check.reason}</p>
            )}
            {check.ok && (
              <div data-testid="card-address-ok" className="space-y-3 rounded-xl border border-amber/30 bg-amber/10 p-3 text-xs">
                <p className="font-semibold text-amber">Check this is the right network</p>
                <p className="text-fg">
                  Address: <span className="break-all font-mono">{check.address}</span>
                </p>
                <p className="text-muted">
                  We will send <span className="font-semibold text-fg">{symbol}</span> on <span className="font-semibold text-fg">{rail.chainName}</span>. If your card app shows this address for any other network or token, stop: the money can be lost for good.
                </p>
                <label className="flex cursor-pointer items-start gap-2 text-fg">
                  <input type="checkbox" data-testid="card-address-ack" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 h-4 w-4 accent-cyan" />
                  <span>
                    I copied this from the deposit screen of {linkable.id === "other" ? "my card app" : `the ${linkable.name} app`}, with {symbol} on {rail.chainName} selected.
                  </span>
                </label>
              </div>
            )}
            <p className="text-[11px] text-muted">{linkable.caution}</p>
            <p className="text-[11px] text-muted">Next you send a $1.00 test. Keep your first real top-up small too.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => setPicked(null)} className={secondary}>
                Back
              </button>
              <button type="submit" data-testid="card-link-confirm" disabled={!check.ok || !ack} className={`${primary} flex-1`}>
                Link card
              </button>
            </div>
          </form>
        )}
      </Dialog>

      {/* 2. The $1.00 test */}
      <Dialog open={dialog === "test" && !!active} onClose={close} labelledBy={ids.test} testId="card-test-dialog" dismissible={!f.busy}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id={ids.test} className="text-lg font-bold text-fg">Send a $1.00 test</h2>
            <p className="mt-1 text-xs text-muted">We send exactly $1.00 {symbol} of earned yield to the address below. When you see it in your card app, confirm it. Only then can you add more.</p>
          </div>
          <button type="button" aria-label="Close" disabled={f.busy} onClick={close} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-white/5 hover:text-fg disabled:opacity-40">✕</button>
        </div>
        <div className="space-y-3">
          {destination}
          {yieldOnly}
          <ol data-testid="card-test-preview" className="space-y-1.5 rounded-xl border border-white/5 bg-white/[0.05] p-3 text-xs text-muted">
            <li className="font-mono text-[10px] uppercase tracking-wider text-muted/80">What will happen</li>
            <li>
              <span className="font-semibold text-fg">1. Send the test.</span> Your Safe withdraws exactly 1.00 {symbol} of earned yield and sends it to that address in one transaction.
            </li>
          </ol>
          {!testCheck.ok && !f.busy && !f.lastDone && <p data-testid="card-test-hint" className="text-xs text-amber">{testCheck.reason}</p>}
          {f.steps.length > 0 && <TxSteps steps={f.steps} explorer={f.explorer} />}
          {shownError && <div role="alert" data-testid="card-send-error" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{shownError}</div>}
          {dialog === "test" && f.lastDone ? (
            <>
              <div role="status" data-testid="card-test-sent" className="rounded-xl border border-emerald/30 bg-emerald/10 p-3 text-sm text-emerald">
                Test sent. Open your card app and look for +1.00 {symbol}, then come back and confirm.
              </div>
              <button type="button" onClick={close} className={`${secondary} w-full`}>Done</button>
            </>
          ) : (
            <button type="button" data-testid="card-test-send" disabled={f.busy || noGas || !testCheck.ok} onClick={() => void send("test", TEST_SEND)} className={`${primary} w-full`}>
              {f.busy ? "Working…" : "Send $1.00 test"}
            </button>
          )}
        </div>
      </Dialog>

      {/* 3. Top up from yield (verified cards only) */}
      <AmountDialog
        open={dialog === "add" && active?.status === "verified"}
        onClose={close}
        testId="card-add-dialog"
        networkBadge={`${rail.chainName} · ${symbol}`}
        asset={symbol}
        title={activeProvider ? `Top up ${cardName(activeProvider)}` : "Top up your card"}
        intro="It goes to the card address you verified. Tip: keep your first top-up small."
        max={f.yieldMax}
        maxLabel="Earned yield available"
        confirmLabel="Send yield"
        presets={[5, 10, 25, 50]}
        header={
          <div className="space-y-3">
            {destination}
            {yieldOnly}
          </div>
        }
        preview={[{ label: "Send earned yield", detail: "Your Safe withdraws exactly this much earned yield and sends it to your card address in one transaction. Principal is untouched." }]}
        steps={f.steps}
        busy={f.busy}
        error={shownError}
        success={dialog === "add" ? f.lastDone : null}
        explorer={f.explorer}
        onSubmit={(v) => void send("add", v)}
      />
    </section>
  );
}
