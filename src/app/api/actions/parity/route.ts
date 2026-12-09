import { NextRequest, NextResponse } from "next/server";
import { getTreasuryOverview } from "@/lib/treasuryService";
import { simulateParity } from "@/lib/analytics/parity";
import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtParityRatio,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import { SOLANA_ACTION_HEADERS } from "@/lib/solanaActions";

export const dynamic = "force-dynamic";

function resolveOrigin(request: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl && envUrl.startsWith("https://")) {
    return envUrl.replace(/\/+$/, "");
  }
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "localhost:3000";
  return `${proto}://${host}`;
}

export async function GET(request: NextRequest) {
  const origin = resolveOrigin(request);

  try {
    const overview = await getTreasuryOverview();
    const snapshot = simulateParity(
      overview.companies,
      overview.solPriceUsd,
      overview.supply.circulatingSol,
      overview.topSolDexTvlUsd
    );

    const payload = {
      type: "action",
      icon: `${origin}/parity-blink-icon.svg`,
      title: `Parity: SOL Treasuries ${fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, { signed: true })} (${fmtParityRatio(snapshot.weightedParityRatio)})`,
      description: `${snapshot.activeCompaniesCount} active public companies hold ${fmtSol(snapshot.totalHoldingsSol, { compact: true })} (${fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })} of live Solana RPC supply). ${snapshot.belowParityCount}/${snapshot.disclosedCount} active disclosing firms sit below parity at ${fmtExactUsd(overview.solPriceUsd)} SOL (weighted break-even ${fmtExactUsd(snapshot.weightedBreakEvenUsd)}). Data provided by CoinGecko (https://www.coingecko.com/en/api).`,
      label: "Inspect Parity Workbench",
      disabled: false,
      links: {
        actions: [
          {
            type: "external-link",
            label: "Open Live Parity Atlas",
            href: origin,
          },
          {
            type: "external-link",
            label: "Open Embeddable Chart",
            href: `${origin}/embed/parity`,
          },
        ],
      },
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        ...SOLANA_ACTION_HEADERS,
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "Vercel-CDN-Cache-Control":
          "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch {
    return NextResponse.json(
      {
        type: "action",
        icon: `${origin}/parity-blink-icon.svg`,
        title: "Parity: Solana Corporate Treasury Intelligence",
        description:
          "Live corporate SOL cost-basis parity, Solana Mainnet RPC supply share, DEX liquidity overhang, and clickable SEC filings. Data provided by CoinGecko (https://www.coingecko.com/en/api).",
        label: "Open Parity",
        links: {
          actions: [
            {
              type: "external-link",
              label: "Open Parity Workbench",
              href: origin,
            },
          ],
        },
      },
      { status: 200, headers: SOLANA_ACTION_HEADERS }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: SOLANA_ACTION_HEADERS });
}
