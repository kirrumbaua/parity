"use client";

import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { ParityLockup } from "@/components/ParityMark";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { Separator } from "@/components/ui/separator";
import { simulateParity } from "@/lib/analytics/parity";
import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtParityRatio,
  fmtPct,
} from "@/lib/analytics/format";
import type { TreasuryOverviewPayload } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

interface EmbedParityViewProps {
  initialData: TreasuryOverviewPayload;
}

const CHART_CONFIG: ChartConfig = {
  pnlPct: {
    label: "Return vs break-even",
    color: "var(--positive)",
  },
};

export function EmbedParityView({ initialData }: EmbedParityViewProps) {
  const [simPrice, setSimPrice] = useState<number>(() =>
    Number(initialData.solPriceUsd.toFixed(2))
  );

  const snapshot = useMemo(
    () =>
      simulateParity(
        initialData.companies,
        simPrice,
        initialData.supply.circulatingSol,
        initialData.topSolDexTvlUsd
      ),
    [
      initialData.companies,
      initialData.supply.circulatingSol,
      initialData.topSolDexTvlUsd,
      simPrice,
    ]
  );

  const chartData = useMemo(
    () =>
      [...snapshot.disclosedCompanies]
        .sort((a, b) => b.totalHoldings - a.totalHoldings)
        .map((c) => ({
          ticker: c.symbol.split(".")[0] || c.symbol,
          name: c.name,
          pnlPct: Number((c.unrealizedPnlPct ?? 0).toFixed(1)),
          pnlUsd: c.unrealizedPnlUsd ?? 0,
          breakEvenUsd: c.breakEvenUsd ?? 0,
        })),
    [snapshot.disclosedCompanies]
  );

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

  const presets = [
    { label: "Spot", value: Number(initialData.solPriceUsd.toFixed(2)) },
    { label: "$100", value: 100 },
    { label: "$150", value: 150 },
    { label: "$230", value: 230 },
  ];

  const isPositive = snapshot.disclosedUnrealizedPnlUsd >= 0;

  return (
    <main className="flex min-h-screen flex-col justify-between gap-4 bg-background p-5 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ParityLockup markSize={18} wordmarkClassName="text-sm" />
          <Separator orientation="vertical" className="h-4" />
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <span className="text-muted-foreground">SOL</span>
            <span className="font-medium text-foreground">
              {fmtExactUsd(simPrice)}
            </span>
            <span
              className={cn(
                "font-medium",
                isPositive ? "text-positive" : "text-negative"
              )}
            >
              {fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, {
                signed: true,
              })}{" "}
              ({fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {presets.map((p) => {
            const active = Math.abs(simPrice - p.value) < 0.75;
            return (
              <Button
                key={p.label}
                type="button"
                variant={active ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setSimPrice(p.value)}
                className="h-7 px-2 text-xs tabular-nums"
              >
                {p.label}
              </Button>
            );
          })}
        </div>
      </div>

      <Separator />

      <div className="flex flex-1 flex-col justify-center">
        <ChartContainer
          config={CHART_CONFIG}
          className="aspect-auto h-[260px] w-full"
        >
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 8, left: -8, bottom: 0 }}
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
              tickMargin={8}
              tick={{
                fill: "#a1a1a6",
                fontFamily: "var(--font-inter), sans-serif",
                fontSize: 11,
              }}
            />
            <YAxis
              domain={yDomain}
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
              tick={{
                fill: "#8e8e93",
                fontFamily: "var(--font-inter), sans-serif",
                fontSize: 11,
              }}
            />
            <ReferenceLine
              y={0}
              stroke="rgba(237, 237, 237, 0.3)"
              strokeDasharray="4 4"
            />
            <ChartTooltip
              cursor={{ fill: "rgba(237, 237, 237, 0.04)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as {
                  name: string;
                  pnlPct: number;
                  pnlUsd: number;
                  breakEvenUsd: number;
                };
                return (
                  <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs tabular-nums shadow-lg">
                    <div className="font-medium text-foreground">{d.name}</div>
                    <div className="mt-1 text-muted-foreground">
                      Break-even {fmtExactUsd(d.breakEvenUsd)}
                    </div>
                    <div
                      className={cn(
                        "font-medium",
                        d.pnlPct >= 0 ? "text-positive" : "text-negative"
                      )}
                    >
                      {fmtCompactUsd(d.pnlUsd, { signed: true })} (
                      {fmtPct(d.pnlPct, { signed: true })})
                    </div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="pnlPct"
              radius={[5, 5, 5, 5]}
              maxBarSize={56}
              minPointSize={4}
              isAnimationActive={false}
            >
              {chartData.map((row) => (
                <Cell
                  key={row.ticker}
                  fill={row.pnlPct >= 0 ? "var(--positive)" : "var(--negative)"}
                  fillOpacity={0.85}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>

      <Separator />

      <footer className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
        <span>
          Weighted parity {fmtExactUsd(snapshot.weightedBreakEvenUsd)} (
          {fmtParityRatio(snapshot.weightedParityRatio)}) · Data provided by{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            CoinGecko
          </a>
        </span>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-foreground/90 hover:underline"
        >
          Open Parity
          <ExternalLink className="size-3.5" strokeWidth={1.75} />
        </a>
      </footer>
    </main>
  );
}
