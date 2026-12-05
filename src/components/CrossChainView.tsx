"use client";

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

export function CrossChainView({ benchmarks }: CrossChainViewProps) {
  const maxAbsPct = Math.max(
    80,
    ...benchmarks.map((b) => Math.abs(b.disclosedDrawdownPct))
  );

  const solBench = benchmarks.find((b) => b.chain === "solana");
  const btcBench = benchmarks.find((b) => b.chain === "bitcoin");
  const ethBench = benchmarks.find((b) => b.chain === "ethereum");

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 xl:h-full xl:overflow-y-auto">
      {/* Zero-Anchored Calibrated Drawdown Comparison */}
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-[#0b1013] p-5">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
            Cross-Chain Corporate Treasury Stress: SOL vs ETH vs BTC
          </h1>
          <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
            Side-by-side audit of active public companies with disclosed cost
            basis across CoinGecko&apos;s Solana, Ethereum, and Bitcoin treasury
            endpoints. Exited (0-balance) and undisclosed firms are excluded
            from every chain&apos;s active drawdown denominator.
          </p>
        </div>

        {/* Calibrated Zero-Anchored Divergence Strip (Zero Bootstrap Progress Bars) */}
        <div className="flex flex-col gap-4 rounded-md border border-border bg-[#0e1419] p-4">
          <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
            <span>Net Disclosed Drawdown / Gain (0% Parity Axis)</span>
            <span>Scale: -{Math.round(maxAbsPct)}% to +{Math.round(maxAbsPct)}%</span>
          </div>

          <div className="flex flex-col gap-4">
            {benchmarks.map((b) => {
              const pct = b.disclosedDrawdownPct;
              const isPositive = pct >= 0;
              const barPct = Math.min(48, (Math.abs(pct) / maxAbsPct) * 48);

              return (
                <div
                  key={b.chain}
                  className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[150px_minmax(0,1fr)_140px]"
                >
                  <div className="flex items-center justify-between sm:justify-start sm:gap-2">
                    <span className="font-display text-sm font-semibold text-foreground">
                      {b.label}
                    </span>
                    <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {b.ticker}
                    </span>
                  </div>

                  {/* Diverging bar anchored around 50% center zero-axis with dark neutral separation */}
                  <div className="relative h-8 w-full overflow-hidden rounded border border-border/70 bg-[#070b0e]">
                    {/* Center 0% parity axis inside neutral dark buffer */}
                    <div
                      className="absolute inset-y-0 left-1/2 z-10 w-px -translate-x-1/2 bg-parity-cyan/70"
                      aria-hidden="true"
                    />
                    {isPositive ? (
                      <div
                        className="absolute top-1.5 bottom-1.5 rounded-r-xs bg-parity-above/85"
                        style={{
                          left: "calc(50% + 4px)",
                          width: `calc(${barPct}% - 4px)`,
                        }}
                      />
                    ) : (
                      <div
                        className="absolute top-1.5 bottom-1.5 rounded-l-xs bg-parity-below/85"
                        style={{
                          right: "calc(50% + 4px)",
                          width: `calc(${barPct}% - 4px)`,
                        }}
                      />
                    )}
                  </div>

                  <div className="flex items-baseline justify-between font-mono tabular-nums sm:flex-col sm:items-end">
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        isPositive ? "text-parity-above" : "text-parity-below"
                      )}
                    >
                      {fmtPct(pct, { signed: true })}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {fmtCompactUsd(b.disclosedDrawdownUsd, { signed: true })}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Axis Scale Ticks aligned with bar column */}
            <div className="hidden grid-cols-[150px_minmax(0,1fr)_140px] items-center gap-2 font-mono text-[10px] tabular-nums text-muted-foreground/80 sm:grid">
              <span />
              <div className="flex items-center justify-between">
                <span>-{Math.round(maxAbsPct)}%</span>
                <span className="text-parity-cyan">0% Parity</span>
                <span>+{Math.round(maxAbsPct)}%</span>
              </div>
              <span />
            </div>
          </div>
        </div>

        {/* Grounded Takeaway Sentence */}
        {solBench && ethBench && btcBench && (
          <div className="rounded-md border border-border bg-[#0d1318] px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">
              Cohort Readout:{" "}
            </span>
            Among active disclosing corporate treasuries, Solana shows{" "}
            <span className="font-mono font-medium text-parity-below">
              {fmtPct(solBench.pctDisclosedUnderwater, { decimals: 0 })}
            </span>{" "}
            of firms below cost basis ({solBench.underwaterCompanies}/
            {solBench.disclosedCompanies}) at{" "}
            <span className="font-mono font-medium text-parity-below">
              {fmtPct(solBench.disclosedDrawdownPct, { signed: true })}
            </span>{" "}
            net drawdown, compared with Ethereum at{" "}
            <span className="font-mono font-medium text-foreground">
              {fmtPct(ethBench.disclosedDrawdownPct, { signed: true })}
            </span>{" "}
            ({ethBench.underwaterCompanies}/{ethBench.disclosedCompanies} below
            basis) and Bitcoin at{" "}
            <span className="font-mono font-medium text-foreground">
              {fmtPct(btcBench.disclosedDrawdownPct, { signed: true })}
            </span>{" "}
            ({btcBench.underwaterCompanies}/{btcBench.disclosedCompanies} below
            basis).
          </div>
        )}
      </div>

      {/* Side-by-Side Metrics Table */}
      <div className="overflow-hidden rounded-lg border border-border bg-[#0b1013]">
        <div className="border-b border-border bg-[#0d1318] px-4 py-2.5">
          <h2 className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-foreground/90">
            CoinGecko Public Treasury Cohort Comparison
          </h2>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-[11px] text-muted-foreground">
                  Network
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Tracked Firms
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Active Disclosing
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Below Parity
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Disclosed Cost Basis
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Disclosed Current Value
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Net P&amp;L
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  % Supply Held
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="font-mono text-xs tabular-nums">
              {benchmarks.map((b) => (
                <TableRow
                  key={b.chain}
                  className="border-border/60 hover:bg-[#0e1419]"
                >
                  <TableCell className="font-sans font-semibold text-foreground">
                    {b.label}{" "}
                    <span className="font-mono text-[11px] font-normal text-muted-foreground">
                      ({b.ticker})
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
                      "text-right font-semibold",
                      b.disclosedDrawdownUsd >= 0
                        ? "text-parity-above"
                        : "text-parity-below"
                    )}
                  >
                    {fmtCompactUsd(b.disclosedDrawdownUsd, { signed: true })} (
                    {fmtPct(b.disclosedDrawdownPct, { signed: true })})
                  </TableCell>
                  <TableCell className="text-right text-parity-cyan">
                    {fmtPct(b.pctOfSupplyHeld, { decimals: 2 })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
