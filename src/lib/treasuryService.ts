import { serverCache } from "@/lib/cache";
import {
  getActiveCoinGeckoTier,
  getEntityList,
  getEntityTransactions,
  getPublicTreasury,
  getSolMarketChart365d,
  getSolSpotPrice,
  getTopSolDexLiquidity,
} from "@/lib/coingecko";
import { getSolanaSupplyTelemetry } from "@/lib/solanaRpc";
import {
  matchCompaniesToEntities,
  normalizeEntityFilings,
  summarizeChainBenchmark,
} from "@/lib/analytics/parity";
import type {
  TreasuryFiling,
  TreasuryOverviewPayload,
} from "@/lib/analytics/types";

const HISTORICAL_EXITED_ENTITIES: {
  entityId: string;
  name: string;
  symbol: string;
  country: string;
}[] = [
  {
    entityId: "sharps-technology",
    name: "SkyAI Inc. (formerly Sharps Technology)",
    symbol: "SKYA.US",
    country: "US",
  },
  {
    entityId: "remixpoint",
    name: "Remixpoint",
    symbol: "3825.T",
    country: "JP",
  },
];

export interface EntityFilingDetailPayload {
  entityId: string;
  entityName: string;
  symbol: string;
  country: string;
  fetchedAtIso: string;
  filings: TreasuryFiling[];
}

export async function getTreasuryOverview(): Promise<TreasuryOverviewPayload> {
  return serverCache.getOrFetch("parity:overview", 90_000, async () => {
    const [
      solTreasury,
      btcTreasury,
      ethTreasury,
      entities,
      spot,
      supply,
      dexLiquidity,
      priceHistory365d,
    ] = await Promise.all([
      getPublicTreasury("solana"),
      getPublicTreasury("bitcoin"),
      getPublicTreasury("ethereum"),
      getEntityList().catch(() => []),
      getSolSpotPrice(),
      getSolanaSupplyTelemetry(),
      getTopSolDexLiquidity().catch(() => ({
        topSolDexTvlUsd: 0,
        pools: [],
      })),
      getSolMarketChart365d().catch(() => []),
    ]);

    const matchedCompanies = matchCompaniesToEntities(
      solTreasury.companies ?? [],
      entities
    );

    let solPriceUsd = spot.solPriceUsd;
    if (solPriceUsd <= 0 && solTreasury.total_holdings > 0) {
      solPriceUsd = solTreasury.total_value_usd / solTreasury.total_holdings;
    }

    const priorityTargets: {
      entityId: string;
      name: string;
      symbol: string;
    }[] = [];
    const seenIds = new Set<string>();

    const sortedActive = [...matchedCompanies].sort(
      (a, b) => b.total_holdings - a.total_holdings
    );

    // Ensure all active disclosing companies + top holders are preloaded
    for (const company of sortedActive) {
      if (!company.entityId || seenIds.has(company.entityId)) continue;
      if (company.total_holdings > 0 && company.total_entry_value_usd > 0) {
        seenIds.add(company.entityId);
        priorityTargets.push({
          entityId: company.entityId,
          name: company.name,
          symbol: company.symbol,
        });
      }
    }

    for (const company of sortedActive) {
      if (!company.entityId || seenIds.has(company.entityId)) continue;
      seenIds.add(company.entityId);
      priorityTargets.push({
        entityId: company.entityId,
        name: company.name,
        symbol: company.symbol,
      });
      if (priorityTargets.length >= 12) break;
    }

    for (const exited of HISTORICAL_EXITED_ENTITIES) {
      if (seenIds.has(exited.entityId)) continue;
      seenIds.add(exited.entityId);
      priorityTargets.push({
        entityId: exited.entityId,
        name: exited.name,
        symbol: exited.symbol,
      });
    }

    const txResults = await Promise.allSettled(
      priorityTargets.map(async (target) => {
        const rawTxs = await getEntityTransactions(target.entityId);
        return {
          target,
          filings: normalizeEntityFilings(
            target.entityId,
            target.name,
            target.symbol,
            rawTxs,
            "solana"
          ),
        };
      })
    );

    const allFilings: TreasuryFiling[] = [];
    const entityIdsWithFilings: string[] = [];

    for (const res of txResults) {
      if (res.status !== "fulfilled") continue;
      if (res.value.filings.length > 0) {
        entityIdsWithFilings.push(res.value.target.entityId);
        allFilings.push(...res.value.filings);
      }
    }

    allFilings.sort((a, b) => b.dateMs - a.dateMs);

    const benchmarks = [
      summarizeChainBenchmark("solana", solTreasury, solPriceUsd),
      summarizeChainBenchmark("ethereum", ethTreasury),
      summarizeChainBenchmark("bitcoin", btcTreasury),
    ];

    return {
      fetchedAtIso: new Date().toISOString(),
      tier: getActiveCoinGeckoTier(),
      solPriceUsd,
      solChange24hPct: spot.solChange24hPct,
      supply,
      topSolDexTvlUsd: dexLiquidity.topSolDexTvlUsd,
      topSolDexPools: dexLiquidity.pools,
      companies: matchedCompanies,
      benchmarks,
      priceHistory365d,
      timelineFilings: allFilings,
      entityIdsWithFilings,
    };
  });
}

export async function getEntityFilingDetail(
  entityId: string
): Promise<EntityFilingDetailPayload> {
  const [rawTxs, entities, solTreasury] = await Promise.all([
    getEntityTransactions(entityId),
    getEntityList().catch(() => []),
    getPublicTreasury("solana").catch(() => null),
  ]);

  const historicalMatch = HISTORICAL_EXITED_ENTITIES.find(
    (e) => e.entityId === entityId
  );
  const entityMatch = entities.find((e) => e.id === entityId);
  const matchedCompanies = solTreasury
    ? matchCompaniesToEntities(solTreasury.companies ?? [], entities)
    : [];
  const companyMatch = matchedCompanies.find((c) => c.entityId === entityId);

  const entityName =
    historicalMatch?.name ??
    companyMatch?.name ??
    entityMatch?.name ??
    entityId
      .split("-")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
      .join(" ");
  const symbol =
    historicalMatch?.symbol ??
    companyMatch?.symbol ??
    entityMatch?.symbol ??
    "--";
  const country =
    historicalMatch?.country ??
    companyMatch?.country ??
    entityMatch?.country ??
    "--";

  const filings = normalizeEntityFilings(
    entityId,
    entityName,
    symbol,
    rawTxs,
    "solana"
  );

  return {
    entityId,
    entityName,
    symbol,
    country,
    fetchedAtIso: new Date().toISOString(),
    filings,
  };
}
