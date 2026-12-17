/**
 * OrventYield transaction attribution (ERC-8021, schema 0).
 *
 * Every transaction the app sends carries a fixed suffix after its calldata: the code "orventyield", its length, the schema id
 * and the 16-byte ERC-8021 marker. Contracts ignore calldata past the ABI-encoded arguments, so the call behaves exactly the
 * same (checked on the live Steakhouse USDG vault and USDG on Robinhood Chain via eth_call). Anyone can then tell, from the
 * transaction input alone, that it was sent through OrventYield. No contract, backend or database is involved.
 */
import { Attribution } from "ox/erc8021";
import type { Hex } from "viem";

export const ATTRIBUTION_CODE = "orventyield";

/** 0x6f7276656e747969656c64 0b 00 80218021802180218021802180218021 */
export const ATTRIBUTION_SUFFIX: Hex = Attribution.toDataSuffix({ codes: [ATTRIBUTION_CODE] });

/** Calldata with the OrventYield suffix appended once (idempotent). */
export function withAttribution(data: Hex): Hex {
  const tail = ATTRIBUTION_SUFFIX.slice(2).toLowerCase();
  return data.toLowerCase().endsWith(tail) ? data : (`${data}${tail}` as Hex);
}

/** True when a transaction input carries an ERC-8021 attribution that lists the OrventYield code. */
export function isOrventYieldInput(input: Hex | string | null | undefined): boolean {
  if (!input || !/^0x[0-9a-fA-F]*$/.test(input)) return false;
  try {
    const a = Attribution.fromData(input as Hex);
    if (!a) return false;
    if ("codes" in a && a.codes) return a.codes.includes(ATTRIBUTION_CODE);
    if ("appCode" in a) return a.appCode === ATTRIBUTION_CODE;
    return false;
  } catch {
    return false;
  }
}
