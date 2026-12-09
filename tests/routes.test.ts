import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createTtlCache } from "@/lib/cache";
import { GET as getActionsJson, OPTIONS as optionsActionsJson } from "@/app/actions.json/route";
import { GET as getEntityRoute } from "@/app/api/treasury/entity/[id]/route";

describe("cache and API route guards", () => {
  it("deduplicates concurrent cache fetches and serves stale value on upstream error", async () => {
    const cache = createTtlCache();
    let calls = 0;

    const fetcher = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return { value: "fresh", call: calls };
    };

    const [a, b] = await Promise.all([
      cache.getOrFetch("k1", 50, fetcher),
      cache.getOrFetch("k1", 50, fetcher),
    ]);
    expect(calls).toBe(1);
    expect(a.value).toBe("fresh");
    expect(b.value).toBe("fresh");

    // Wait past TTL, then fail upstream -> returns stale entry instead of throwing
    await new Promise((r) => setTimeout(r, 65));
    const stale = await cache.getOrFetch<{ value: string; call: number }>(
      "k1",
      50,
      async () => {
        throw new Error("Upstream 429");
      }
    );
    expect(stale.value).toBe("fresh");
  });

  it("exposes valid Solana Actions rules and CORS headers on /actions.json", async () => {
    const res = await getActionsJson();
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("X-Action-Version")).toBe("2.2.1");

    const json = (await res.json()) as {
      rules: { pathPattern: string; apiPath: string }[];
    };
    expect(Array.isArray(json.rules)).toBe(true);
    expect(json.rules.some((r) => r.apiPath === "/api/actions/parity")).toBe(
      true
    );

    const opt = await optionsActionsJson();
    expect(opt.status).toBe(204);
    expect(opt.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("rejects malformed entity IDs with HTTP 400 on /api/treasury/entity/[id]", async () => {
    const req = new NextRequest("http://localhost:3000/api/treasury/entity/bad");

    const invalidCases = ["../etc/passwd", "UPPERCASE", "a b c", "a".repeat(85)];
    for (const badId of invalidCases) {
      const res = await getEntityRoute(req, {
        params: Promise.resolve({ id: badId }),
      });
      expect(res.status).toBe(400);
    }
  });

  it("returns Blink JSON with CORS headers on /api/actions/parity", async () => {
    vi.resetModules();
    vi.doMock("@/lib/treasuryService", () => ({
      getTreasuryOverview: async () => ({
        fetchedAtIso: "2026-12-06T00:00:00.000Z",
        tier: "pro",
        solPriceUsd: 55.25,
        solChange24hPct: -2.1,
        supply: {
          circulatingSol: 593_060_000,
          totalSol: 618_000_000,
          epoch: 1106,
          source: "mainnet_rpc",
          rpcHost: "api.mainnet-beta.solana.com",
        },
        topSolDexTvlUsd: 19_600_000,
        topSolDexPools: [],
        companies: [
          {
            name: "Solana Company",
            symbol: "HSDT.US",
            country: "US",
            total_holdings: 2_300_000,
            total_entry_value_usd: 517_500_000,
            total_current_value_usd: 127_075_000,
            percentage_of_total_supply: 0.39,
            entityId: "solana-company",
          },
        ],
        benchmarks: [],
        priceHistory365d: [],
        timelineFilings: [],
        entityIdsWithFilings: [],
      }),
    }));

    const { GET: getParityBlink } = await import("@/app/api/actions/parity/route");
    const req = new NextRequest("https://parity.vercel.app/api/actions/parity", {
      headers: { host: "parity.vercel.app", "x-forwarded-proto": "https" },
    });
    const res = await getParityBlink(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("X-Action-Version")).toBe("2.2.1");

    const body = (await res.json()) as {
      type: string;
      title: string;
      description: string;
      icon: string;
    };
    expect(body.type).toBe("action");
    expect(body.title).toContain("Parity:");
    expect(body.description).toContain("Data provided by CoinGecko");
    expect(body.icon).toBe("https://parity.vercel.app/parity-blink-icon.svg");
  });
});
