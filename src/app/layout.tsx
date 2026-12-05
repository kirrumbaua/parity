import type { Metadata } from "next";
import { Archivo, JetBrains_Mono, Roboto } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-archivo",
  display: "swap",
});

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Parity | Solana Corporate Treasury Intelligence",
  description:
    "Live public-company Solana cost-basis parity workbench, break-even simulator, Solana Mainnet RPC supply telemetry, DEX exit overhang, and primary SEC/IR disclosures powered by CoinGecko API.",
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
    <html
      lang="en"
      className={`${archivo.variable} ${roboto.variable} ${jetbrainsMono.variable} dark`}
      data-theme="dark"
    >
      <body className="min-h-screen bg-background text-foreground antialiased">
        <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
