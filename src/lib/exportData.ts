import type { ParitySnapshot } from "@/lib/analytics/types";

export const SOL_SCENARIO_MIN = 20;
export const SOL_SCENARIO_MAX = 280;

export function parseSolQueryParam(
  raw: string | string[] | null | undefined
): number | null {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first !== "string") return null;
  const cleaned = first.trim().replace(/^\$/, "");
  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return null;
  const clamped = Math.min(
    SOL_SCENARIO_MAX,
    Math.max(SOL_SCENARIO_MIN, parsed)
  );
  return Number(clamped.toFixed(2));
}

export function formatSolParamValue(priceUsd: number): string {
  const clamped = Math.min(
    SOL_SCENARIO_MAX,
    Math.max(SOL_SCENARIO_MIN, Number(priceUsd.toFixed(2)))
  );
  return Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(2);
}

export function buildShareScenarioUrl(
  origin: string,
  simulatedPriceUsd: number,
  spotPriceUsd: number
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  if (Math.abs(simulatedPriceUsd - spotPriceUsd) < 0.5) {
    return cleanOrigin;
  }
  return `${cleanOrigin}/?sol=${formatSolParamValue(simulatedPriceUsd)}`;
}

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function fixedOrEmpty(value: number | null | undefined, digits: number): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  return value.toFixed(digits);
}

export function buildTreasuryCsv(
  snapshot: ParitySnapshot,
  spotPriceUsd: number
): string {
  const header = [
    "Company",
    "Symbol",
    "Country",
    "Status",
    "Holdings_SOL",
    "Pct_Live_Supply",
    "Entry_Value_USD",
    "Break_Even_USD",
    "Spot_SOL_USD",
    "Simulated_SOL_USD",
    "Parity_Ratio",
    "Simulated_Value_USD",
    "Unrealized_PnL_USD",
    "Unrealized_PnL_Pct",
    "DEX_Overhang_X",
  ].join(",");

  const rows = snapshot.companies.map((c) =>
    [
      csvCell(c.name),
      csvCell(c.symbol),
      csvCell(c.country),
      csvCell(c.status),
      csvCell(fixedOrEmpty(c.totalHoldings, 2)),
      csvCell(fixedOrEmpty(c.pctOfLiveSupply, 4)),
      csvCell(fixedOrEmpty(c.entryValueUsd, 2)),
      csvCell(fixedOrEmpty(c.breakEvenUsd, 2)),
      csvCell(fixedOrEmpty(spotPriceUsd, 2)),
      csvCell(fixedOrEmpty(snapshot.simulatedSolPriceUsd, 2)),
      csvCell(fixedOrEmpty(c.parityRatio, 4)),
      csvCell(fixedOrEmpty(c.simulatedValueUsd, 2)),
      csvCell(fixedOrEmpty(c.unrealizedPnlUsd, 2)),
      csvCell(fixedOrEmpty(c.unrealizedPnlPct, 2)),
      csvCell(fixedOrEmpty(c.dexOverhangRatio, 2)),
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

export function buildTreasuryJson(
  snapshot: ParitySnapshot,
  spotPriceUsd: number,
  generatedAtIso = new Date().toISOString()
): string {
  const payload = {
    source: "Data provided by CoinGecko (https://www.coingecko.com/en/api) and Solana Mainnet RPC",
    generatedAt: generatedAtIso,
    spotSolPriceUsd: Number(spotPriceUsd.toFixed(2)),
    simulatedSolPriceUsd: Number(snapshot.simulatedSolPriceUsd.toFixed(2)),
    summary: {
      totalCompanies: snapshot.totalCompanies,
      activeCompaniesCount: snapshot.activeCompaniesCount,
      disclosedCount: snapshot.disclosedCount,
      undisclosedCount: snapshot.undisclosedCount,
      exitedCount: snapshot.exitedCount,
      aboveParityCount: snapshot.aboveParityCount,
      belowParityCount: snapshot.belowParityCount,
      totalHoldingsSol: Number(snapshot.totalHoldingsSol.toFixed(2)),
      circulatingSupplySol: Number(snapshot.circulatingSupplySol.toFixed(2)),
      pctOfLiveSupply: Number(snapshot.pctOfLiveSupply.toFixed(4)),
      totalSimulatedValueUsd: Number(snapshot.totalSimulatedValueUsd.toFixed(2)),
      weightedBreakEvenUsd:
        snapshot.weightedBreakEvenUsd !== null
          ? Number(snapshot.weightedBreakEvenUsd.toFixed(2))
          : null,
      weightedParityRatio:
        snapshot.weightedParityRatio !== null
          ? Number(snapshot.weightedParityRatio.toFixed(4))
          : null,
      disclosedUnrealizedPnlUsd: Number(
        snapshot.disclosedUnrealizedPnlUsd.toFixed(2)
      ),
      disclosedUnrealizedPnlPct: Number(
        snapshot.disclosedUnrealizedPnlPct.toFixed(2)
      ),
      topSolDexTvlUsd: Number(snapshot.topSolDexTvlUsd.toFixed(2)),
      aggregateDexOverhangRatio:
        snapshot.aggregateDexOverhangRatio !== null
          ? Number(snapshot.aggregateDexOverhangRatio.toFixed(2))
          : null,
    },
    companies: snapshot.companies.map((c) => ({
      name: c.name,
      symbol: c.symbol,
      country: c.country,
      entityId: c.entityId,
      status: c.status,
      holdingsSol: Number(c.totalHoldings.toFixed(2)),
      pctOfLiveSupply: Number(c.pctOfLiveSupply.toFixed(4)),
      entryValueUsd:
        c.entryValueUsd !== null ? Number(c.entryValueUsd.toFixed(2)) : null,
      breakEvenUsd:
        c.breakEvenUsd !== null ? Number(c.breakEvenUsd.toFixed(2)) : null,
      parityRatio:
        c.parityRatio !== null ? Number(c.parityRatio.toFixed(4)) : null,
      simulatedValueUsd: Number(c.simulatedValueUsd.toFixed(2)),
      unrealizedPnlUsd:
        c.unrealizedPnlUsd !== null
          ? Number(c.unrealizedPnlUsd.toFixed(2))
          : null,
      unrealizedPnlPct:
        c.unrealizedPnlPct !== null
          ? Number(c.unrealizedPnlPct.toFixed(2))
          : null,
      dexOverhangRatio:
        c.dexOverhangRatio !== null
          ? Number(c.dexOverhangRatio.toFixed(2))
          : null,
    })),
  };

  return JSON.stringify(payload, null, 2);
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
