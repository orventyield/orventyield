"use client";

import { useEffect, useState, type ReactNode } from "react";
import { fmtUsdc } from "@/lib/aave/format";
import { useMainnetActivity, type Loadable } from "@/features/vault/useMainnetActivity";
import { VAULT, addrUrl, fmtAgo, fmtCompact, fmtUtc, shortAddr, txUrl, type FlowTotals, type VaultFlow } from "@/lib/vaultActivity";

/** Live deposits and withdrawals on the Steakhouse USDG vault, and OrventYield's own attributed transactions beside them. */
export function MainnetActivity() {
  const { network, platform, refresh } = useMainnetActivity();
  const now = useNow(15_000);
  const [filter, setFilter] = useState<Filter>("all");
  const ours = new Set((platform.data?.events ?? []).map((e) => e.txHash.toLowerCase()));
  const n = network.data;
  const net = n ? n.deposits.volume - n.withdrawals.volume : 0n;

  return (
    <div data-testid="mainnet-activity" className="space-y-5">
      <VaultIdentity block={n?.toBlock} live={!!n && !network.error} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Metric testId="metric-deposits" label="Deposits" window="24h" loading={!n} value={n?.deposits.count.toLocaleString("en-US")} sub={n && `${fmtCompact(n.deposits.volume)} USDG`} tone="emerald" />
        <Metric testId="metric-withdrawals" label="Withdrawals" window="24h" loading={!n} value={n?.withdrawals.count.toLocaleString("en-US")} sub={n && `${fmtCompact(n.withdrawals.volume)} USDG`} tone="cyan" />
        <Metric testId="metric-netflow" label="Net flow" window="24h" loading={!n} value={n && `${net > 0n ? "+" : ""}${fmtCompact(net)}`} sub={n && (net < 0n ? "USDG out of the vault" : "USDG into the vault")} tone={net >= 0n ? "emerald" : "amber"} />
      </div>

      <Panel
        testId="vault-feed"
        title="Vault transactions"
        tag="All depositors"
        action={
          <div className="flex items-center gap-3">
            <FilterPills value={filter} onChange={setFilter} />
            <a href={addrUrl(VAULT)!} target="_blank" rel="noopener noreferrer" className="hidden min-h-11 items-center text-xs font-semibold text-cyan hover:underline sm:inline-flex">
              Blockscout ↗
            </a>
          </div>
        }
      >
        <Feed
          state={network}
          rows={n?.recent.filter((r) => filter === "all" || r.kind === filter).slice(0, FEED_ROWS)}
          now={now}
          ours={ours}
          onRetry={refresh}
          empty={filter === "withdraw" ? "No withdrawals in the last 24 hours." : filter === "deposit" ? "No deposits in the last 24 hours." : "No deposits or withdrawals in the last 24 hours."}
        />
      </Panel>

      <PlatformPanel state={platform} now={now} onRetry={refresh} />
    </div>
  );
}

function PlatformPanel({ state, now, onRetry }: { state: Loadable<NonNullable<ReturnType<typeof useMainnetActivity>["platform"]["data"]>>; now: number; onRetry: () => void }) {
  const p = state.data;
  return (
    <Panel
      testId="platform-activity"
      accent
      title="OrventYield transactions"
      tag="Attributed on-chain · ERC-8021"
      action={p && <span className="font-mono text-[11px] text-muted">since block {p.fromBlock.toLocaleString("en-US")}</span>}
    >
      <div className="grid grid-cols-3 divide-x divide-line border-b border-line">
        <MiniStat testId="platform-deposits" label="Deposits" loading={!p} totals={p?.deposits} />
        <MiniStat testId="platform-withdrawals" label="Withdrawals" loading={!p} totals={p?.withdrawals} />
        <div className="px-4 py-4 sm:px-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Safes</p>
          {p ? <p data-testid="platform-safes" className="mt-1 text-xl font-bold tabular text-fg">{p.safes.toLocaleString("en-US")}</p> : <Bar className="mt-2 h-6 w-10" />}
        </div>
      </div>
      <Feed
        state={state}
        rows={p?.events.slice(0, 8)}
        now={now}
        onRetry={onRetry}
        empty="No transactions through OrventYield yet. Deposits and withdrawals made from the dashboard are tagged on-chain and appear here once confirmed."
      />
    </Panel>
  );
}

// ---------- pieces ----------

type Filter = "all" | "deposit" | "withdraw";
const FEED_ROWS = 8;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "deposit", label: "Deposits" },
  { id: "withdraw", label: "Withdrawals" },
];

function FilterPills({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  return (
    <div role="group" aria-label="Filter transactions" className="flex items-center rounded-full border border-white/10 bg-white/[0.03] p-0.5">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          data-testid={`filter-${f.id}`}
          aria-pressed={value === f.id}
          onClick={() => onChange(f.id)}
          className="group/f flex min-h-11 items-center px-0.5 font-mono text-[11px] font-semibold"
        >
          <span className={`rounded-full px-2.5 py-1 transition-colors ${value === f.id ? "bg-cyan/15 text-cyan" : "text-muted group-hover/f:text-fg"}`}>{f.label}</span>
        </button>
      ))}
    </div>
  );
}

function VaultIdentity({ block, live }: { block?: bigint; live: boolean }) {
  return (
    <div data-testid="vault-identity" className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-cyan/25 bg-[linear-gradient(150deg,rgba(0,240,255,0.18),rgba(16,185,129,0.08))] font-mono text-sm font-bold text-cyan">
          SH
        </div>
        <div className="min-w-0">
          <p className="text-base font-bold text-fg">Steakhouse USDG</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Chip>Morpho Vault V2</Chip>
            <Chip>Robinhood Chain</Chip>
            <Chip>USDG</Chip>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:justify-end">
        <a href={addrUrl(VAULT)!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-mono text-xs text-fg/80 hover:text-cyan" title={VAULT}>
          {shortAddr(VAULT)} ↗
        </a>
        <span data-testid="live-status" className="inline-flex items-center gap-2 font-mono text-xs text-muted">
          <span className="relative flex h-2 w-2">
            {live && <span className="absolute inline-flex h-full w-full rounded-full bg-emerald opacity-60 motion-safe:animate-ping" />}
            <span className={`relative inline-flex h-2 w-2 rounded-full ${live ? "bg-emerald" : "bg-muted"}`} />
          </span>
          {live ? "Live" : "Connecting"}
          {block !== undefined && <span className="tabular text-fg/70">#{block.toLocaleString("en-US")}</span>}
        </span>
      </div>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-fg/75">{children}</span>;
}

type Tone = "emerald" | "cyan" | "amber";
const TONE: Record<Tone, string> = { emerald: "text-emerald", cyan: "text-cyan", amber: "text-amber" };

function Metric({ label, window, value, sub, tone, loading, testId }: { label: string; window: string; value?: string | null; sub?: string | null | false; tone: Tone; loading: boolean; testId: string }) {
  return (
    <div data-testid={testId} className="glass-card rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-muted">{label}</span>
        <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">{window}</span>
      </div>
      {loading ? (
        <>
          <Bar className="mt-4 h-8 w-24" />
          <Bar className="mt-2 h-4 w-20" />
        </>
      ) : (
        <>
          <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular ${TONE[tone]}`}>{value}</p>
          <p className="mt-1 font-mono text-xs text-muted">{sub}</p>
        </>
      )}
    </div>
  );
}

function MiniStat({ label, totals, loading, testId }: { label: string; totals?: FlowTotals; loading: boolean; testId: string }) {
  return (
    <div data-testid={testId} className="px-4 py-4 sm:px-5">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted">{label}</p>
      {loading || !totals ? (
        <Bar className="mt-2 h-6 w-12" />
      ) : (
        <>
          <p className="mt-1 text-xl font-bold tabular text-fg">{totals.count.toLocaleString("en-US")}</p>
          <p className="font-mono text-[11px] text-muted">{fmtCompact(totals.volume)} USDG</p>
        </>
      )}
    </div>
  );
}

function Panel({ title, tag, action, accent, testId, children }: { title: string; tag: string; action?: ReactNode; accent?: boolean; testId: string; children: ReactNode }) {
  return (
    <section data-testid={testId} className={`glass-card overflow-hidden rounded-2xl ${accent ? "border-cyan/25!" : ""}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-fg">{title}</h3>
          <span data-testid={`${testId}-tag`} className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${accent ? "bg-cyan/10 text-cyan" : "bg-white/5 text-muted"}`}>
            {tag}
          </span>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function Feed({ state, rows, now, ours, onRetry, empty }: { state: Loadable<unknown>; rows?: VaultFlow[]; now: number; ours?: Set<string>; onRetry: () => void; empty: string }) {
  return (
    <div>
      {state.error && (
        <div role="alert" className="flex items-center justify-between gap-3 border-b border-amber/20 bg-amber/5 px-4 py-2 text-xs text-amber sm:px-5">
          <span>{state.error}</span>
          <button type="button" onClick={onRetry} className="min-h-11 rounded-lg px-3 font-semibold hover:bg-amber/10">
            Retry
          </button>
        </div>
      )}
      {!rows ? (
        state.error ? null : (
          <ul aria-busy="true" aria-label="Loading transactions">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className={`flex items-center gap-4 px-4 py-4 sm:px-5 ${i ? "border-t border-line" : ""}`}>
                <Bar className="h-5 w-20" />
                <Bar className="h-5 flex-1" />
                <Bar className="h-5 w-16" />
              </li>
            ))}
          </ul>
        )
      ) : rows.length === 0 ? (
        <p data-testid="feed-empty" className="px-4 py-8 text-center text-sm text-muted sm:px-5">
          {empty}
        </p>
      ) : (
        <>
          <div className="hidden grid-cols-[112px_1fr_120px_150px_96px] gap-4 border-b border-line px-5 py-2 font-mono text-[10px] uppercase tracking-wider text-muted sm:grid">
            <span>Type</span>
            <span>Amount</span>
            <span>Account</span>
            <span>Time</span>
            <span className="text-right">Tx</span>
          </div>
          <ul>
            {rows.map((r, i) => (
              <FlowRow key={`${r.txHash}-${r.logIndex}`} row={r} now={now} first={i === 0} ours={ours?.has(r.txHash.toLowerCase())} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function FlowRow({ row, now, first, ours }: { row: VaultFlow; now: number; first: boolean; ours?: boolean }) {
  const url = txUrl(row.txHash);
  const dep = row.kind === "deposit";
  return (
    <li
      data-testid={`flow-${row.kind}`}
      className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[112px_1fr_120px_150px_96px] sm:gap-x-4 sm:px-5 sm:py-1.5 ${first ? "" : "border-t border-line"}`}
    >
      <div className="flex min-w-0 items-center gap-2 sm:contents">
        <span className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${dep ? "border-emerald/25 bg-emerald/10 text-emerald" : "border-cyan/25 bg-cyan/10 text-cyan"}`}>
          <span aria-hidden="true">{dep ? "↓" : "↑"}</span>
          {dep ? "Deposit" : "Withdrawal"}
        </span>
        <span className="flex min-w-0 items-center gap-2 whitespace-nowrap font-mono text-sm font-semibold tabular text-fg">
          <span className="truncate">
            {fmtUsdc(row.assets)} <span className="font-normal text-muted">USDG</span>
          </span>
          {ours && <span className="rounded bg-cyan/10 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-cyan">OrventYield</span>}
        </span>
      </div>
      <span className="hidden truncate font-mono text-xs text-muted sm:block" title={row.owner}>
        {shortAddr(row.owner)}
      </span>
      <span className="text-xs text-muted">
        {row.time !== undefined ? (
          <time dateTime={new Date(row.time).toISOString()} title={fmtUtc(row.time)}>
            {fmtAgo(row.time, now)}
            <span className="ml-1 text-fg/40">· {fmtUtc(row.time).split(", ")[1]}</span>
          </time>
        ) : (
          <span>Block {row.block.toLocaleString("en-US")}</span>
        )}
      </span>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`View transaction ${shortAddr(row.txHash)} on Blockscout`}
          className="col-start-2 row-span-2 row-start-1 inline-flex min-h-11 min-w-11 items-center justify-end gap-1 font-mono text-xs text-fg/70 hover:text-cyan sm:col-start-5 sm:row-span-1"
        >
          <span className="hidden sm:inline">{shortAddr(row.txHash)}</span>
          <span aria-hidden="true">↗</span>
        </a>
      )}
    </li>
  );
}

function Bar({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded-md bg-white/[0.06] motion-safe:animate-pulse ${className}`} />;
}

function useNow(every: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}
