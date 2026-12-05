"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, FileText, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtMultiple,
  fmtParityRatio,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import type {
  AnalyzedCompany,
  DexPoolSummary,
  ParitySnapshot,
} from "@/lib/analytics/types";
import { getCompanyKey } from "@/components/EntityRail";
import { cn } from "@/lib/utils";

interface LiquidityViewProps {
  snapshot: ParitySnapshot;
  topSolDexPools: DexPoolSummary[];
  selectedKey: string;
  onSelectCompany: (company: AnalyzedCompany) => void;
}

type SortField = "holdings" | "breakEven" | "pnl" | "overhang";

export function LiquidityView({
  snapshot,
  topSolDexPools,
  selectedKey,
  onSelectCompany,
}: LiquidityViewProps) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortField>("holdings");

  const maxPoolTvl = useMemo(() => {
    return topSolDexPools.reduce((max, p) => Math.max(max, p.tvlUsd), 1);
  }, [topSolDexPools]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = snapshot.companies.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "breakEven") {
        return (b.breakEvenUsd ?? -1) - (a.breakEvenUsd ?? -1);
      }
      if (sortBy === "pnl") {
        return (a.unrealizedPnlUsd ?? 1e15) - (b.unrealizedPnlUsd ?? 1e15);
      }
      if (sortBy === "overhang") {
        return (b.dexOverhangRatio ?? -1) - (a.dexOverhangRatio ?? -1);
      }
      return b.totalHoldings - a.totalHoldings;
    });
  }, [snapshot.companies, query, sortBy]);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 xl:h-full xl:overflow-y-auto">
      {/* On-Chain Solana DEX Depth vs Corporate Overhang */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-[#0b1013] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h1 className="font-display text-base font-semibold tracking-[-0.015em] text-foreground">
              Solana DEX Pool Depth vs Corporate Exit Overhang
            </h1>
            <p className="text-xs text-muted-foreground">
              Live top SOL/USDC and SOL/USDT pools via CoinGecko On-Chain DEX
              API compared against corporate SOL market value at{" "}
              <span className="font-mono text-foreground">
                {fmtExactUsd(snapshot.simulatedSolPriceUsd)}
              </span>
              .
            </p>
          </div>

          <div className="flex items-center gap-4 font-mono tabular-nums">
            <div className="flex flex-col items-end">
              <span className="font-sans text-[10px] text-muted-foreground">
                Top SOL Pools TVL
              </span>
              <span className="text-sm font-semibold text-parity-cyan">
                {fmtCompactUsd(snapshot.topSolDexTvlUsd)}
              </span>
            </div>
            <div className="h-7 w-px bg-border" />
            <div className="flex flex-col items-end">
              <span className="font-sans text-[10px] text-muted-foreground">
                Corporate Overhang
              </span>
              <span className="text-sm font-semibold text-foreground">
                {fmtMultiple(snapshot.aggregateDexOverhangRatio)}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {topSolDexPools.map((pool) => {
            const widthPct = Math.max(6, (pool.tvlUsd / maxPoolTvl) * 100);
            return (
              <div
                key={pool.address}
                className="flex flex-col gap-1.5 rounded-md border border-border bg-[#0e1419] px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-medium text-foreground">
                    {pool.name}
                  </span>
                  <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                    {pool.dex}
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#171d21]">
                  <div
                    className="h-full rounded-full bg-parity-cyan"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
                  <span>TVL {fmtCompactUsd(pool.tvlUsd)}</span>
                  <span>24h Vol {fmtCompactUsd(pool.volume24hUsd)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Complete 24-Company Treasury & Overhang Ledger */}
      <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-[#0b1013]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#0d1318] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-foreground/90">
              Full Corporate Treasury Ledger
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {rows.length} of {snapshot.totalCompanies} entities
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search entity..."
                className="h-7 border-border bg-background pl-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-1 rounded-md border border-border bg-background p-0.5 font-mono text-[11px]">
              {(
                [
                  { id: "holdings", label: "SOL" },
                  { id: "breakEven", label: "Break-Even" },
                  { id: "pnl", label: "P&L" },
                  { id: "overhang", label: "Overhang" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded px-2 py-0.5 transition-colors",
                    sortBy === opt.id
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <ArrowUpDown className="size-2.5" />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-[11px] text-muted-foreground">
                  Company
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Holdings
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  % Supply
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Cost Basis
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Break-Even
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Parity
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Simulated P&amp;L
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  DEX Overhang
                </TableHead>
                <TableHead className="text-right text-[11px] text-muted-foreground">
                  Dossier
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className="font-mono text-xs tabular-nums">
              {rows.map((c) => {
                const key = getCompanyKey(c);
                const isSelected = key === selectedKey;
                return (
                  <TableRow
                    key={key}
                    onClick={() => onSelectCompany(c)}
                    className={cn(
                      "cursor-pointer border-border/60 transition-colors",
                      isSelected ? "bg-[#131c22]" : "hover:bg-[#0e1419]"
                    )}
                  >
                    <TableCell className="font-sans">
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">
                          {c.name}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {c.symbol} · {c.country}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {c.status === "exited"
                        ? "0 SOL"
                        : fmtSol(c.totalHoldings, { compact: true })}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {fmtPct(c.pctOfLiveSupply, { decimals: 2 })}
                    </TableCell>
                    <TableCell className="text-right">
                      {c.status === "exited" ? (
                        <span className="text-parity-warn">
                          Exited ({fmtCompactUsd(c.historicalEntryValueUsd)})
                        </span>
                      ) : c.entryValueUsd !== null ? (
                        <span className="text-foreground">
                          {fmtCompactUsd(c.entryValueUsd)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          Undisclosed
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {fmtExactUsd(c.breakEvenUsd)}
                    </TableCell>
                    <TableCell className="text-right text-parity-cyan">
                      {fmtParityRatio(c.parityRatio)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-medium",
                        c.status === "above_parity" && "text-parity-above",
                        c.status === "below_parity" && "text-parity-below",
                        (c.status === "undisclosed" || c.status === "exited") &&
                          "text-muted-foreground"
                      )}
                    >
                      {c.unrealizedPnlUsd !== null
                        ? `${fmtCompactUsd(c.unrealizedPnlUsd, { signed: true })} (${fmtPct(c.unrealizedPnlPct, { signed: true })})`
                        : c.status === "exited"
                          ? "Closed"
                          : "--"}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {fmtMultiple(c.dexOverhangRatio)}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="inline-flex items-center gap-1 text-[11px] text-parity-cyan">
                        <FileText className="size-3" />
                        Inspect
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
