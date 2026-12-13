"use client";

import { useMemo, useState } from "react";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { BankCashout } from "@/components/dashboard/BankCashout";
import { AmountDialog } from "@/components/dashboard/mainnet/AmountDialog";
import { BridgeDepositDialog } from "@/components/dashboard/mainnet/BridgeDepositDialog";
import { LinkedCardPanel } from "@/components/dashboard/cards/LinkedCardPanel";
import { OrventCardSoon } from "@/components/dashboard/cards/OrventCardSoon";
import { SpendShortcuts } from "@/components/dashboard/mainnet/SpendShortcuts";
import { CashoutPanel } from "@/components/dashboard/mainnet/CashoutPanel";
import { MainnetVaultOverview, type VaultModal } from "@/components/dashboard/mainnet/MainnetVaultOverview";
import { VoucherPanel } from "@/components/dashboard/mainnet/VoucherPanel";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { useSafeAccount } from "@/features/account/useSafeAccount";
import { CASHOUT_FORBIDDEN, useCashout } from "@/features/cashout/useCashout";
import { buildLedger } from "@/features/ledger/mainnetLedger";
import { useSafeIdleUsdc } from "@/features/deposit/useSafeIdleUsdc";
import { useAppMode } from "@/features/mode/AppModeProvider";
import { useVoucherShop } from "@/features/vouchers/useVoucherShop";
import { maxPrincipalWithdrawal, maxYieldWithdrawal } from "@/lib/aave/position";
import { gasWarning } from "@/lib/yieldEngine";

const EXPLORER = "https://arbiscan.io";

type Tab = "overview" | "vouchers" | "cashout" | "activity";
type Modal = VaultModal;

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`relative overflow-hidden rounded-2xl glass-card p-5 transition-all hover:border-white/10 ${className}`}>{children}</div>;
}

export function ConnectGate() {
  const { openWalletModal, setMode } = useAppMode();
  return (
    <Card className="mx-auto max-w-xl text-center">
      <div data-testid="mainnet-gate" className="space-y-4 py-4">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-cyan/30 bg-cyan/10 text-2xl" aria-hidden="true">🔐</div>
        <h2 className="text-xl font-bold text-fg">Connect your wallet</h2>
        <p className="mx-auto max-w-sm text-sm text-muted">
          Deposit into your own Safe: USDC earns yield on Aave (Arbitrum One), USDG on Morpho (Robinhood Chain). Your principal stays in the vault, and only the yield is spendable.
        </p>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <button
            type="button"
            data-testid="gate-connect"
            onClick={() => openWalletModal({ thenMainnet: true })}
            className="min-h-12 rounded-xl bg-cyan px-8 text-sm font-semibold text-bg shadow-[0_0_30px_rgba(0,240,255,0.3)] hover:brightness-110"
          >
            Connect wallet
          </button>
          <button type="button" data-testid="gate-playground" onClick={() => setMode("playground")} className="min-h-12 rounded-xl border border-white/10 px-6 text-sm font-semibold text-fg hover:bg-white/5">
            Try the playground
          </button>
        </div>
        <p className="text-[11px] text-muted">The playground is a simulated demo with example numbers. Nothing in it is real money.</p>
      </div>
    </Card>
  );
}

function Skeleton() {
  return (
    <div data-testid="mainnet-loading" className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-busy="true" aria-label="Loading your account">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-44 animate-pulse rounded-2xl glass-card" />
      ))}
    </div>
  );
}

export function MainnetDashboard() {
  const a = useSafeAccount();
  const { idleUsdc } = useSafeIdleUsdc(a.safe);
  const { openWalletModal, setNetwork } = useAppMode();
  const [tab, setTab] = useState<Tab>("overview");
  const [modal, setModal] = useState<Modal>(null);
  const [toWallet, setToWallet] = useState(true);
  const explorer = a.onFork ? undefined : EXPLORER;
  const snap = a.snapshot;
  const yieldMax = snap ? maxYieldWithdrawal(snap) : 0n;

  const shop = useVoucherShop({ owner: a.owner, safe: a.safe, maxYield: yieldMax, pay: a.payFromYield, enabled: tab === "vouchers" });
  const forbiddenDest = useMemo(() => [...CASHOUT_FORBIDDEN, a.safe ?? "", a.owner ?? ""], [a.safe, a.owner]);
  const cashout = useCashout({ maxYield: yieldMax, pay: a.payFromYield, forbidden: forbiddenDest, enabled: tab === "cashout" });
  const ledger = useMemo(() => (a.safe ? buildLedger(snap?.events ?? [], a.safe, shop.history, explorer) : []), [a.safe, snap?.events, shop.history, explorer]);

  const close = () => {
    if (a.busy) return;
    setModal(null);
    a.clearMessages();
  };
  const openModal = (m: Modal) => {
    a.clearMessages();
    setModal(m);
  };

  if (a.status === "disconnected") return <ConnectGate />;
  if (a.status === "error") {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <div data-testid="mainnet-error" className="space-y-4 py-4">
          <h2 className="text-xl font-bold text-fg">We couldn&rsquo;t read your account</h2>
          <p className="mx-auto max-w-sm text-sm text-muted">The Arbitrum network didn&rsquo;t answer. Nothing was changed. Check your connection and try again.</p>
          <button type="button" onClick={a.retry} className="min-h-12 rounded-xl border border-white/10 px-8 text-sm font-semibold text-fg hover:bg-white/5">Try again</button>
        </div>
      </Card>
    );
  }
  if (a.status === "loading") return <Skeleton />;

  return (
    <div className="space-y-6" data-testid="mainnet-dashboard">
      {a.wrongChain && (
        <div data-testid="network-notice" role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs text-muted">
          <span>
            Connected on <span className="font-semibold text-fg">{a.walletChainName ?? "another network"}</span>. Everything here still loads; we switch to Arbitrum for you when you withdraw or pay.
          </span>
          <button type="button" data-testid="switch-network" onClick={a.switchToArbitrum} className="min-h-9 rounded-lg border border-white/10 px-3 font-semibold text-fg hover:bg-white/5">
            Switch to Arbitrum
          </button>
        </div>
      )}
      {/* Navigation tabs: identical to the Playground */}
      <SegmentedTabs<Tab>
        layoutId="mn-tab-pill"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Vault & Card", icon: "🏛️", testId: "tab-vault" },
          { id: "vouchers", label: "Voucher Store", icon: "🎁", testId: "tab-vouchers" },
          { id: "cashout", label: "1-Click Bank / UPI", icon: "🏦", testId: "tab-cashout" },
          { id: "activity", label: `Ledger (${ledger.length})`, icon: "📜", testId: "tab-activity" },
        ]}
      />

      {/* Card session, voucher purchase and ledger state live in hooks above, so switching tabs loses nothing. */}
      {tab === "overview" && (
      <div className="space-y-6">
        <MainnetVaultOverview a={a} open={openModal} />
        <SpendShortcuts onVouchers={() => setTab("vouchers")} onCashout={() => setTab("cashout")} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <LinkedCardPanel
              funding={{
                network: "arbitrum",
                owner: a.owner,
                safe: a.safe,
                yieldMax,
                payFromYield: a.payFromYield,
                steps: a.steps,
                busy: a.busy,
                error: a.error,
                lastDone: a.lastDone,
                clearMessages: a.clearMessages,
                gasWarning: a.status === "ready" ? gasWarning("aave", a.walletEth) : null,
                explorer,
                onSwitchNetwork: setNetwork,
              }}
            />
          </div>
          <div className="lg:col-span-6">
            <OrventCardSoon />
          </div>
        </div>
        <ActivityFeed transactions={ledger.slice(0, 5)} live />
      </div>
      )}

      {tab === "vouchers" && (
      <div className="space-y-6">
        <VoucherPanel shop={shop} maxYield={yieldMax} tickingYield={a.tickingYield} busy={a.busy} txError={a.error} steps={a.steps} explorer={explorer} />
        <ActivityFeed transactions={ledger.filter((t) => t.type === "voucher_redeem")} live />
      </div>
      )}

      {tab === "cashout" && (
      <div className="space-y-6">
        {cashout.configured && !cashout.unavailable ? (
          <CashoutPanel cashout={cashout} yieldBase={yieldMax} tickingYield={a.tickingYield} txSteps={a.steps} txError={a.error} explorer={explorer} />
        ) : (
          <BankCashout
            accruedYieldUsd={Number(a.tickingYield) / 1_000_000}
            onCashout={() => ({ success: false, error: "Cashout is not available yet." })}
            unavailable="Bank and UPI payouts are temporarily unavailable. Nothing was sent and your earned yield stays safe. Please try again shortly."
          />
        )}
      </div>
      )}

      {tab === "activity" && (
      <div>
        <ActivityFeed transactions={ledger} live />
      </div>
      )}

      {a.safe && (
        <BridgeDepositDialog
          open={modal === "bridge"}
          onClose={close}
          safe={a.safe}
          idleUsdc={idleUsdc}
          steps={a.steps}
          busy={a.busy}
          error={a.error}
          success={modal === "bridge" ? a.lastDone : null}
          explorer={explorer}
          onSupply={(v) => void a.supplyIdle(v)}
          onConnect={() => openWalletModal({ thenMainnet: true })}
        />
      )}
      <AmountDialog
        open={modal === "deposit"}
        onClose={close}
        testId="deposit-dialog"
        networkBadge="Arbitrum One · Native USDC"
        title="Deposit USDC"
        intro="Your USDC goes into Aave from your own Safe. You can withdraw your principal any time."
        max={a.walletUsdc}
        maxLabel="In your wallet"
        confirmLabel="Deposit"
        preview={[
          ...(a.deployed ? [] : [{ label: "Create your Safe", detail: "One-time: the Safe v1.4.1 factory deploys your personal smart account. You are its only owner." }]),
          { label: "Approve USDC", detail: "Lets the Aave Pool take exactly the amount you entered, nothing more." },
          { label: "Deposit into Aave", detail: "Supplies your USDC to the Aave v3 Pool for your Safe, where it earns yield." },
        ]}
        steps={a.steps}
        busy={a.busy}
        error={a.error}
        success={modal === "deposit" ? a.lastDone : null}
        explorer={explorer}
        onSubmit={(v) => void a.deposit(v)}
      />

      <AmountDialog
        open={modal === "yield"}
        onClose={close}
        testId="yield-dialog"
        title="Withdraw yield"
        intro="Only the yield you have earned can leave here. Your principal stays in Aave."
        max={yieldMax}
        maxLabel="Yield available"
        confirmLabel="Withdraw yield"
        preview={[{ label: "Withdraw yield", detail: toWallet ? "Your Safe takes the yield out of Aave and sends it to your wallet in one transaction." : "Your Safe takes the yield out of Aave and keeps it as USDC in the Safe." }]}
        steps={a.steps}
        busy={a.busy}
        error={a.error}
        success={modal === "yield" ? a.lastDone : null}
        explorer={explorer}
        onSubmit={(v) => void a.withdrawYield(v, toWallet)}
      >
        <label className="flex min-h-11 items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={toWallet} disabled={a.busy} onChange={(e) => setToWallet(e.target.checked)} className="h-4 w-4 accent-cyan" />
          Send it to my wallet
        </label>
      </AmountDialog>

      <AmountDialog
        open={modal === "principal"}
        onClose={close}
        testId="principal-dialog"
        title="Withdraw principal"
        intro="This takes money out of your yield position, so it stops earning on that amount."
        max={snap ? maxPrincipalWithdrawal(snap) : 0n}
        maxLabel="Principal"
        confirmLabel="Withdraw principal"
        preview={[{ label: "Withdraw principal", detail: "Your Safe takes the amount out of Aave and sends it straight to your wallet." }]}
        steps={a.steps}
        busy={a.busy}
        error={a.error}
        success={modal === "principal" ? a.lastDone : null}
        explorer={explorer}
        onSubmit={(v) => void a.withdrawPrincipal(v)}
      />
    </div>
  );
}
