import { describe, expect, it } from "vitest";
import {
  analyzeCompany,
  buildHeadline,
  buildXThreadCopy,
  computeDexOverhang,
  computeProportionalColumns,
  matchCompaniesToEntities,
  normalizeEntityFilings,
  sanitizeSourceUrl,
  simulateParity,
  summarizeChainBenchmark,
} from "@/lib/analytics/parity";
import {
  fmtCompactUsd,
  fmtDateShort,
  fmtExactUsd,
  fmtMultiple,
  fmtParityRatio,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import type {
  RawEntityListItem,
  RawPublicTreasuryResponse,
  RawTreasuryCompany,
  RawTreasuryTransaction,
} from "@/lib/analytics/types";

const SAMPLE_COMPANIES: RawTreasuryCompany[] = [
  {
    name: "Forward Industries",
    symbol: "FWDI.US",
    country: "US",
    total_holdings: 8_730_000,
    total_entry_value_usd: 0, // undisclosed
    total_current_value_usd: 480_150_000,
    percentage_of_total_supply: 1.45,
    entityId: "forward-industries",
  },
  {
    name: "Solana Company",
    symbol: "HSDT.US",
    country: "US",
    total_holdings: 2_300_000,
    total_entry_value_usd: 517_500_000, // $225 break-even
    total_current_value_usd: 126_500_000,
    percentage_of_total_supply: 0.39,
    entityId: "solana-company",
  },
  {
    name: "Upexi",
    symbol: "UPXI.US",
    country: "US",
    total_holdings: 2_000_000,
    total_entry_value_usd: 260_000_000, // $130 break-even
    total_current_value_usd: 110_000_000,
    percentage_of_total_supply: 0.34,
    entityId: "upexi",
  },
  {
    name: "SOL Strategies",
    symbol: "STKE.US",
    country: "CA",
    total_holdings: 500_000,
    total_entry_value_usd: 50_000_000, // $100 break-even
    total_current_value_usd: 27_500_000,
    percentage_of_total_supply: 0.08,
    entityId: "sol-strategies",
  },
  {
    name: "SkyAI Inc.",
    symbol: "SKYA.US",
    country: "US",
    total_holdings: 0, // exited to 0 SOL!
    total_entry_value_usd: 403_100_000, // historical basis must NOT inflate active P&L
    total_current_value_usd: 0,
    percentage_of_total_supply: 0,
    entityId: "sharps-technology",
  },
];

describe("parity analytics math", () => {
  it("excludes undisclosed (0 entry) and exited (0 holdings) firms from active P&L denominators", () => {
    const snap = simulateParity(SAMPLE_COMPANIES, 55, 593_060_000, 20_000_000);

    expect(snap.totalCompanies).toBe(5);
    expect(snap.activeCompaniesCount).toBe(4);
    expect(snap.exitedCount).toBe(1);
    expect(snap.undisclosedCount).toBe(1);
    expect(snap.disclosedCount).toBe(3);

    // Only Solana Company ($517.5M) + Upexi ($260M) + SOL Strategies ($50M) = $827.5M
    expect(snap.disclosedEntryValueUsd).toBe(827_500_000);
    expect(snap.disclosedHoldingsSol).toBe(4_800_000);
    expect(snap.weightedBreakEvenUsd).toBeCloseTo(827_500_000 / 4_800_000, 4);

    // Undisclosed firm status & nulls
    const fwdi = snap.companies.find((c) => c.symbol === "FWDI.US");
    expect(fwdi?.status).toBe("undisclosed");
    expect(fwdi?.hasDisclosedBasis).toBe(false);
    expect(fwdi?.breakEvenUsd).toBeNull();
    expect(fwdi?.unrealizedPnlUsd).toBeNull();
    expect(fwdi?.parityRatio).toBeNull();

    // Exited firm status & historical basis preserved without polluting active P&L
    const skya = snap.companies.find((c) => c.symbol === "SKYA.US");
    expect(skya?.status).toBe("exited");
    expect(skya?.hasDisclosedBasis).toBe(false);
    expect(skya?.entryValueUsd).toBeNull();
    expect(skya?.historicalEntryValueUsd).toBe(403_100_000);
    expect(skya?.unrealizedPnlUsd).toBeNull();
    expect(skya?.dexOverhangRatio).toBeNull();
  });

  it("flips firms cleanly from below_parity to above_parity across price regimes and tracks parityRatio", () => {
    // At $55: all 3 below parity
    const at55 = simulateParity(SAMPLE_COMPANIES, 55, 593_060_000, 20_000_000);
    expect(at55.belowParityCount).toBe(3);
    expect(at55.aboveParityCount).toBe(0);
    expect(at55.weightedParityRatio).toBeCloseTo(55 / (827_500_000 / 4_800_000), 4);

    // At $150: SOL Strategies ($100) and Upexi ($130) clear parity; Solana Company ($225) stays below
    const at150 = simulateParity(SAMPLE_COMPANIES, 150, 593_060_000, 20_000_000);
    expect(at150.aboveParityCount).toBe(2);
    expect(at150.belowParityCount).toBe(1);
    const hsdt150 = at150.disclosedCompanies.find((c) => c.symbol === "HSDT.US");
    const stke150 = at150.disclosedCompanies.find((c) => c.symbol === "STKE.US");
    expect(hsdt150?.status).toBe("below_parity");
    expect(hsdt150?.parityRatio).toBeCloseTo(150 / 225, 4);
    expect(stke150?.status).toBe("above_parity");
    expect(stke150?.parityRatio).toBeCloseTo(1.5, 4);

    // At $230: all 3 clear parity
    const at230 = simulateParity(SAMPLE_COMPANIES, 230, 593_060_000, 20_000_000);
    expect(at230.aboveParityCount).toBe(3);
    expect(at230.belowParityCount).toBe(0);
    expect(at230.disclosedUnrealizedPnlUsd).toBeGreaterThan(0);
  });

  it("computes proportional vs equal column widths that fill the canvas without overlap", () => {
    const snap = simulateParity(SAMPLE_COMPANIES, 55, 593_060_000, 20_000_000);
    const weighted = computeProportionalColumns(
      snap.disclosedCompanies,
      800,
      10,
      "weighted",
      60
    );
    expect(weighted).toHaveLength(3);
    // Weighted mode orders by SOL holdings descending: HSDT (2.3M) > UPXI (2.0M) > STKE (0.5M)
    expect(weighted[0].company.symbol).toBe("HSDT.US");
    expect(weighted[0].width).toBeGreaterThan(weighted[2].width);
    const last = weighted[weighted.length - 1];
    expect(last.x + last.width).toBeCloseTo(800, 3);

    const equal = computeProportionalColumns(
      snap.disclosedCompanies,
      800,
      10,
      "equal"
    );
    expect(equal[0].width).toBeCloseTo(equal[1].width, 4);
    expect(equal[0].width).toBeCloseTo(equal[2].width, 4);
  });

  it("computes DEX liquidity overhang safely and guards zero/invalid denominators", () => {
    expect(computeDexOverhang(1_000_000_000, 20_000_000)).toBeCloseTo(50, 4);
    expect(computeDexOverhang(500_000, 0)).toBeNull();
    expect(computeDexOverhang(-10, 20_000_000)).toBeNull();

    const comp = analyzeCompany(SAMPLE_COMPANIES[1], 55, 593_060_000, 20_000_000);
    expect(comp.dexOverhangRatio).toBeCloseTo((2_300_000 * 55) / 20_000_000, 4);
  });

  it("matches companies to CoinGecko entities by symbol or normalized name", () => {
    const raw: RawTreasuryCompany[] = [
      {
        name: "Solana Company",
        symbol: "HSDT.US",
        country: "US",
        total_holdings: 2_300_000,
        total_entry_value_usd: 500_000_000,
        total_current_value_usd: 126_500_000,
        percentage_of_total_supply: 0.39,
      },
      {
        name: "Upexi, Inc.",
        symbol: "UNKNOWN",
        country: "US",
        total_holdings: 2_000_000,
        total_entry_value_usd: 260_000_000,
        total_current_value_usd: 110_000_000,
        percentage_of_total_supply: 0.34,
      },
    ];
    const entities: RawEntityListItem[] = [
      { id: "solana-company", symbol: "hsdt.us", name: "Solana Co" },
      { id: "upexi", symbol: "UPXI.US", name: "Upexi Inc" },
    ];
    const matched = matchCompaniesToEntities(raw, entities);
    expect(matched[0].entityId).toBe("solana-company");
    expect(matched[1].entityId).toBe("upexi");
  });

  it("normalizes SEC/IR filings, strips unsafe URLs, deduplicates, and flags full exits", () => {
    const txs: RawTreasuryTransaction[] = [
      {
        date: 1760832000000,
        source_url: "https://www.sec.gov/Archives/edgar/data/1234/8k.htm",
        coin_id: "solana",
        type: "sell",
        holding_net_change: -2_077_799,
        transaction_value_usd: 190_000_000,
        holding_balance: 0,
      },
      {
        date: 1760832000000, // duplicate
        source_url: "https://www.sec.gov/Archives/edgar/data/1234/8k.htm",
        coin_id: "solana",
        type: "sell",
        holding_net_change: 2_077_799,
        transaction_value_usd: 190_000_000,
        holding_balance: 0,
      },
      {
        date: 1758000000000,
        source_url: "javascript:alert(1)",
        coin_id: "solana",
        type: "buy",
        holding_net_change: 500_000,
        transaction_value_usd: 100_000_000,
        holding_balance: 2_077_799,
      },
      {
        date: 1759000000000,
        source_url: "https://sec.gov/btc-filing",
        coin_id: "bitcoin", // must be filtered out
        type: "buy",
        holding_net_change: 100,
        transaction_value_usd: 9_000_000,
        holding_balance: 100,
      },
    ];

    const filings = normalizeEntityFilings(
      "sharps-technology",
      "SkyAI Inc.",
      "SKYA.US",
      txs,
      "solana"
    );

    expect(filings).toHaveLength(2);
    expect(filings[0].isFullExit).toBe(true);
    expect(filings[0].holdingNetChange).toBe(-2_077_799);
    expect(filings[0].sourceHost).toBe("sec.gov");
    expect(filings[1].sourceUrl).toBeNull();
    expect(sanitizeSourceUrl("http://insecure.example.com")).toBeNull();
    expect(sanitizeSourceUrl("https://ir.solanacompany.co/release")).toBe(
      "https://ir.solanacompany.co/release"
    );
  });

  it("summarizes cross-chain benchmarks while ignoring 0-holding exited entities", () => {
    const raw: RawPublicTreasuryResponse = {
      total_holdings: 18_820_000,
      total_value_usd: 1_035_000_000,
      market_cap_dominance: 3.17,
      companies: SAMPLE_COMPANIES,
    };
    const bench = summarizeChainBenchmark("solana", raw);
    expect(bench.totalCompanies).toBe(5);
    expect(bench.disclosedCompanies).toBe(3);
    expect(bench.underwaterCompanies).toBe(3);
    expect(bench.pctDisclosedUnderwater).toBeCloseTo(100, 2);
    expect(bench.disclosedEntryValueUsd).toBe(827_500_000);
  });

  it("builds dynamic headlines and zero-em-dash X threads", () => {
    const snap = simulateParity(SAMPLE_COMPANIES, 55, 593_060_000, 20_000_000);
    const headline = buildHeadline(snap, 55);
    expect(headline).toContain("4 public companies");
    expect(headline).toContain("below parity");
    expect(headline).not.toContain("\u2014");

    const thread = buildXThreadCopy(snap, [], "https://parity.vercel.app");
    expect(thread).toHaveLength(3);
    for (const post of thread) {
      expect(post).not.toContain("\u2014");
      expect(post.length).toBeLessThanOrEqual(280);
    }
  });

  it("formats currency, SOL, percentages, multiples, parity ratios, and dates", () => {
    expect(fmtCompactUsd(-632_000_000, { signed: true })).toBe("-$632.0M");
    expect(fmtCompactUsd(1_250_000_000)).toBe("$1.25B");
    expect(fmtExactUsd(170.68)).toBe("$170.68");
    expect(fmtSol(18_820_000, { compact: true })).toBe("18.82M SOL");
    expect(fmtPct(-67.6, { signed: true })).toBe("-67.6%");
    expect(fmtMultiple(53.54)).toBe("53.5x");
    expect(fmtParityRatio(0.324)).toBe("0.32x");
    expect(fmtDateShort("2026-10-19T00:00:00.000Z")).toBe("Oct 19, 2026");
  });
});
