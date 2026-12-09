"use client";

import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  fmtCompactUsd,
  fmtDateShort,
  fmtExactUsd,
  fmtSol,
} from "@/lib/analytics/format";
import { summarizeFilingFlows } from "@/lib/analytics/parity";
import type {
  HistoricalPricePoint,
  TreasuryFiling,
} from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

interface FilingsViewProps {
  priceHistory365d: HistoricalPricePoint[];
  filings: TreasuryFiling[];
  weightedBreakEvenUsd: number | null;
  onSelectEntityId: (entityId: string) => void;
}

const AREA_CONFIG: ChartConfig = {
  priceUsd: {
    label: "SOL price",
    color: "#ededed",
  },
};

export function FilingsView({
  priceHistory365d,
  filings,
  weightedBreakEvenUsd,
  onSelectEntityId,
}: FilingsViewProps) {
  const [filterType, setFilterType] = useState<"all" | "buy" | "sell">("all");

  const fullExitFiling = useMemo(
    () =>
      filings.find((f) => f.isFullExit) ??
      filings.find((f) => f.type === "sell") ??
      null,
    [filings]
  );

  const chartSeries = useMemo(() => {
    return priceHistory365d.map((pt) => ({
      dateIso: pt.dateIso,
      priceUsd: pt.priceUsd,
    }));
  }, [priceHistory365d]);

  const markerDots = useMemo(() => {
    if (priceHistory365d.length < 2) return [];
    const priceByDate = new Map<string, number>();
    for (const pt of priceHistory365d) {
      priceByDate.set(pt.dateIso, pt.priceUsd);
    }
    const minDate = priceHistory365d[0].dateIso;
    const maxDate = priceHistory365d[priceHistory365d.length - 1].dateIso;

    const seenDateType = new Set<string>();
    const dots: {
      id: string;
      dateIso: string;
      priceUsd: number;
      type: "buy" | "sell";
      isFullExit: boolean;
      entityId: string;
    }[] = [];

    for (const f of filings) {
      if (f.dateIso < minDate || f.dateIso > maxDate) continue;
      const price = priceByDate.get(f.dateIso);
      if (typeof price !== "number") continue;
      const key = `${f.dateIso}-${f.type}`;
      if (seenDateType.has(key) && !f.isFullExit) continue;
      seenDateType.add(key);
      dots.push({
        id: f.id,
        dateIso: f.dateIso,
        priceUsd: price,
        type: f.type,
        isFullExit: f.isFullExit,
        entityId: f.entityId,
      });
    }
    return dots.slice(0, 40);
  }, [priceHistory365d, filings]);

  const yMax = useMemo(() => {
    let m = 220;
    for (const pt of priceHistory365d) {
      if (pt.priceUsd > m) m = pt.priceUsd;
    }
    if (weightedBreakEvenUsd && weightedBreakEvenUsd > m) {
      m = weightedBreakEvenUsd;
    }
    return Math.ceil((m * 1.1) / 25) * 25;
  }, [priceHistory365d, weightedBreakEvenUsd]);

  const filteredFilings = useMemo(() => {
    if (filterType === "all") return filings;
    return filings.filter((f) => f.type === filterType);
  }, [filings, filterType]);

  const flowSummary = useMemo(
    () => summarizeFilingFlows(filteredFilings),
    [filteredFilings]
  );

  return (
    <section
      aria-label="Corporate filings timeline"
      className="flex min-w-0 flex-col gap-7"
    >
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">
          365-day disclosure history
        </span>
        <h1 className="text-2xl font-medium tracking-[-0.025em] text-foreground sm:text-3xl">
          Corporate entry and capitulation timeline
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Dated SEC and investor-relations transactions overlaid on daily
          CoinGecko SOL spot history. Click any marker or disclosure row to
          inspect the company dossier.
        </p>
      </div>

      {/* Open Full-Width Recharts AreaChart (Zero Card Wrapper) */}
      <div className="flex flex-col gap-4 border-y border-border py-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="text-[13px] font-medium text-foreground">
            SOL daily spot price with filing events
          </span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-positive" />
              Buy filing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-negative" />
              Sell or full exit
            </span>
          </div>
        </div>

        {chartSeries.length >= 2 ? (
          <div className="h-[260px] w-full">
            <ChartContainer
              config={AREA_CONFIG}
              className="aspect-auto h-full w-full"
            >
              <AreaChart
                data={chartSeries}
                margin={{ top: 10, right: 8, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="paritySolArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ededed" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#ededed" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 4"
                  vertical={false}
                  stroke="rgba(237, 237, 237, 0.06)"
                />
                <XAxis
                  dataKey="dateIso"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={42}
                  tickFormatter={(val: string) =>
                    fmtDateShort(val).replace(/, \d{4}$/, "")
                  }
                  tick={{
                    fill: "#8e8e93",
                    fontFamily: "var(--font-inter), sans-serif",
                    fontSize: 11,
                  }}
                />
                <YAxis
                  domain={[0, yMax]}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => `$${v}`}
                  tick={{
                    fill: "#8e8e93",
                    fontFamily: "var(--font-inter), sans-serif",
                    fontSize: 11,
                  }}
                />
                {weightedBreakEvenUsd !== null && (
                  <ReferenceLine
                    y={weightedBreakEvenUsd}
                    stroke="rgba(237, 237, 237, 0.3)"
                    strokeDasharray="4 4"
                    label={{
                      value: `Weighted break-even ${fmtExactUsd(weightedBreakEvenUsd, 0)}`,
                      position: "insideTopRight",
                      fill: "#a1a1a6",
                      fontSize: 11,
                      fontFamily: "var(--font-inter), sans-serif",
                    }}
                  />
                )}
                <ChartTooltip
                  cursor={{
                    stroke: "rgba(237, 237, 237, 0.2)",
                    strokeWidth: 1,
                  }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload as {
                      dateIso: string;
                      priceUsd: number;
                    };
                    return (
                      <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs tabular-nums shadow-lg">
                        <div className="text-muted-foreground">
                          {fmtDateShort(pt.dateIso)}
                        </div>
                        <div className="mt-0.5 font-medium text-foreground">
                          SOL {fmtExactUsd(pt.priceUsd)}
                        </div>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="priceUsd"
                  stroke="#ededed"
                  strokeOpacity={0.75}
                  strokeWidth={1.75}
                  fill="url(#paritySolArea)"
                  isAnimationActive={false}
                />
                {markerDots.map((dot) => (
                  <ReferenceDot
                    key={dot.id}
                    x={dot.dateIso}
                    y={dot.priceUsd}
                    r={dot.isFullExit ? 5.5 : 3.5}
                    fill={
                      dot.type === "sell"
                        ? "var(--negative)"
                        : "var(--positive)"
                    }
                    stroke="#0f0f10"
                    strokeWidth={2}
                    className="cursor-pointer"
                    onClick={() => onSelectEntityId(dot.entityId)}
                  />
                ))}
              </AreaChart>
            </ChartContainer>
          </div>
        ) : (
          <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
            Historical price points unavailable
          </div>
        )}

        {fullExitFiling && (
          <Alert className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-border bg-card px-4 py-3">
            <AlertDescription className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-muted-foreground">
              <span className="size-1.5 rounded-full bg-caution" />
              <span className="font-medium text-foreground">
                Verified full exit: {fullExitFiling.entityName} (
                {fullExitFiling.symbol})
              </span>
              <span className="font-medium text-negative">
                {fmtSol(fullExitFiling.holdingNetChange, {
                  compact: true,
                  signed: true,
                })}
              </span>
              <span>
                on {fmtDateShort(fullExitFiling.dateMs)} (balance to 0 SOL)
              </span>
            </AlertDescription>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onSelectEntityId(fullExitFiling.entityId)}
                className="h-7 px-2 text-xs text-foreground"
              >
                Inspect dossier
              </Button>
              {fullExitFiling.sourceUrl && (
                <a
                  href={fullExitFiling.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  <ExternalLink className="size-3.5" strokeWidth={1.75} />
                  {fullExitFiling.sourceHost}
                </a>
              )}
            </div>
          </Alert>
        )}
      </div>

      {/* Open Corporate Disclosures Stream */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-[15px] font-medium text-foreground">
              Indexed disclosures
            </h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {filteredFilings.length} events
              {filterType !== "sell" && (
                <>
                  {" · "}
                  <span className="text-positive">
                    +{fmtSol(flowSummary.totalBoughtSol, { compact: true })} bought
                  </span>
                </>
              )}
              {filterType !== "buy" && (
                <>
                  {" · "}
                  <span className="text-negative">
                    -{fmtSol(flowSummary.totalSoldSol, { compact: true })} sold
                  </span>
                </>
              )}
            </span>
          </div>

          <ToggleGroup
            type="single"
            value={filterType}
            onValueChange={(val) => {
              if (val === "all" || val === "buy" || val === "sell") {
                setFilterType(val);
              }
            }}
            spacing={0}
            className="rounded-lg bg-card p-0.5"
          >
            <ToggleGroupItem
              value="all"
              size="sm"
              className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
            >
              All
            </ToggleGroupItem>
            <ToggleGroupItem
              value="buy"
              size="sm"
              className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
            >
              Buys
            </ToggleGroupItem>
            <ToggleGroupItem
              value="sell"
              size="sm"
              className="h-7 rounded-md px-2.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
            >
              Sells and exits
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <Separator />

        <div className="divide-y divide-border">
          {filteredFilings.slice(0, 40).map((f) => {
            const isSell = f.type === "sell";
            const dotClass = f.isFullExit
              ? "bg-caution"
              : isSell
                ? "bg-negative"
                : "bg-positive";
            const label = f.isFullExit ? "Full exit" : isSell ? "Sell" : "Buy";

            return (
              <div
                key={f.id}
                onClick={() => onSelectEntityId(f.entityId)}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-3 py-3 text-xs tabular-nums transition-colors hover:bg-card/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex w-16 shrink-0 items-center gap-1.5 font-medium text-foreground">
                    <span className={cn("size-1.5 rounded-full", dotClass)} />
                    {label}
                  </span>

                  <span className="w-24 shrink-0 text-muted-foreground">
                    {fmtDateShort(f.dateMs)}
                  </span>

                  <span className="truncate font-medium text-foreground">
                    {f.entityName}
                  </span>
                  <span className="text-muted-foreground">{f.symbol}</span>
                </div>

                <div className="flex items-center gap-4">
                  <span
                    className={cn(
                      "font-medium",
                      isSell ? "text-negative" : "text-positive"
                    )}
                  >
                    {fmtSol(f.holdingNetChange, {
                      compact: true,
                      signed: true,
                    })}
                  </span>

                  <span className="hidden text-muted-foreground sm:inline">
                    {f.impliedPriceUsd !== null
                      ? fmtExactUsd(f.impliedPriceUsd)
                      : f.transactionValueUsd !== null
                        ? fmtCompactUsd(f.transactionValueUsd)
                        : "--"}
                  </span>

                  {f.sourceUrl ? (
                    <a
                      href={f.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline"
                    >
                      <ExternalLink className="size-3.5" strokeWidth={1.75} />
                      <span>{f.sourceHost}</span>
                    </a>
                  ) : (
                    <span className="text-muted-foreground/50">No link</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
