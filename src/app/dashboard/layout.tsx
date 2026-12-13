import type { Metadata } from "next";
import { Web3Provider } from "@/components/providers/Web3Provider";

export const metadata: Metadata = {
  title: "Dashboard · OrventYield",
  description: "Connect your wallet: earn on Aave or Morpho from your own Safe, and spend only the yield.",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <Web3Provider>{children}</Web3Provider>;
}
