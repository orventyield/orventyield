import { CONTRACT_REGISTRY, addressUrl } from "@/lib/contracts/registry";

/** Every contract the app uses, per chain, each with an explorer link. Server-rendered: the addresses are in the HTML. */
export function ContractTables() {
  return (
    <div className="space-y-8">
      {CONTRACT_REGISTRY.map((c) => (
        <div key={c.chainId} data-testid={`contracts-${c.chainId}`}>
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-cyan">
            {c.chain} · chain id {c.chainId}
          </h3>
          <ul className="mt-3 overflow-hidden rounded-2xl border border-line">
            {c.rows.map((r, i) => (
              <li key={r.name} className={`grid gap-1.5 bg-surface p-4 sm:grid-cols-[240px_1fr] sm:gap-6 ${i ? "border-t border-line" : ""}`}>
                <div>
                  <p className="text-sm font-semibold">{r.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{r.role}</p>
                </div>
                <a
                  href={addressUrl(c.explorer, r.address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-center break-all font-mono text-xs text-fg/80 underline decoration-white/20 underline-offset-4 hover:text-cyan sm:text-sm"
                >
                  {r.address}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
