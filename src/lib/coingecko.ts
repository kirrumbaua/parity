import { serverCache } from "@/lib/cache";
import type {
  DexPoolSummary,
  HistoricalPricePoint,
  RawEntityListItem,
  RawPublicTreasuryResponse,
  RawTreasuryTransaction,
  TreasuryChain,
} from "@/lib/analytics/types";

export type CoinGeckoTier = "pro" | "demo" | "public";

export function getActiveCoinGeckoTier(): CoinGeckoTier {
  if (process.env.COINGECKO_API_KEY?.trim()) return "pro";
  if (process.env.COINGECKO_DEMO_API_KEY?.trim()) return "demo";
  return "public";
}

function getCoreConfig(): {
  baseUrl: string;
  headers: Record<string, string>;
} {
  const proKey = process.env.COINGECKO_API_KEY?.trim();
  const demoKey = process.env.COINGECKO_DEMO_API_KEY?.trim();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "Parity/1.0 (https://github.com/kirrumbaua/parity)",
  };

  if (proKey) {
    headers["x-cg-pro-api-key"] = proKey;
    return { baseUrl: "https://pro-api.coingecko.com/api/v3", headers };
  }
  if (demoKey) {
    headers["x-cg-demo-api-key"] = demoKey;
    return { baseUrl: "https://api.coingecko.com/api/v3", headers };
  }
  return { baseUrl: "https://api.coingecko.com/api/v3", headers };
}

function getOnchainConfig(): {
  baseUrl: string;
  headers: Record<string, string>;
} {
  const proKey = process.env.COINGECKO_API_KEY?.trim();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "Parity/1.0 (https://github.com/kirrumbaua/parity)",
  };

  if (proKey) {
    headers["x-cg-pro-api-key"] = proKey;
    return { baseUrl: "https://pro-api.coingecko.com/api/v3/onchain", headers };
  }
  return { baseUrl: "https://api.geckoterminal.com/api/v2", headers };
}

async function fetchJson<T>(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 12_000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`CoinGecko HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function getPublicTreasury(
  chain: TreasuryChain
): Promise<RawPublicTreasuryResponse> {
  return serverCache.getOrFetch(
    `cg:public_treasury:${chain}`,
    5 * 60_000,
    async () => {
      const { baseUrl, headers } = getCoreConfig();
      return fetchJson<RawPublicTreasuryResponse>(
        `${baseUrl}/companies/public_treasury/${chain}`,
        headers
      );
    }
  );
}

export async function getEntityList(): Promise<RawEntityListItem[]> {
  return serverCache.getOrFetch(
    "cg:entities_list:company",
    15 * 60_000,
    async () => {
      const { baseUrl, headers } = getCoreConfig();
      const raw = await fetchJson<RawEntityListItem[]>(
        `${baseUrl}/entities/list?entity_type=company&per_page=250`,
        headers
      );
      return Array.isArray(raw) ? raw : [];
    }
  );
}

export async function getEntityTransactions(
  entityId: string
): Promise<RawTreasuryTransaction[]> {
  return serverCache.getOrFetch(
    `cg:entity_txs:${entityId}`,
    15 * 60_000,
    async () => {
      const { baseUrl, headers } = getCoreConfig();
      const raw = await fetchJson<{ transactions?: RawTreasuryTransaction[] }>(
        `${baseUrl}/public_treasury/${encodeURIComponent(entityId)}/transaction_history?per_page=100`,
        headers
      );
      return Array.isArray(raw.transactions) ? raw.transactions : [];
    }
  );
}

export async function getSolSpotPrice(): Promise<{
  solPriceUsd: number;
  solChange24hPct: number;
}> {
  return serverCache.getOrFetch("cg:sol_spot", 90_000, async () => {
    const { baseUrl, headers } = getCoreConfig();
    const raw = await fetchJson<
      Record<string, { usd?: number; usd_24h_change?: number }>
    >(
      `${baseUrl}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true`,
      headers
    );
    const sol = raw.solana;
    return {
      solPriceUsd:
        typeof sol?.usd === "number" && Number.isFinite(sol.usd) ? sol.usd : 0,
      solChange24hPct:
        typeof sol?.usd_24h_change === "number" &&
        Number.isFinite(sol.usd_24h_change)
          ? sol.usd_24h_change
          : 0,
    };
  });
}

export async function getSolMarketChart365d(): Promise<HistoricalPricePoint[]> {
  return serverCache.getOrFetch(
    "cg:sol_chart_365d",
    15 * 60_000,
    async () => {
      const { baseUrl, headers } = getCoreConfig();
      const raw = await fetchJson<{ prices?: [number, number][] }>(
        `${baseUrl}/coins/solana/market_chart?vs_currency=usd&days=365&interval=daily`,
        headers
      );
      const prices = Array.isArray(raw.prices) ? raw.prices : [];
      const seenDates = new Set<string>();
      const result: HistoricalPricePoint[] = [];

      for (const [ts, price] of prices) {
        if (
          typeof ts !== "number" ||
          typeof price !== "number" ||
          !Number.isFinite(ts) ||
          !Number.isFinite(price) ||
          price <= 0
        ) {
          continue;
        }
        const dateIso = new Date(ts).toISOString().slice(0, 10);
        if (seenDates.has(dateIso)) continue;
        seenDates.add(dateIso);
        result.push({
          timestampMs: ts,
          dateIso,
          priceUsd: Number(price.toFixed(2)),
        });
      }
      return result;
    }
  );
}

interface RawOnchainPool {
  id: string;
  attributes?: {
    name?: string;
    address?: string;
    reserve_in_usd?: string | number;
    volume_usd?: { h24?: string | number };
  };
  relationships?: {
    dex?: { data?: { id?: string } };
  };
}

export async function getTopSolDexLiquidity(): Promise<{
  topSolDexTvlUsd: number;
  pools: DexPoolSummary[];
}> {
  return serverCache.getOrFetch(
    "cg:onchain_sol_dex_tvl",
    3 * 60_000,
    async () => {
      const { baseUrl, headers } = getOnchainConfig();
      const raw = await fetchJson<{ data?: RawOnchainPool[] }>(
        `${baseUrl}/networks/solana/pools?page=1`,
        headers
      );
      const list = Array.isArray(raw.data) ? raw.data : [];

      const solStablePools: DexPoolSummary[] = [];
      for (const item of list) {
        const name = (item.attributes?.name ?? "").trim();
        const upper = name.toUpperCase();
        const isSolStable =
          /\bSOL\b/.test(upper) &&
          (/\bUSDC\b/.test(upper) || /\bUSDT\b/.test(upper));
        if (!isSolStable) continue;

        const tvlUsd = Number(item.attributes?.reserve_in_usd ?? 0);
        const volume24hUsd = Number(item.attributes?.volume_usd?.h24 ?? 0);
        if (!Number.isFinite(tvlUsd) || tvlUsd <= 0) continue;

        solStablePools.push({
          name,
          dex: item.relationships?.dex?.data?.id ?? "solana-dex",
          tvlUsd,
          volume24hUsd: Number.isFinite(volume24hUsd) ? volume24hUsd : 0,
          address: item.attributes?.address ?? item.id,
        });
      }

      solStablePools.sort((a, b) => b.tvlUsd - a.tvlUsd);
      const topSolDexTvlUsd = solStablePools.reduce(
        (acc, pool) => acc + pool.tvlUsd,
        0
      );

      return {
        topSolDexTvlUsd,
        pools: solStablePools.slice(0, 6),
      };
    }
  );
}
