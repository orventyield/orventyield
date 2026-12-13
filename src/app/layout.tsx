import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://orventyield.tech"),
  title: "OrventYield: Spend the yield. Keep the principal.",
  description:
    "A non-custodial yield neobank. Earn on USDC (Aave, Arbitrum One) or USDG (Morpho, Robinhood Chain) from your own Safe, and spend only the yield with the crypto card you already have.",
  openGraph: {
    title: "OrventYield: Spend the yield. Keep the principal.",
    description: "Spend your yield today with any crypto card. Your principal stays in the vault. OrventYield Card coming soon.",
    type: "website",
    siteName: "OrventYield",
  },
  twitter: {
    card: "summary_large_image",
    title: "OrventYield: Spend the yield. Keep the principal.",
    site: "@orventyield",
    creator: "@orventyield",
  },
};

export const viewport: Viewport = {
  themeColor: "#07080C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body className="bg-[#07080C] text-[#E6E8EE] min-h-screen antialiased selection:bg-[#00F0FF]/20 selection:text-[#00F0FF]">
        {children}
      </body>
    </html>
  );
}
