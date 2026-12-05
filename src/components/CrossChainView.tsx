"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtCompactUsd, fmtPct } from "@/lib/analytics/format";
import type { ChainBenchmark } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

interface CrossChainViewProps {
  benchmarks: ChainBenchmark[];
}

const CHART_CONFIG: ChartConfig = {
  drawdownPct: {
    label: "Net disclosed drawdown",
    color: "var(--negative)",
  },
};

export function CrossChainView({ benchmarks }: CrossChainViewProps) {
  const solBench = benchmarks.find((b) => b.chain === "solana");
  const btcBench = benchmarks.find((b) => b.chain === "bitcoin");
  const ethBench = benchmarks.find((b) => b.chain === "ethereum");

  const chartData = benchmarks.map((b) => ({
    name: `${b.label} (${b.ticker})`,
    drawdownPct: Number(b.disclosedDrawdownPct.toFixed(1)),
    drawdownUsd: b.disclosedDrawdownUsd,
    disclosedCompanies: b.disclosedCompanies,
    underwaterCompanies: b.underwaterCompanies,
  }));

  const maxAbs = Math.max(
    80,
    ...benchmarks.map((b) => Math.abs(b.disclosedDrawdownPct))
  );
  const bound = Math.ceil(maxAbs / 20) * 20;
  const xDomain: [number, number] = [-bound, bound];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5 px-5 py-5 sm:px-6 xl:h-full xl:overflow-y-auto">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-medium tracking-[-0.025em] text-foreground sm:text-2xl">
          Cross-chain corporate treasury stress
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Side-by-side audit of active disclosing public companies across
          CoinGecko&apos;s Solana, Ethereum, and Bitcoin treasury endpoints.
          Zero-balance exited and undisclosed firms are excluded from every
          chain.
        </p>
      </div>

      {/* Official shadcn ChartContainer + Recharts Horizontal Zero-Anchored BarChart */}
      <Card className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-foreground">
            Net disclosed return vs cost basis (0% parity axis)
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            Active disclosing cohorts only
          </span>
        </div>

        <ChartContainer
          config={CHART_CONFIG}
          className="aspect-auto h-[210px] w-full"
        >
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
            barCategoryGap="26%"
          >
            <CartesianGrid
              strokeDasharray="3 4"
              horizontal={false}
              stroke="rgba(237, 237, 237, 0.06)"
            />
            <XAxis
              type="number"
              domain={xDomain}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
              tick={{
                fill: "#8e8e93",
                fontFamily: "var(--font-geist-mono), monospace",
                fontSize: 11,
              }}
            />
            <YAxis
              type="category"
              dataKey="name"
              tickLine={false}
              axisLine={false}
              width={118}
              tick={{
                fill: "#ededed",
                fontFamily: "var(--font-geist), sans-serif",
                fontSize: 13,
              }}
            />
            <ReferenceLine
              x={0}
              stroke="rgba(237, 237, 237, 0.35)"
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
            <ChartTooltip
              cursor={{ fill: "rgba(237, 237, 237, 0.04)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as {
                  name: string;
                  drawdownPct: number;
                  drawdownUsd: number;
                  disclosedCompanies: number;
                  underwaterCompanies: number;
                };
                return (
                  <div className="flex flex-col gap-1 rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
                    <span className="font-medium text-foreground">
                      {d.name}
                    </span>
                    <span
                      className={cn(
                        "font-mono font-medium tabular-nums",
                        d.drawdownPct >= 0 ? "text-positive" : "text-negative"
                      )}
                    >
                      {fmtPct(d.drawdownPct, { signed: true })} (
                      {fmtCompactUsd(d.drawdownUsd, { signed: true })})
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {d.underwaterCompanies} of {d.disclosedCompanies} below
                      basis
                    </span>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="drawdownPct"
              radius={[4, 4, 4, 4]}
              barSize={26}
              isAnimationActive={false}
            >
              {chartData.map((row) => (
                <Cell
                  key={row.name}
                  fill={
                    row.drawdownPct >= 0 ? "var(--positive)" : "var(--negative)"
                  }
                  fillOpacity={0.85}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>

        {solBench && ethBench && btcBench && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Solana active disclosing treasuries sit at{" "}
            <span className="font-mono font-medium text-negative">
              {fmtPct(solBench.disclosedDrawdownPct, { signed: true })}
            </span>{" "}
            ({solBench.underwaterCompanies} of {solBench.disclosedCompanies}{" "}
            below basis), compared with Ethereum at{" "}
            <span className="font-mono font-medium text-foreground">
              {fmtPct(ethBench.disclosedDrawdownPct, { signed: true })}
            </span>{" "}
            and Bitcoin at{" "}
            <span className="font-mono font-medium text-foreground">
              {fmtPct(btcBench.disclosedDrawdownPct, { signed: true })}
            </span>
            .
          </p>
        )}
      </Card>

      {/* Cohort Comparison Table */}
      <Card className="overflow-hidden rounded-xl border border-border bg-card shadow-none">
        <div className="px-5 py-3.5">
          <h2 className="text-sm font-medium text-foreground">
            Public treasury cohorts
          </h2>
        </div>

        <Separator />

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="pl-5 text-xs font-medium text-muted-foreground">
                  Network
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Tracked firms
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Active disclosing
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Below parity
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Disclosed cost basis
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Current value
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Net P&amp;L
                </TableHead>
                <TableHead className="pr-5 text-right text-xs font-medium text-muted-foreground">
                  Supply share
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="font-mono text-xs tabular-nums">
              {benchmarks.map((b) => (
                <TableRow
                  key={b.chain}
                  className="border-border hover:bg-secondary/45"
                >
                  <TableCell className="pl-5 font-sans font-medium text-foreground">
                    {b.label}{" "}
                    <span className="font-mono text-xs font-normal text-muted-foreground">
                      {b.ticker}
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-foreground">
                    {b.totalCompanies}
                  </TableCell>
                  <TableCell className="text-right text-foreground">
                    {b.disclosedCompanies}
                  </TableCell>
                  <TableCell className="text-right text-foreground">
                    {b.underwaterCompanies}/{b.disclosedCompanies} (
                    {fmtPct(b.pctDisclosedUnderwater, { decimals: 0 })})
                  </TableCell>
                  <TableCell className="text-right text-foreground">
                    {fmtCompactUsd(b.disclosedEntryValueUsd)}
                  </TableCell>
                  <TableCell className="text-right text-foreground">
                    {fmtCompactUsd(b.disclosedCurrentValueUsd)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right font-medium",
                      b.disclosedDrawdownUsd >= 0
                        ? "text-positive"
                        : "text-negative"
                    )}
                  >
                    {fmtCompactUsd(b.disclosedDrawdownUsd, { signed: true })} (
                    {fmtPct(b.disclosedDrawdownPct, { signed: true })})
                  </TableCell>
                  <TableCell className="pr-5 text-right text-muted-foreground">
                    {fmtPct(b.pctOfSupplyHeld, { decimals: 2 })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
