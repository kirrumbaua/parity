import type { Metadata } from "next";
import { ParityLockup } from "@/components/ParityMark";
import { ParityWorkbench } from "@/components/ParityWorkbench";
import {
  formatSolParamValue,
  parseSolQueryParam,
} from "@/lib/exportData";
import { getTreasuryOverview } from "@/lib/treasuryService";
import type { TreasuryOverviewPayload } from "@/lib/analytics/types";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ sol?: string | string[] }>;
}

export async function generateMetadata({
  searchParams,
}: HomePageProps): Promise<Metadata> {
  const params = await searchParams;
  const requestedSol = parseSolQueryParam(params?.sol);
  const solParam =
    requestedSol !== null ? formatSolParamValue(requestedSol) : null;
  const ogImageUrl = solParam ? `/api/og?sol=${solParam}` : "/api/og";
  const title = solParam
    ? `Parity | Solana Treasuries at $${solParam} SOL`
    : "Parity | Solana Corporate Treasury Intelligence";
  const description = solParam
    ? `Live corporate SOL treasury break-even parity, unrealized P&L, DEX exit overhang, and SEC/IR filings simulated at $${solParam} SOL via CoinGecko API.`
    : "Live public-company Solana cost-basis tracker, break-even simulator, Solana Mainnet RPC supply share, DEX exit overhang, and primary SEC/IR disclosures powered by CoinGecko API.";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const requestedSol = parseSolQueryParam(params?.sol);

  let overview: TreasuryOverviewPayload | null = null;
  let errorMessage: string | null = null;

  try {
    overview = await getTreasuryOverview();
  } catch (err) {
    errorMessage =
      err instanceof Error
        ? err.message
        : "Unable to load live CoinGecko treasury data";
  }

  if (!overview) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <ParityLockup markSize={28} wordmarkClassName="text-2xl" />
        <p className="max-w-md text-sm text-muted-foreground">
          Live corporate treasury telemetry could not be fetched from upstream
          APIs right now ({errorMessage}). Please refresh in a few seconds.
        </p>
      </main>
    );
  }

  return (
    <ParityWorkbench
      initialData={overview}
      initialSimulatedPrice={requestedSol}
    />
  );
}
