import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Parity | Solana Corporate Treasury Intelligence",
  description:
    "Live public-company Solana cost-basis tracker, break-even simulator, Solana Mainnet RPC supply share, DEX exit overhang, and primary SEC/IR disclosures powered by CoinGecko API.",
  openGraph: {
    title: "Parity | Solana Corporate Treasury Intelligence",
    description:
      "Track every public company's SOL break-even parity, unrealized P&L, DEX exit overhang, and primary SEC/IR filings live.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} dark`} data-theme="dark">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
