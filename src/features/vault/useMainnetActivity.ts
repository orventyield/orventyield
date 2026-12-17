"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { NetworkActivity, PlatformActivity } from "@/lib/vaultActivity";

/** viem, the RPC transport and the readers load with the section, not with the page. */
const loadReaders = () => Promise.all([import("@/lib/robinhoodClient"), import("@/lib/vaultActivityReader")]);

export interface Loadable<T> {
  data: T | null;
  loading: boolean;
  /** Set when the latest read failed; earlier data (if any) is kept. */
  error: string | null;
}

/** How often the page re-reads the chain while it is visible. */
export const REFRESH_MS = 120_000;

const initial = <T,>(): Loadable<T> => ({ data: null, loading: true, error: null });

/**
 * Live Steakhouse USDG vault activity on Robinhood Chain (network-wide, last 24h) and OrventYield's own attributed
 * transactions. Reads only; refreshes while the tab is visible.
 */
export function useMainnetActivity() {
  const [network, setNetwork] = useState<Loadable<NetworkActivity>>(initial);
  const [platform, setPlatform] = useState<Loadable<PlatformActivity>>(initial);
  const alive = useRef(true);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return; // a slow read is never stacked with the next tick or a retry click
    inFlight.current = true;
    setNetwork((s) => ({ ...s, loading: true }));
    setPlatform((s) => ({ ...s, loading: true }));
    const fail = "Robinhood Chain could not be reached.";
    let mods: Awaited<ReturnType<typeof loadReaders>>;
    try {
      mods = await loadReaders();
    } catch {
      if (alive.current) {
        setNetwork((s) => ({ ...s, loading: false, error: fail }));
        setPlatform((s) => ({ ...s, loading: false, error: fail }));
      }
      inFlight.current = false;
      return;
    }
    const [{ robinhoodPublicClient }, { readNetworkActivity, readPlatformActivity }] = mods;
    const client = robinhoodPublicClient();
    await Promise.all([
      readNetworkActivity(client)
        .then((data) => alive.current && setNetwork({ data, loading: false, error: null }))
        .catch(() => alive.current && setNetwork((s) => ({ ...s, loading: false, error: fail }))),
      readPlatformActivity(client)
        .then((data) => alive.current && setPlatform({ data, loading: false, error: null }))
        .catch(() => alive.current && setPlatform((s) => ({ ...s, loading: false, error: fail }))),
    ]);
    inFlight.current = false;
  }, []);

  useEffect(() => {
    alive.current = true;
    void load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => {
      alive.current = false;
      clearInterval(id);
    };
  }, [load]);

  return { network, platform, refresh: load };
}
