import { NextResponse } from "next/server";
import { SOLANA_ACTION_HEADERS } from "@/lib/solanaActions";

export async function GET() {
  return NextResponse.json(
    {
      rules: [
        {
          pathPattern: "/api/actions/**",
          apiPath: "/api/actions/**",
        },
        {
          pathPattern: "/parity",
          apiPath: "/api/actions/parity",
        },
      ],
    },
    { status: 200, headers: SOLANA_ACTION_HEADERS }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: SOLANA_ACTION_HEADERS });
}
