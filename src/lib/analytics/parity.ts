import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import type {
  AnalyzedCompany,
  ChainBenchmark,
  DexPoolSummary,
  ParitySnapshot,
  ParityStatus,
  RawEntityListItem,
  RawOnchainPool,
  RawPublicTreasuryResponse,
  RawTreasuryCompany,
  RawTreasuryTransaction,
  TreasuryChain,
  TreasuryFiling,
} from "@/lib/analytics/types";

const CHAIN_META: Record<
  TreasuryChain,
  { label: string; ticker: "SOL" | "BTC" | "ETH" }
> = {
  solana: { label: "Solana", ticker: "SOL" },
  bitcoin: { label: "Bitcoin", ticker: "BTC" },
  ethereum: { label: "Ethereum", ticker: "ETH" },
};

function safeNonNegative(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return value;
}

function normalizeLookupKey(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function sanitizeSourceUrl(
  url: string | null | undefined
): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractSourceHost(url: string | null): string | null {
  if (!url) return null;
  try {
    const host = new URL(url).hostname.replace(/^www\./i, "");
    return host || null;
  } catch {
    return null;
  }
}

export function computeDexOverhang(
  companyValueUsd: number,
  topSolDexTvlUsd: number
): number | null {
  if (
    typeof companyValueUsd !== "number" ||
    typeof topSolDexTvlUsd !== "number" ||
    !Number.isFinite(companyValueUsd) ||
    !Number.isFinite(topSolDexTvlUsd) ||
    companyValueUsd < 0 ||
    topSolDexTvlUsd <= 0
  ) {
    return null;
  }
  return companyValueUsd / topSolDexTvlUsd;
}

export function matchCompaniesToEntities(
  companies: RawTreasuryCompany[],
  entities: RawEntityListItem[]
): RawTreasuryCompany[] {
  const bySymbol = new Map<string, string>();
  const byName = new Map<string, string>();

  for (const entity of entities) {
    if (!entity.id) continue;
    const sym = (entity.symbol ?? "").trim().toLowerCase();
    if (sym && !bySymbol.has(sym)) {
      bySymbol.set(sym, entity.id);
    }
    const normName = normalizeLookupKey(entity.name);
    if (normName && !byName.has(normName)) {
      byName.set(normName, entity.id);
    }
  }

  return companies.map((company) => {
    if (company.entityId) return company;
    const symKey = (company.symbol ?? "").trim().toLowerCase();
    const nameKey = normalizeLookupKey(company.name);
    const matched =
      (symKey ? bySymbol.get(symKey) : undefined) ??
      (nameKey ? byName.get(nameKey) : undefined) ??
      null;
    return {
      ...company,
      entityId: matched,
    };
  });
}

export function normalizeEntityFilings(
  entityId: string,
  entityName: string,
  symbol: string,
  rawTxs: RawTreasuryTransaction[],
  coinFilter = "solana"
): TreasuryFiling[] {
  const targetCoin = coinFilter.trim().toLowerCase();
  const seen = new Set<string>();
  const normalized: TreasuryFiling[] = [];

  for (const tx of rawTxs) {
    if ((tx.coin_id ?? "").trim().toLowerCase() !== targetCoin) continue;
    if (
      typeof tx.date !== "number" ||
      !Number.isFinite(tx.date) ||
      tx.date <= 0
    ) {
      continue;
    }

    const rawType = (tx.type ?? "").trim().toLowerCase();
    const type: "buy" | "sell" = rawType === "sell" ? "sell" : "buy";
    const absChangeSol = Math.abs(
      Number.isFinite(tx.holding_net_change) ? tx.holding_net_change : 0
    );
    const holdingNetChange = type === "sell" ? -absChangeSol : absChangeSol;
    const holdingBalanceAfter = safeNonNegative(tx.holding_balance);
    const transactionValueUsd =
      typeof tx.transaction_value_usd === "number" &&
      Number.isFinite(tx.transaction_value_usd) &&
      tx.transaction_value_usd > 0
        ? tx.transaction_value_usd
        : null;
    const averageEntryValueUsd =
      typeof tx.average_entry_value_usd === "number" &&
      Number.isFinite(tx.average_entry_value_usd) &&
      tx.average_entry_value_usd > 0
        ? tx.average_entry_value_usd
        : null;
    const impliedPriceUsd =
      transactionValueUsd !== null && absChangeSol > 0
        ? transactionValueUsd / absChangeSol
        : averageEntryValueUsd;
    const sourceUrl = sanitizeSourceUrl(tx.source_url);
    const sourceHost = extractSourceHost(sourceUrl);
    const isFullExit = type === "sell" && holdingBalanceAfter === 0;

    const dedupeKey = [
      entityId,
      tx.date,
      type,
      Math.round(absChangeSol),
      sourceUrl ?? "",
    ].join("|");
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    normalized.push({
      id: `${entityId}-${tx.date}-${type}-${Math.round(absChangeSol)}`,
      entityId,
      entityName,
      symbol,
      dateMs: tx.date,
      dateIso: new Date(tx.date).toISOString().slice(0, 10),
      coinId: targetCoin,
      type,
      holdingNetChange,
      absChangeSol,
      transactionValueUsd,
      impliedPriceUsd,
      holdingBalanceAfter,
      averageEntryValueUsd,
      sourceUrl,
      sourceHost,
      isFullExit,
    });
  }

  return normalized.sort((a, b) => {
    if (b.dateMs !== a.dateMs) return b.dateMs - a.dateMs;
    return b.absChangeSol - a.absChangeSol;
  });
}

export function analyzeCompany(
  company: RawTreasuryCompany,
  simulatedSolUsd: number,
  circulatingSupplySol: number,
  topSolDexTvlUsd: number
): AnalyzedCompany {
  const safePrice = safeNonNegative(simulatedSolUsd);
  const holdings = safeNonNegative(company.total_holdings);
  const rawEntry = safeNonNegative(company.total_entry_value_usd);
  const isExited = holdings === 0;
  const hasDisclosedBasis = holdings > 0 && rawEntry > 0;
  const entryValueUsd = hasDisclosedBasis ? rawEntry : null;
  const historicalEntryValueUsd = isExited && rawEntry > 0 ? rawEntry : null;
  const breakEvenUsd = hasDisclosedBasis ? rawEntry / holdings : null;
  const simulatedValueUsd = holdings * safePrice;

  const pctOfLiveSupply =
    circulatingSupplySol > 0 && Number.isFinite(circulatingSupplySol)
      ? (holdings / circulatingSupplySol) * 100
      : 0;

  let unrealizedPnlUsd: number | null = null;
  let unrealizedPnlPct: number | null = null;
  let parityRatio: number | null = null;
  let distanceToParityUsd: number | null = null;
  let multiplierToParity: number | null = null;
  let status: ParityStatus = isExited ? "exited" : "undisclosed";

  if (hasDisclosedBasis && entryValueUsd !== null && breakEvenUsd !== null) {
    unrealizedPnlUsd = simulatedValueUsd - entryValueUsd;
    unrealizedPnlPct = (unrealizedPnlUsd / entryValueUsd) * 100;
    parityRatio = breakEvenUsd > 0 ? safePrice / breakEvenUsd : null;
    distanceToParityUsd = safePrice - breakEvenUsd;
    multiplierToParity = safePrice > 0 ? breakEvenUsd / safePrice : null;
    status = safePrice >= breakEvenUsd ? "above_parity" : "below_parity";
  }

  return {
    name: company.name,
    symbol: company.symbol,
    country: company.country || "--",
    entityId: company.entityId ?? null,
    totalHoldings: holdings,
    pctOfLiveSupply,
    reportedPctOfSupply: safeNonNegative(company.percentage_of_total_supply),
    entryValueUsd,
    historicalEntryValueUsd,
    hasDisclosedBasis,
    breakEvenUsd,
    simulatedValueUsd,
    unrealizedPnlUsd,
    unrealizedPnlPct,
    parityRatio,
    distanceToParityUsd,
    multiplierToParity,
    status,
    dexOverhangRatio: isExited
      ? null
      : computeDexOverhang(simulatedValueUsd, topSolDexTvlUsd),
  };
}

export function simulateParity(
  companies: RawTreasuryCompany[],
  simulatedSolUsd: number,
  circulatingSupplySol: number,
  topSolDexTvlUsd: number
): ParitySnapshot {
  const safePrice = safeNonNegative(simulatedSolUsd);
  const safeSupply = safeNonNegative(circulatingSupplySol);
  const safeDexTvl = safeNonNegative(topSolDexTvlUsd);

  const analyzed = companies
    .map((c) => analyzeCompany(c, safePrice, safeSupply, safeDexTvl))
    .sort((a, b) => b.totalHoldings - a.totalHoldings);

  const disclosedCompanies = analyzed
    .filter((c) => c.hasDisclosedBasis)
    .sort((a, b) => (b.breakEvenUsd ?? 0) - (a.breakEvenUsd ?? 0));

  let totalHoldingsSol = 0;
  let totalSimulatedValueUsd = 0;
  let disclosedHoldingsSol = 0;
  let disclosedEntryValueUsd = 0;
  let disclosedSimulatedValueUsd = 0;
  let belowParityCount = 0;
  let aboveParityCount = 0;
  let exitedCount = 0;
  let undisclosedCount = 0;
  let maxBreakEvenUsd: number | null = null;

  for (const company of analyzed) {
    totalHoldingsSol += company.totalHoldings;
    totalSimulatedValueUsd += company.simulatedValueUsd;
    if (company.status === "exited") {
      exitedCount += 1;
    } else if (company.status === "undisclosed") {
      undisclosedCount += 1;
    }
    if (company.hasDisclosedBasis && company.entryValueUsd !== null) {
      disclosedHoldingsSol += company.totalHoldings;
      disclosedEntryValueUsd += company.entryValueUsd;
      disclosedSimulatedValueUsd += company.simulatedValueUsd;
      if (company.status === "below_parity") belowParityCount += 1;
      if (company.status === "above_parity") aboveParityCount += 1;
      if (
        company.breakEvenUsd !== null &&
        (maxBreakEvenUsd === null || company.breakEvenUsd > maxBreakEvenUsd)
      ) {
        maxBreakEvenUsd = company.breakEvenUsd;
      }
    }
  }

  const pctOfLiveSupply =
    safeSupply > 0 ? (totalHoldingsSol / safeSupply) * 100 : 0;
  const disclosedUnrealizedPnlUsd =
    disclosedSimulatedValueUsd - disclosedEntryValueUsd;
  const disclosedUnrealizedPnlPct =
    disclosedEntryValueUsd > 0
      ? (disclosedUnrealizedPnlUsd / disclosedEntryValueUsd) * 100
      : 0;
  const weightedBreakEvenUsd =
    disclosedHoldingsSol > 0
      ? disclosedEntryValueUsd / disclosedHoldingsSol
      : null;
  const weightedParityRatio =
    weightedBreakEvenUsd !== null && weightedBreakEvenUsd > 0
      ? safePrice / weightedBreakEvenUsd
      : null;
  const multiplierToWeightedParity =
    weightedBreakEvenUsd !== null && safePrice > 0
      ? weightedBreakEvenUsd / safePrice
      : null;

  return {
    simulatedSolPriceUsd: safePrice,
    circulatingSupplySol: safeSupply,
    topSolDexTvlUsd: safeDexTvl,
    totalCompanies: analyzed.length,
    activeCompaniesCount: analyzed.length - exitedCount,
    exitedCount,
    disclosedCount: disclosedCompanies.length,
    undisclosedCount,
    belowParityCount,
    aboveParityCount,
    totalHoldingsSol,
    totalSimulatedValueUsd,
    pctOfLiveSupply,
    disclosedHoldingsSol,
    disclosedEntryValueUsd,
    disclosedSimulatedValueUsd,
    disclosedUnrealizedPnlUsd,
    disclosedUnrealizedPnlPct,
    weightedBreakEvenUsd,
    weightedParityRatio,
    multiplierToWeightedParity,
    maxBreakEvenUsd,
    aggregateDexOverhangRatio: computeDexOverhang(
      totalSimulatedValueUsd,
      safeDexTvl
    ),
    companies: analyzed,
    disclosedCompanies,
  };
}

export function summarizeChainBenchmark(
  chain: TreasuryChain,
  raw: RawPublicTreasuryResponse,
  liveSpotUsd?: number
): ChainBenchmark {
  const meta = CHAIN_META[chain];
  const companies = raw.companies ?? [];
  const hasLiveSpot =
    typeof liveSpotUsd === "number" &&
    Number.isFinite(liveSpotUsd) &&
    liveSpotUsd > 0;

  let disclosedCompanies = 0;
  let underwaterCompanies = 0;
  let disclosedEntryValueUsd = 0;
  let disclosedCurrentValueUsd = 0;

  for (const company of companies) {
    const entry = safeNonNegative(company.total_entry_value_usd);
    const holdings = safeNonNegative(company.total_holdings);
    const current = hasLiveSpot
      ? holdings * liveSpotUsd
      : safeNonNegative(company.total_current_value_usd);
    if (entry > 0 && holdings > 0) {
      disclosedCompanies += 1;
      disclosedEntryValueUsd += entry;
      disclosedCurrentValueUsd += current;
      if (current < entry) {
        underwaterCompanies += 1;
      }
    }
  }

  const pctDisclosedUnderwater =
    disclosedCompanies > 0
      ? (underwaterCompanies / disclosedCompanies) * 100
      : 0;
  const disclosedDrawdownUsd =
    disclosedCurrentValueUsd - disclosedEntryValueUsd;
  const disclosedDrawdownPct =
    disclosedEntryValueUsd > 0
      ? (disclosedDrawdownUsd / disclosedEntryValueUsd) * 100
      : 0;

  return {
    chain,
    label: meta.label,
    ticker: meta.ticker,
    totalCompanies: companies.length,
    disclosedCompanies,
    underwaterCompanies,
    pctDisclosedUnderwater,
    totalHoldings: safeNonNegative(raw.total_holdings),
    totalCurrentValueUsd: safeNonNegative(raw.total_value_usd),
    pctOfSupplyHeld: safeNonNegative(raw.market_cap_dominance),
    disclosedEntryValueUsd,
    disclosedCurrentValueUsd,
    disclosedDrawdownUsd,
    disclosedDrawdownPct,
  };
}

export function buildHeadline(
  snapshot: ParitySnapshot,
  spotPriceUsd: number
): string {
  const isAtSpot = Math.abs(snapshot.simulatedSolPriceUsd - spotPriceUsd) < 0.5;
  const holderCount = snapshot.activeCompaniesCount;

  const prefix = isAtSpot
    ? `${holderCount} public companies hold ${fmtSol(snapshot.totalHoldingsSol, { compact: true })} (${fmtCompactUsd(snapshot.totalSimulatedValueUsd)}).`
    : `At ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} SOL, ${holderCount} public treasuries are worth ${fmtCompactUsd(snapshot.totalSimulatedValueUsd)}.`;

  if (snapshot.disclosedCount === 0) {
    return `${prefix} Cost basis is currently undisclosed across tracked firms.`;
  }

  if (snapshot.belowParityCount === snapshot.disclosedCount) {
    return `${prefix} All ${snapshot.disclosedCount} active disclosing firms trade below parity at ${fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, { signed: true })} (${fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })}).`;
  }

  if (snapshot.belowParityCount === 0) {
    return `${prefix} All ${snapshot.disclosedCount} active disclosing firms clear break-even parity at ${fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, { signed: true })} (${fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })}).`;
  }

  return `${prefix} ${snapshot.aboveParityCount} of ${snapshot.disclosedCount} active disclosing firms clear parity; net P&L is ${fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, { signed: true })} (${fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })}).`;
}

export function buildXThreadCopy(
  snapshot: ParitySnapshot,
  benchmarks: ChainBenchmark[],
  liveUrl: string
): string[] {
  const solBench = benchmarks.find((b) => b.chain === "solana");
  const btcBench = benchmarks.find((b) => b.chain === "bitcoin");
  const ethBench = benchmarks.find((b) => b.chain === "ethereum");

  const highest = snapshot.disclosedCompanies[0];
  const highestNote =
    highest && highest.breakEvenUsd !== null
      ? `${highest.name} (${highest.symbol}) sits highest at ${fmtExactUsd(highest.breakEvenUsd)} break-even.`
      : `Weighted break-even across active disclosing firms is ${fmtExactUsd(snapshot.weightedBreakEvenUsd)}.`;

  const tweet1 = `1/ ${snapshot.activeCompaniesCount} active public companies hold ${fmtSol(snapshot.totalHoldingsSol, { compact: true })} (${fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })} of circulating supply). Across ${snapshot.disclosedCount} active disclosing firms at ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} SOL, unrealized P&L is ${fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, { signed: true })} (${fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })}).`;

  const crossChainLine =
    solBench && btcBench && ethBench
      ? `Cross-chain active drawdown: SOL ${fmtPct(solBench.disclosedDrawdownPct, { signed: true })} vs ETH ${fmtPct(ethBench.disclosedDrawdownPct, { signed: true })} vs BTC ${fmtPct(btcBench.disclosedDrawdownPct, { signed: true })}.`
      : `Weighted SOL treasury break-even sits at ${fmtExactUsd(snapshot.weightedBreakEvenUsd)}.`;

  const excludedNote =
    snapshot.exitedCount > 0
      ? `${snapshot.undisclosedCount} undisclosed and ${snapshot.exitedCount} exited (0 SOL) firms are excluded from active P&L.`
      : `${snapshot.undisclosedCount} undisclosed firms are excluded from active P&L.`;

  const tweet2 = `2/ ${highestNote} ${crossChainLine} ${excludedNote}`;

  const tweet3 = `3/ Inspect every public Solana treasury's break-even parity, live Solana RPC supply share, DEX exit overhang, and SEC/IR filings on Parity (Data provided by CoinGecko): ${liveUrl}`;

  return [tweet1, tweet2, tweet3].map((t) => t.replace(/[\u2013\u2014]/g, " - "));
}

export function selectSolStablePools(rawPools: RawOnchainPool[]): {
  topSolDexTvlUsd: number;
  pools: DexPoolSummary[];
} {
  const seenAddresses = new Set<string>();
  const solStablePools: DexPoolSummary[] = [];

  for (const item of rawPools) {
    const name = (item.attributes?.name ?? "").trim();
    const upper = name.toUpperCase();
    const isSolStable =
      /\bSOL\b/.test(upper) &&
      (/\bUSDC\b/.test(upper) || /\bUSDT\b/.test(upper));
    if (!isSolStable) continue;

    const address = (item.attributes?.address ?? item.id ?? "").trim();
    if (!address || seenAddresses.has(address)) continue;

    const tvlUsd = Number(item.attributes?.reserve_in_usd ?? 0);
    const volume24hUsd = Number(item.attributes?.volume_usd?.h24 ?? 0);
    // Require live 24h volume to exclude zero-volume phantom reserve pools
    if (
      !Number.isFinite(tvlUsd) ||
      tvlUsd <= 0 ||
      !Number.isFinite(volume24hUsd) ||
      volume24hUsd <= 0
    ) {
      continue;
    }

    seenAddresses.add(address);
    solStablePools.push({
      name,
      dex: item.relationships?.dex?.data?.id ?? "solana-dex",
      tvlUsd,
      volume24hUsd,
      address,
    });
  }

  solStablePools.sort((a, b) => b.tvlUsd - a.tvlUsd);
  const topPools = solStablePools.slice(0, 6);
  const topSolDexTvlUsd = topPools.reduce((acc, pool) => acc + pool.tvlUsd, 0);

  return {
    topSolDexTvlUsd,
    pools: topPools,
  };
}

export function summarizeFilingFlows(filings: TreasuryFiling[]): {
  totalBoughtSol: number;
  totalSoldSol: number;
  netFlowSol: number;
  buyCount: number;
  sellCount: number;
} {
  let totalBoughtSol = 0;
  let totalSoldSol = 0;
  let buyCount = 0;
  let sellCount = 0;

  for (const f of filings) {
    if (f.type === "sell") {
      sellCount += 1;
      totalSoldSol += Math.abs(f.holdingNetChange);
    } else {
      buyCount += 1;
      totalBoughtSol += Math.abs(f.holdingNetChange);
    }
  }

  return {
    totalBoughtSol,
    totalSoldSol,
    netFlowSol: totalBoughtSol - totalSoldSol,
    buyCount,
    sellCount,
  };
}

export interface ProportionalColumnLayout {
  company: AnalyzedCompany;
  x: number;
  width: number;
  sharePct: number;
}

export function computeProportionalColumns(
  companies: AnalyzedCompany[],
  totalWidth: number,
  gap: number,
  mode: "weighted" | "equal",
  minColWidth = 54
): ProportionalColumnLayout[] {
  if (companies.length === 0 || totalWidth <= 0) return [];

  const ordered =
    mode === "weighted"
      ? [...companies].sort((a, b) => b.totalHoldings - a.totalHoldings)
      : [...companies].sort(
          (a, b) => (b.breakEvenUsd ?? 0) - (a.breakEvenUsd ?? 0)
        );

  const n = ordered.length;
  const totalGaps = Math.max(0, n - 1) * Math.max(0, gap);
  const usableWidth = Math.max(n * 8, totalWidth - totalGaps);
  const totalSol = ordered.reduce(
    (acc, c) => acc + Math.max(0, c.totalHoldings),
    0
  );

  const widths: number[] = [];
  if (mode === "equal" || totalSol <= 0) {
    const w = usableWidth / n;
    for (let i = 0; i < n; i++) widths.push(w);
  } else {
    const safeMin = Math.min(minColWidth, (usableWidth / n) * 0.72);
    const baseSum = safeMin * n;
    const distributable = Math.max(0, usableWidth - baseSum);
    for (const c of ordered) {
      const share = Math.max(0, c.totalHoldings) / totalSol;
      widths.push(safeMin + distributable * share);
    }
  }

  let cursorX = 0;
  return ordered.map((company, idx) => {
    const width = widths[idx];
    const x = cursorX;
    cursorX += width + Math.max(0, gap);
    return {
      company,
      x,
      width,
      sharePct: totalSol > 0 ? (company.totalHoldings / totalSol) * 100 : 100 / n,
    };
  });
}
