import { NextResponse } from "next/server";
import { getEntityFilingDetail } from "@/lib/treasuryService";

export const dynamic = "force-dynamic";

const ENTITY_ID_PATTERN = /^[a-z0-9-]{1,80}$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const trimmed = (id ?? "").trim();

  if (!ENTITY_ID_PATTERN.test(trimmed)) {
    return NextResponse.json(
      { error: "Invalid entity id parameter" },
      { status: 400 }
    );
  }

  try {
    const detail = await getEntityFilingDetail(trimmed);
    return NextResponse.json(detail, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        "Vercel-CDN-Cache-Control":
          "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch entity filings";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
