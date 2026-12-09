import { describe, expect, it } from "vitest";
import { simulateParity } from "@/lib/analytics/parity";
import type { RawTreasuryCompany } from "@/lib/analytics/types";
import {
  buildShareScenarioUrl,
  buildTreasuryCsv,
  buildTreasuryJson,
  formatSolParamValue,
  parseSolQueryParam,
} from "@/lib/exportData";

const SAMPLE_COMPANIES: RawTreasuryCompany[] = [
  {
    name: 'Solana Company, "Inc."',
    symbol: "HSDT.US",
    country: "US",
    total_holdings: 2_300_000,
    total_entry_value_usd: 517_500_000,
    total_current_value_usd: 150_000_000,
    percentage_of_total_supply: 0.39,
    entityId: "solana-company",
  },
  {
    name: "Upexi",
    symbol: "UPXI.US",
    country: "US",
    total_holdings: 1_000_000,
    total_entry_value_usd: 150_000_000,
    total_current_value_usd: 65_000_000,
    percentage_of_total_supply: 0.17,
    entityId: "upexi",
  },
  {
    name: "Undisclosed Corp",
    symbol: "UND.US",
    country: "CA",
    total_holdings: 250_000,
    total_entry_value_usd: 0,
    total_current_value_usd: 16_250_000,
    percentage_of_total_supply: 0.04,
    entityId: null,
  },
  {
    name: "SkyAI Inc.",
    symbol: "SKYA.US",
    country: "US",
    total_holdings: 0,
    total_entry_value_usd: 400_000_000,
    total_current_value_usd: 0,
    percentage_of_total_supply: 0,
    entityId: "sharps-technology",
  },
];

describe("shareable scenario URLs and CSV/JSON exporters", () => {
  it("parses and clamps ?sol= query values safely", () => {
    expect(parseSolQueryParam("180")).toBe(180);
    expect(parseSolQueryParam("$180.5")).toBe(180.5);
    expect(parseSolQueryParam(["142", "99"])).toBe(142);
    expect(parseSolQueryParam("5")).toBe(20);
    expect(parseSolQueryParam("999")).toBe(280);
    expect(parseSolQueryParam("")).toBeNull();
    expect(parseSolQueryParam("abc")).toBeNull();
    expect(parseSolQueryParam("-50")).toBeNull();
    expect(parseSolQueryParam(undefined)).toBeNull();
  });

  it("builds clean shareable URLs that omit ?sol when at spot", () => {
    expect(buildShareScenarioUrl("https://parity-liard.vercel.app/", 65.2, 65)).toBe(
      "https://parity-liard.vercel.app"
    );
    expect(buildShareScenarioUrl("https://parity-liard.vercel.app/", 180, 65)).toBe(
      "https://parity-liard.vercel.app/?sol=180"
    );
    expect(formatSolParamValue(180.25)).toBe("180.25");
  });

  it("exports RFC-4180 escaped CSV with accurate scenario columns", () => {
    const snapshot = simulateParity(
      SAMPLE_COMPANIES,
      180,
      593_000_000,
      20_000_000
    );
    const csv = buildTreasuryCsv(snapshot, 65);
    const lines = csv.split("\n");
    expect(lines.length).toBe(5);
    expect(lines[0]).toContain("Company,Symbol,Country,Status,Holdings_SOL");
    // Escapes commas and quotes inside company name
    expect(lines[1]).toContain('"Solana Company, ""Inc."""');
    expect(lines[1]).toContain(",below_parity,");
    expect(lines[2]).toContain("Upexi,UPXI.US,US,above_parity,");
    expect(lines[4]).toContain("SkyAI Inc.,SKYA.US,US,exited,0.00,");
  });

  it("exports structured JSON with CoinGecko attribution and simulated metrics", () => {
    const snapshot = simulateParity(
      SAMPLE_COMPANIES,
      180,
      593_000_000,
      20_000_000
    );
    const raw = buildTreasuryJson(snapshot, 65, "2026-12-07T10:00:00.000Z");
    const parsed = JSON.parse(raw) as {
      source: string;
      spotSolPriceUsd: number;
      simulatedSolPriceUsd: number;
      summary: { aboveParityCount: number; belowParityCount: number };
      companies: Array<{ symbol: string; status: string; breakEvenUsd: number | null }>;
    };

    expect(parsed.source).toContain("Data provided by CoinGecko");
    expect(parsed.spotSolPriceUsd).toBe(65);
    expect(parsed.simulatedSolPriceUsd).toBe(180);
    expect(parsed.summary.aboveParityCount).toBe(1);
    expect(parsed.summary.belowParityCount).toBe(1);
    expect(parsed.companies).toHaveLength(4);
    expect(parsed.companies.find((c) => c.symbol === "UND.US")?.breakEvenUsd).toBeNull();
  });
});
