"use client";

import { useMemo } from "react";
import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { RotateCcw } from "lucide-react";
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
import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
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
import { getCompanyKey } from "@/components/EntityRail";
import { cn } from "@/lib/utils";

interface ParityDepthChartProps {
  snapshot: ParitySnapshot;
  spotPriceUsd: number;
  simulatedPrice: number;
  sortMode: "weighted" | "equal";
  selectedKey: string;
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

const CHART_CONFIG: ChartConfig = {
  pnlPct: {
    label: "Return vs break-even",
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

export function ParityDepthChart({
  snapshot,
  spotPriceUsd,
  simulatedPrice,
  sortMode,
  selectedKey,
  onChangeSimulatedPrice,
  onChangeSortMode,
  onSelectCompany,
}: ParityDepthChartProps) {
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
    const top = Math.ceil(maxVal / 25) * 25;
    const bottom = Math.floor(minVal / 25) * 25;
    return [Math.min(-100, bottom), Math.max(50, top)];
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

  const pnlPositive = snapshot.disclosedUnrealizedPnlUsd >= 0;
  const totalValCompact = compactNumberUnit(snapshot.totalSimulatedValueUsd);
  const pnlCompact = compactNumberUnit(snapshot.disclosedUnrealizedPnlUsd);

  const pageTitle = isAtSpot
    ? snapshot.belowParityCount === snapshot.disclosedCount
      ? `All ${snapshot.disclosedCount} disclosing Solana treasuries sit below cost basis`
      : `${snapshot.aboveParityCount} of ${snapshot.disclosedCount} disclosing Solana treasuries sit above parity`
    : snapshot.belowParityCount === 0
      ? `At ${fmtExactUsd(simulatedPrice)} SOL, all ${snapshot.disclosedCount} disclosing treasuries clear parity`
      : `At ${fmtExactUsd(simulatedPrice)} SOL, ${snapshot.aboveParityCount} of ${snapshot.disclosedCount} disclosing treasuries clear parity`;

  return (
    <section
      aria-label="Solana corporate treasury overview"
      className="flex min-w-0 flex-1 flex-col gap-5 px-5 py-5 sm:px-6 xl:h-full xl:overflow-y-auto"
    >
      {/* Calm Page Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-medium tracking-[-0.025em] text-foreground sm:text-2xl">
          {pageTitle}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isAtSpot
            ? `${snapshot.activeCompaniesCount} active public companies hold ${fmtSol(snapshot.totalHoldingsSol, { compact: true })} at live CoinGecko spot`
            : `Simulated scenario at ${fmtExactUsd(simulatedPrice)} SOL (${fmtPct(spotDeltaPct, { signed: true, decimals: 0 })} vs live spot)`}
        </p>
      </div>

      {/* 4 Clean Rolling Stat Cards (Inter tabular-nums hero figures, subtle IBM Plex Mono captions) */}
      <NumberFlowGroup>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-card p-4 shadow-none">
            <span className="text-xs text-muted-foreground">
              Corporate holdings
            </span>
            <div className="text-[26px] font-medium leading-none tracking-[-0.025em] tabular-nums text-foreground">
              <NumberFlow
                value={totalValCompact.value}
                prefix="$"
                suffix={totalValCompact.suffix}
                format={{
                  minimumFractionDigits: totalValCompact.decimals,
                  maximumFractionDigits: totalValCompact.decimals,
                }}
              />
            </div>
            <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
              {fmtSol(snapshot.totalHoldingsSol, { compact: true })} (
              {fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })})
            </span>
          </Card>

          <Card className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-card p-4 shadow-none">
            <span className="text-xs text-muted-foreground">
              Disclosed P&amp;L
            </span>
            <div
              className={cn(
                "text-[26px] font-medium leading-none tracking-[-0.025em] tabular-nums",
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
            <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
              {fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })}{" "}
              ({snapshot.disclosedCount} firms)
            </span>
          </Card>

          <Card className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-card p-4 shadow-none">
            <span className="text-xs text-muted-foreground">
              Weighted parity
            </span>
            <div className="text-[26px] font-medium leading-none tracking-[-0.025em] tabular-nums text-foreground">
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
            </div>
            <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
              {fmtParityRatio(snapshot.weightedParityRatio)} parity ratio
            </span>
          </Card>

          <Card className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-card p-4 shadow-none">
            <span className="text-xs text-muted-foreground">
              DEX exit overhang
            </span>
            <div className="text-[26px] font-medium leading-none tracking-[-0.025em] tabular-nums text-foreground">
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
            </div>
            <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
              vs {fmtCompactUsd(snapshot.topSolDexTvlUsd)} DEX TVL
            </span>
          </Card>
        </div>
      </NumberFlowGroup>

      {/* Focal Moment: Official shadcn ChartContainer + Recharts + Official shadcn Slider */}
      <Card className="flex flex-1 flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-medium text-foreground">
              Break-even dislocation by company
            </h2>
            <p className="text-xs text-muted-foreground">
              Percent distance from disclosed average cost basis. Click any bar
              to inspect SEC and IR filings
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
            className="rounded-lg bg-background p-0.5"
            aria-label="Sort bars"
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

        {/* Official Recharts BarChart inside shadcn ChartContainer */}
        <div className="w-full min-w-0 flex-1">
          <ChartContainer
            config={CHART_CONFIG}
            className="aspect-auto h-[265px] w-full"
          >
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
              barCategoryGap="18%"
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
                  fontFamily: "var(--font-ibm-plex-mono), monospace",
                  fontSize: 11,
                }}
              />
              <YAxis
                domain={yDomain}
                tickLine={false}
                axisLine={false}
                width={52}
                tick={{
                  fill: "#8e8e93",
                  fontFamily: "var(--font-ibm-plex-mono), monospace",
                  fontSize: 11,
                }}
                tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
              />
              <ReferenceLine
                y={0}
                stroke="rgba(237, 237, 237, 0.32)"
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
                    <div className="flex min-w-[220px] flex-col gap-2 rounded-lg border border-border bg-popover p-3 text-xs shadow-lg">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-medium text-foreground">
                          {row.name}
                        </span>
                        <span className="font-mono text-muted-foreground">
                          {row.symbol}
                        </span>
                      </div>
                      <Separator />
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono tabular-nums">
                        <span className="font-sans text-muted-foreground">
                          Holdings
                        </span>
                        <span className="text-right text-foreground">
                          {fmtSol(row.holdingsSol, { compact: true })}
                        </span>
                        <span className="font-sans text-muted-foreground">
                          Break-even
                        </span>
                        <span className="text-right text-foreground">
                          {fmtExactUsd(row.breakEvenUsd)}
                        </span>
                        <span className="font-sans text-muted-foreground">
                          Parity ratio
                        </span>
                        <span className="text-right text-foreground">
                          {fmtParityRatio(row.parityRatio)}
                        </span>
                        <span className="font-sans text-muted-foreground">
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
                        <span className="font-sans text-muted-foreground">
                          DEX overhang
                        </span>
                        <span className="text-right text-foreground">
                          {fmtMultiple(row.dexOverhangRatio)}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="pnlPct"
                radius={[4, 4, 4, 4]}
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
                      fillOpacity={isSelected ? 1 : 0.6}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ChartContainer>
        </div>

        <Separator />

        {/* Untouched Official shadcn Slider Scenario Control */}
        <div className="flex flex-col gap-3">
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
                      "h-7 px-2.5 font-mono text-xs tabular-nums",
                      active
                        ? "text-foreground"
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

          <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
            <span>$20</span>
            <span>Spot {fmtExactUsd(spotPriceUsd, 0)}</span>
            <span>
              Weighted parity {fmtExactUsd(snapshot.weightedBreakEvenUsd, 0)}
            </span>
            <span>$280</span>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {snapshot.disclosedCount} active disclosing companies charted.{" "}
          {snapshot.undisclosedCount} undisclosed and {snapshot.exitedCount}{" "}
          exited (0 SOL) treasuries are excluded from active P&amp;L. Data via
          CoinGecko API and Solana Mainnet RPC
        </p>
      </Card>
    </section>
  );
}
