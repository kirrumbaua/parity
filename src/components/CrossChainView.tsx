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
    <section
      aria-label="Cross-chain corporate treasury comparison"
      className="mx-auto flex max-w-4xl flex-col gap-8"
    >
      {/* Open Editorial Header */}
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">
          Cross-chain corporate balance sheets
        </span>
        <h1 className="text-2xl font-medium tracking-[-0.025em] text-foreground sm:text-3xl">
          Solana treasuries carry the steepest corporate drawdown
        </h1>
        {solBench && ethBench && btcBench && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Active disclosing Solana corporate treasuries sit at{" "}
            <span className="font-medium text-negative">
              {fmtPct(solBench.disclosedDrawdownPct, { signed: true })}
            </span>{" "}
            ({solBench.underwaterCompanies} of {solBench.disclosedCompanies}{" "}
            below basis), compared with Ethereum at{" "}
            <span className="font-medium text-foreground">
              {fmtPct(ethBench.disclosedDrawdownPct, { signed: true })}
            </span>{" "}
            and Bitcoin at{" "}
            <span className="font-medium text-foreground">
              {fmtPct(btcBench.disclosedDrawdownPct, { signed: true })}
            </span>
            . Zero-balance exited and undisclosed firms are excluded from every
            chain.
          </p>
        )}
      </div>

      {/* Open Full-Width Horizontal Divergence Chart (Zero Card Wrapper) */}
      <div className="flex flex-col gap-4 border-y border-border py-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <h2 className="text-[15px] font-medium text-foreground">
            Net disclosed return vs cost basis (0% parity axis)
          </h2>
          <span>Active disclosing cohorts · Data provided by CoinGecko</span>
        </div>

        <div className="h-[220px] w-full">
          <ChartContainer
            config={CHART_CONFIG}
            className="aspect-auto h-full w-full"
          >
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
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
                  fontFamily: "var(--font-inter), sans-serif",
                  fontSize: 11,
                }}
              />
              <YAxis
                type="category"
                dataKey="name"
                tickLine={false}
                axisLine={false}
                width={122}
                tick={{
                  fill: "#ededed",
                  fontFamily: "var(--font-inter), sans-serif",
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
                    <div className="flex flex-col gap-1 rounded-xl border border-border bg-popover px-3.5 py-2.5 text-xs tabular-nums shadow-lg">
                      <span className="font-medium text-foreground">
                        {d.name}
                      </span>
                      <span
                        className={cn(
                          "font-medium",
                          d.drawdownPct >= 0 ? "text-positive" : "text-negative"
                        )}
                      >
                        {fmtPct(d.drawdownPct, { signed: true })} (
                        {fmtCompactUsd(d.drawdownUsd, { signed: true })})
                      </span>
                      <span className="text-muted-foreground">
                        {d.underwaterCompanies} of {d.disclosedCompanies} below
                        cost basis
                      </span>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="drawdownPct"
                radius={[5, 5, 5, 5]}
                barSize={28}
                isAnimationActive={false}
              >
                {chartData.map((row) => (
                  <Cell
                    key={row.name}
                    fill={
                      row.drawdownPct >= 0
                        ? "var(--positive)"
                        : "var(--negative)"
                    }
                    fillOpacity={0.85}
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        </div>
      </div>

      {/* Open Cohort Breakdown Table */}
      <div className="flex flex-col gap-3">
        <h2 className="text-[15px] font-medium text-foreground">
          Public treasury cohort summary
        </h2>
        <Separator />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="pl-2 text-xs font-medium text-muted-foreground">
                  Network
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Tracked
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Disclosing
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Below parity
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Cost basis
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Current value
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Net P&amp;L
                </TableHead>
                <TableHead className="pr-2 text-right text-xs font-medium text-muted-foreground">
                  Supply share
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs tabular-nums">
              {benchmarks.map((b) => (
                <TableRow
                  key={b.chain}
                  className="border-border hover:bg-card/60"
                >
                  <TableCell className="py-3.5 pl-2 font-medium text-foreground">
                    {b.label}{" "}
                    <span className="font-normal text-muted-foreground">
                      {b.ticker}
                    </span>
                  </TableCell>
                  <TableCell className="py-3.5 text-right text-foreground">
                    {b.totalCompanies}
                  </TableCell>
                  <TableCell className="py-3.5 text-right text-foreground">
                    {b.disclosedCompanies}
                  </TableCell>
                  <TableCell className="py-3.5 text-right text-foreground">
                    {b.underwaterCompanies}/{b.disclosedCompanies} (
                    {fmtPct(b.pctDisclosedUnderwater, { decimals: 0 })})
                  </TableCell>
                  <TableCell className="py-3.5 text-right text-foreground">
                    {fmtCompactUsd(b.disclosedEntryValueUsd)}
                  </TableCell>
                  <TableCell className="py-3.5 text-right text-foreground">
                    {fmtCompactUsd(b.disclosedCurrentValueUsd)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "py-3.5 text-right font-medium",
                      b.disclosedDrawdownUsd >= 0
                        ? "text-positive"
                        : "text-negative"
                    )}
                  >
                    {fmtCompactUsd(b.disclosedDrawdownUsd, { signed: true })} (
                    {fmtPct(b.disclosedDrawdownPct, { signed: true })})
                  </TableCell>
                  <TableCell className="py-3.5 pr-2 text-right text-muted-foreground">
                    {fmtPct(b.pctOfSupplyHeld, { decimals: 2 })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  );
}
