import { NextResponse } from "next/server";
import { getTreasuryOverview } from "@/lib/treasuryService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getTreasuryOverview();
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "Vercel-CDN-Cache-Control":
          "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load treasury overview";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
