"use client";

import { useMemo, useState } from "react";
import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { Check, Download, FileText, Link2, RotateCcw, Search } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtMultiple,
  fmtParityRatio,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import type { AnalyzedCompany, ParitySnapshot } from "@/lib/analytics/types";
import {
  buildShareScenarioUrl,
  buildTreasuryCsv,
  buildTreasuryJson,
  formatSolParamValue,
  triggerFileDownload,
} from "@/lib/exportData";
import { cn } from "@/lib/utils";

export function getCompanyKey(company: {
  entityId: string | null;
  symbol: string;
  name: string;
}): string {
  return company.entityId ?? `${company.symbol}:${company.name}`;
}

interface OverviewStageProps {
  snapshot: ParitySnapshot;
  spotPriceUsd: number;
  simulatedPrice: number;
  sortMode: "weighted" | "equal";
  selectedKey: string;
  entityIdsWithFilings: Set<string>;
  onChangeSimulatedPrice: (price: number) => void;
  onChangeSortMode: (mode: "weighted" | "equal") => void;
  onSelectCompany: (company: AnalyzedCompany) => void;
}

interface ParityBarDatum {
  key: string;
  ticker: string;
  name: string;
  symbol: string;
  pnlPct: number;
  pnlUsd: number;
  holdingsSol: number;
  breakEvenUsd: number;
  parityRatio: number;
  dexOverhangRatio: number | null;
  company: AnalyzedCompany;
}

type TableFilter = "all" | "disclosed" | "undisclosed" | "exited";

const CHART_CONFIG: ChartConfig = {
  pnlPct: {
    label: "Return vs cost basis",
    color: "var(--positive)",
  },
};

function shortTicker(company: AnalyzedCompany): string {
  const base = company.symbol.split(".")[0] || company.symbol;
  if (base && base.length <= 6) return base;
  return company.name.split(" ")[0].slice(0, 7);
}

function compactNumberUnit(val: number): {
  value: number;
  suffix: string;
  decimals: number;
} {
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) {
    const n = val / 1_000_000_000;
    return { value: n, suffix: "B", decimals: Math.abs(n) >= 10 ? 1 : 2 };
  }
  if (abs >= 1_000_000) {
    const n = val / 1_000_000;
    return { value: n, suffix: "M", decimals: Math.abs(n) >= 10 ? 1 : 2 };
  }
  if (abs >= 1_000) {
    return { value: val / 1_000, suffix: "K", decimals: 1 };
  }
  return { value: val, suffix: "", decimals: 0 };
}

export function OverviewStage({
  snapshot,
  spotPriceUsd,
  simulatedPrice,
  sortMode,
  selectedKey,
  entityIdsWithFilings,
  onChangeSimulatedPrice,
  onChangeSortMode,
  onSelectCompany,
}: OverviewStageProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TableFilter>("all");
  const [copiedLink, setCopiedLink] = useState(false);

  async function handleCopyScenarioLink() {
    if (typeof window === "undefined") return;
    const shareUrl = buildShareScenarioUrl(
      window.location.origin,
      simulatedPrice,
      spotPriceUsd
    );
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  function handleExportCsv() {
    const csv = buildTreasuryCsv(snapshot, spotPriceUsd);
    const tag = isAtSpot ? "spot" : `sol-${formatSolParamValue(simulatedPrice)}`;
    triggerFileDownload(
      `parity-sol-treasuries-${tag}.csv`,
      csv,
      "text/csv;charset=utf-8"
    );
  }

  function handleExportJson() {
    const json = buildTreasuryJson(snapshot, spotPriceUsd);
    const tag = isAtSpot ? "spot" : `sol-${formatSolParamValue(simulatedPrice)}`;
    triggerFileDownload(
      `parity-sol-treasuries-${tag}.json`,
      json,
      "application/json;charset=utf-8"
    );
  }

  const isAtSpot = Math.abs(simulatedPrice - spotPriceUsd) < 0.5;
  const spotDeltaPct =
    spotPriceUsd > 0 ? ((simulatedPrice - spotPriceUsd) / spotPriceUsd) * 100 : 0;

  const chartData = useMemo<ParityBarDatum[]>(() => {
    const ordered =
      sortMode === "weighted"
        ? [...snapshot.disclosedCompanies].sort(
            (a, b) => b.totalHoldings - a.totalHoldings
          )
        : [...snapshot.disclosedCompanies].sort(
            (a, b) => (b.breakEvenUsd ?? 0) - (a.breakEvenUsd ?? 0)
          );

    return ordered.map((c) => ({
      key: getCompanyKey(c),
      ticker: shortTicker(c),
      name: c.name,
      symbol: c.symbol,
      pnlPct: Number((c.unrealizedPnlPct ?? 0).toFixed(1)),
      pnlUsd: c.unrealizedPnlUsd ?? 0,
      holdingsSol: c.totalHoldings,
      breakEvenUsd: c.breakEvenUsd ?? 0,
      parityRatio: c.parityRatio ?? 0,
      dexOverhangRatio: c.dexOverhangRatio,
      company: c,
    }));
  }, [snapshot.disclosedCompanies, sortMode]);

  const yDomain = useMemo<[number, number]>(() => {
    let maxVal = 40;
    let minVal = -100;
    for (const d of chartData) {
      if (d.pnlPct > maxVal) maxVal = d.pnlPct;
      if (d.pnlPct < minVal) minVal = d.pnlPct;
    }
    return [
      Math.min(-100, Math.floor(minVal / 25) * 25),
      Math.max(50, Math.ceil(maxVal / 25) * 25),
    ];
  }, [chartData]);

  const presets = useMemo(() => {
    const down30 = Math.max(20, Math.round(spotPriceUsd * 0.7));
    const allAbove = Math.min(
      280,
      Math.max(230, Math.ceil((snapshot.maxBreakEvenUsd ?? 225) / 5) * 5)
    );
    return [
      { label: "Spot", value: Number(spotPriceUsd.toFixed(2)) },
      { label: "-30%", value: down30 },
      { label: "$100", value: 100 },
      { label: "$150", value: 150 },
      { label: `$${allAbove}`, value: allAbove },
    ];
  }, [spotPriceUsd, snapshot.maxBreakEvenUsd]);

  const filteredCompanies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.companies.filter((c) => {
      if (filter === "disclosed" && !c.hasDisclosedBasis) return false;
      if (filter === "undisclosed" && c.status !== "undisclosed") return false;
      if (filter === "exited" && c.status !== "exited") return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
      );
    });
  }, [snapshot.companies, filter, query]);

  const pnlPositive = snapshot.disclosedUnrealizedPnlUsd >= 0;
  const pnlCompact = compactNumberUnit(snapshot.disclosedUnrealizedPnlUsd);
  const totalValCompact = compactNumberUnit(snapshot.totalSimulatedValueUsd);

  const summarySentence = isAtSpot
    ? snapshot.belowParityCount === snapshot.disclosedCount
      ? `${snapshot.activeCompaniesCount} active public companies hold ${fmtSol(snapshot.totalHoldingsSol, { compact: true })} (${fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })} of live supply). All ${snapshot.disclosedCount} disclosing firms trade below cost basis, while ${snapshot.exitedCount} exited to 0 SOL.`
      : `${snapshot.activeCompaniesCount} active public companies hold ${fmtSol(snapshot.totalHoldingsSol, { compact: true })}. ${snapshot.aboveParityCount} of ${snapshot.disclosedCount} disclosing firms trade above parity at live CoinGecko spot.`
    : snapshot.belowParityCount === 0
      ? `At ${fmtExactUsd(simulatedPrice)} SOL (${fmtPct(spotDeltaPct, { signed: true, decimals: 0 })} vs spot), all ${snapshot.disclosedCount} active disclosing treasuries clear break-even parity.`
      : `At ${fmtExactUsd(simulatedPrice)} SOL (${fmtPct(spotDeltaPct, { signed: true, decimals: 0 })} vs spot), ${snapshot.aboveParityCount} of ${snapshot.disclosedCount} active disclosing treasuries clear break-even parity.`;

  return (
    <section
      aria-label="Solana corporate treasury overview"
      className="flex min-w-0 flex-col gap-7"
    >
      {/* 1. Open Editorial Hero Stage (Zero Card Boxes, Robinhood / Slice / Linear Cadence) */}
      <NumberFlowGroup>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <span className="text-sm text-muted-foreground">
              Solana corporate treasury unrealized P&amp;L
            </span>

            <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
              <div
                className={cn(
                  "text-[40px] font-medium leading-none tracking-[-0.03em] tabular-nums sm:text-[48px]",
                  pnlPositive ? "text-positive" : "text-negative"
                )}
              >
                <NumberFlow
                  value={Math.abs(pnlCompact.value)}
                  prefix={pnlPositive ? "+$" : "-$"}
                  suffix={pnlCompact.suffix}
                  format={{
                    minimumFractionDigits: pnlCompact.decimals,
                    maximumFractionDigits: pnlCompact.decimals,
                  }}
                />
              </div>

              <span
                className={cn(
                  "text-base font-medium tabular-nums",
                  pnlPositive ? "text-positive" : "text-negative"
                )}
              >
                {fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })}
              </span>

              <span className="text-sm text-muted-foreground">
                across {snapshot.disclosedCount} disclosing companies
              </span>
            </div>

            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {summarySentence}
            </p>
          </div>

          {/* 2. Hairline-Divided Supporting Figures (Zero Boxed KPI Grid) */}
          <div className="grid grid-cols-2 gap-y-4 border-y border-border py-4 sm:grid-cols-4 sm:divide-x sm:divide-border">
            <div className="flex flex-col gap-1 sm:pr-5">
              <span className="text-xs text-muted-foreground">
                Corporate value
              </span>
              <span className="text-lg font-medium tabular-nums text-foreground">
                <NumberFlow
                  value={totalValCompact.value}
                  prefix="$"
                  suffix={totalValCompact.suffix}
                  format={{
                    minimumFractionDigits: totalValCompact.decimals,
                    maximumFractionDigits: totalValCompact.decimals,
                  }}
                />
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {fmtSol(snapshot.totalHoldingsSol, { compact: true })} (
                {fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })})
              </span>
            </div>

            <div className="flex flex-col gap-1 sm:px-5">
              <span className="text-xs text-muted-foreground">
                Weighted parity
              </span>
              <span className="text-lg font-medium tabular-nums text-foreground">
                {snapshot.weightedBreakEvenUsd !== null ? (
                  <NumberFlow
                    value={snapshot.weightedBreakEvenUsd}
                    prefix="$"
                    format={{
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                  />
                ) : (
                  "--"
                )}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {fmtParityRatio(snapshot.weightedParityRatio)} parity ratio
              </span>
            </div>

            <div className="flex flex-col gap-1 sm:px-5">
              <span className="text-xs text-muted-foreground">
                DEX exit overhang
              </span>
              <span className="text-lg font-medium tabular-nums text-foreground">
                {snapshot.aggregateDexOverhangRatio !== null ? (
                  <NumberFlow
                    value={snapshot.aggregateDexOverhangRatio}
                    suffix="x"
                    format={{
                      minimumFractionDigits:
                        snapshot.aggregateDexOverhangRatio >= 100 ? 0 : 1,
                      maximumFractionDigits:
                        snapshot.aggregateDexOverhangRatio >= 100 ? 0 : 1,
                    }}
                  />
                ) : (
                  "--"
                )}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                vs {fmtCompactUsd(snapshot.topSolDexTvlUsd)} DEX TVL
              </span>
            </div>

            <div className="flex flex-col gap-1 sm:pl-5">
              <span className="text-xs text-muted-foreground">
                Excluded from P&amp;L
              </span>
              <span className="text-lg font-medium tabular-nums text-foreground">
                {snapshot.undisclosedCount + snapshot.exitedCount} firms
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {snapshot.undisclosedCount} undisclosed, {snapshot.exitedCount}{" "}
                exited
              </span>
            </div>
          </div>
        </div>
      </NumberFlowGroup>

      {/* 3. Open Full-Width Recharts Break-Even Dislocation Stage (No Card Wrapper) */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[15px] font-medium text-foreground">
              Break-even dislocation by company
            </h2>
            <p className="text-xs text-muted-foreground">
              Distance from disclosed cost basis. Click any bar to inspect
              primary SEC and IR filings
            </p>
          </div>

          <ToggleGroup
            type="single"
            value={sortMode}
            onValueChange={(val) => {
              if (val === "weighted" || val === "equal") {
                onChangeSortMode(val);
              }
            }}
            spacing={0}
            className="rounded-lg bg-card p-0.5"
            aria-label="Sort break-even bars"
          >
            <ToggleGroupItem
              value="weighted"
              size="sm"
              className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
            >
              By holdings
            </ToggleGroupItem>
            <ToggleGroupItem
              value="equal"
              size="sm"
              className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
            >
              By break-even
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="h-[270px] w-full min-w-0">
          <ChartContainer
            config={CHART_CONFIG}
            className="aspect-auto h-full w-full"
          >
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 8, left: -8, bottom: 4 }}
              barCategoryGap="20%"
            >
              <CartesianGrid
                strokeDasharray="3 4"
                vertical={false}
                stroke="rgba(237, 237, 237, 0.06)"
              />
              <XAxis
                dataKey="ticker"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                tick={{
                  fill: "#a1a1a6",
                  fontFamily: "var(--font-inter), sans-serif",
                  fontSize: 12,
                }}
              />
              <YAxis
                domain={yDomain}
                tickLine={false}
                axisLine={false}
                width={52}
                tick={{
                  fill: "#8e8e93",
                  fontFamily: "var(--font-inter), sans-serif",
                  fontSize: 11,
                }}
                tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
              />
              <ReferenceLine
                y={0}
                stroke="rgba(237, 237, 237, 0.34)"
                strokeWidth={1.25}
                strokeDasharray="4 4"
              />
              <ChartTooltip
                cursor={{ fill: "rgba(237, 237, 237, 0.04)" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as ParityBarDatum;
                  const pos = row.pnlPct >= 0;
                  return (
                    <div className="flex min-w-[228px] flex-col gap-2 rounded-xl border border-border bg-popover p-3.5 text-xs shadow-xl">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-medium text-foreground">
                          {row.name}
                        </span>
                        <span className="text-muted-foreground">
                          {row.symbol}
                        </span>
                      </div>
                      <Separator />
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 tabular-nums">
                        <span className="text-muted-foreground">Holdings</span>
                        <span className="text-right font-medium text-foreground">
                          {fmtSol(row.holdingsSol, { compact: true })}
                        </span>
                        <span className="text-muted-foreground">
                          Break-even
                        </span>
                        <span className="text-right font-medium text-foreground">
                          {fmtExactUsd(row.breakEvenUsd)}
                        </span>
                        <span className="text-muted-foreground">
                          Parity ratio
                        </span>
                        <span className="text-right font-medium text-foreground">
                          {fmtParityRatio(row.parityRatio)}
                        </span>
                        <span className="text-muted-foreground">
                          Simulated P&amp;L
                        </span>
                        <span
                          className={cn(
                            "text-right font-medium",
                            pos ? "text-positive" : "text-negative"
                          )}
                        >
                          {fmtCompactUsd(row.pnlUsd, { signed: true })} (
                          {fmtPct(row.pnlPct, { signed: true })})
                        </span>
                        <span className="text-muted-foreground">
                          DEX overhang
                        </span>
                        <span className="text-right font-medium text-foreground">
                          {fmtMultiple(row.dexOverhangRatio)}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="pnlPct"
                radius={[5, 5, 5, 5]}
                maxBarSize={68}
                minPointSize={4}
                isAnimationActive={false}
                className="cursor-pointer"
                onClick={(entry) => {
                  const datum = entry?.payload as ParityBarDatum | undefined;
                  if (datum?.company) {
                    onSelectCompany(datum.company);
                  }
                }}
              >
                {chartData.map((entry) => {
                  const isSelected = entry.key === selectedKey;
                  const isPos = entry.pnlPct >= 0;
                  return (
                    <Cell
                      key={entry.key}
                      fill={isPos ? "var(--positive)" : "var(--negative)"}
                      fillOpacity={isSelected ? 1 : 0.52}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ChartContainer>
        </div>

        {/* 4. Clean Inline Scenario Scrubber (Untouched Official shadcn Slider) */}
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                Simulate SOL price
              </span>
              <span className="text-[15px] font-medium tabular-nums text-foreground">
                <NumberFlow
                  value={simulatedPrice}
                  prefix="$"
                  format={{
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }}
                />
              </span>
              {!isAtSpot && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onChangeSimulatedPrice(Number(spotPriceUsd.toFixed(2)))
                  }
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-3.5" strokeWidth={1.5} />
                  Reset
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCopyScenarioLink}
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                {copiedLink ? (
                  <>
                    <Check className="size-3.5 text-positive" strokeWidth={1.5} />
                    Copied link
                  </>
                ) : (
                  <>
                    <Link2 className="size-3.5" strokeWidth={1.5} />
                    Copy link
                  </>
                )}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {presets.map((preset) => {
                const active = Math.abs(simulatedPrice - preset.value) < 0.75;
                return (
                  <Button
                    key={preset.label}
                    type="button"
                    variant={active ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => onChangeSimulatedPrice(preset.value)}
                    className={cn(
                      "h-7 px-2.5 text-xs tabular-nums",
                      active
                        ? "font-medium text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {preset.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <Slider
            aria-label="Simulate SOL price in USD"
            min={20}
            max={280}
            step={1}
            value={[Math.min(280, Math.max(20, simulatedPrice))]}
            onValueChange={([next]) => {
              if (typeof next === "number") onChangeSimulatedPrice(next);
            }}
          />

          <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
            <span>$20</span>
            <span>Spot {fmtExactUsd(spotPriceUsd, 0)}</span>
            <span>
              Weighted parity {fmtExactUsd(snapshot.weightedBreakEvenUsd, 0)}
            </span>
            <span>$280</span>
          </div>
        </div>
      </div>

      <Separator />

      {/* 5. Open Spacious 24-Company Treasury Watchlist Table (Zero Narrow Sidebar Truncation) */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[15px] font-medium text-foreground">
              Tracked treasuries
            </h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {snapshot.activeCompaniesCount} active, {snapshot.exitedCount}{" "}
              exited
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-48">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.5}
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                aria-label="Search tracked companies"
                className="h-8 bg-card pl-8 text-xs"
              />
            </div>

            <ToggleGroup
              type="single"
              value={filter}
              onValueChange={(val) => {
                if (
                  val === "all" ||
                  val === "disclosed" ||
                  val === "undisclosed" ||
                  val === "exited"
                ) {
                  setFilter(val);
                }
              }}
              spacing={0}
              className="rounded-lg bg-card p-0.5"
              aria-label="Filter companies"
            >
              <ToggleGroupItem
                value="all"
                size="sm"
                className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                All
              </ToggleGroupItem>
              <ToggleGroupItem
                value="disclosed"
                size="sm"
                className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                Disclosed
              </ToggleGroupItem>
              <ToggleGroupItem
                value="undisclosed"
                size="sm"
                className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                Undisclosed
              </ToggleGroupItem>
              <ToggleGroupItem
                value="exited"
                size="sm"
                className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                Exited
              </ToggleGroupItem>
            </ToggleGroup>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
                className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Download className="size-3.5" strokeWidth={1.5} />
                CSV
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportJson}
                className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Download className="size-3.5" strokeWidth={1.5} />
                JSON
              </Button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="pl-2 text-xs font-medium text-muted-foreground">
                  Company
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Holdings
                </TableHead>
                <TableHead className="hidden text-right text-xs font-medium text-muted-foreground sm:table-cell">
                  Break-even
                </TableHead>
                <TableHead className="hidden text-right text-xs font-medium text-muted-foreground md:table-cell">
                  Parity
                </TableHead>
                <TableHead className="pr-2 text-right text-xs font-medium text-muted-foreground">
                  Simulated P&amp;L
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className="text-xs tabular-nums">
              {filteredCompanies.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-xs text-muted-foreground"
                  >
                    No matching companies
                  </TableCell>
                </TableRow>
              ) : (
                filteredCompanies.map((c) => {
                  const key = getCompanyKey(c);
                  const isSelected = key === selectedKey;
                  const hasFilings =
                    c.entityId !== null && entityIdsWithFilings.has(c.entityId);

                  return (
                    <TableRow
                      key={key}
                      onClick={() => onSelectCompany(c)}
                      className={cn(
                        "cursor-pointer border-border transition-colors",
                        isSelected ? "bg-card" : "hover:bg-card/60"
                      )}
                    >
                      <TableCell className="py-3 pl-2">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-medium text-foreground">
                              {c.name}
                            </span>
                            {hasFilings && (
                              <FileText
                                className="size-3.5 shrink-0 text-muted-foreground"
                                strokeWidth={1.5}
                                aria-label="Has primary filings"
                              />
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span>{c.symbol}</span>
                            <span>{c.country}</span>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-3 text-right font-medium text-foreground">
                        {c.status === "exited"
                          ? "0 SOL"
                          : fmtSol(c.totalHoldings, { compact: true })}
                      </TableCell>

                      <TableCell className="hidden py-3 text-right text-muted-foreground sm:table-cell">
                        {fmtExactUsd(c.breakEvenUsd)}
                      </TableCell>

                      <TableCell className="hidden py-3 text-right text-muted-foreground md:table-cell">
                        {fmtParityRatio(c.parityRatio)}
                      </TableCell>

                      <TableCell className="py-3 pr-2 text-right font-medium">
                        {c.status === "above_parity" &&
                          c.unrealizedPnlUsd !== null && (
                            <span className="text-positive">
                              {fmtCompactUsd(c.unrealizedPnlUsd, {
                                signed: true,
                              })}
                            </span>
                          )}
                        {c.status === "below_parity" &&
                          c.unrealizedPnlUsd !== null && (
                            <span className="text-negative">
                              {fmtCompactUsd(c.unrealizedPnlUsd, {
                                signed: true,
                              })}
                            </span>
                          )}
                        {c.status === "undisclosed" && (
                          <span className="font-normal text-muted-foreground">
                            Undisclosed
                          </span>
                        )}
                        {c.status === "exited" && (
                          <span className="font-normal text-caution">
                            Exited (0 SOL)
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  );
}
