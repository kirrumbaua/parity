"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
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
    <div className="flex min-w-0 flex-1 flex-col gap-5 px-5 py-5 sm:px-6 xl:h-full xl:overflow-y-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-medium tracking-[-0.025em] text-foreground sm:text-2xl">
            Solana DEX depth and corporate exit overhang
          </h1>
          <p className="text-sm text-muted-foreground">
            Top live SOL/USDC and SOL/USDT pool reserves compared against
            corporate holdings at{" "}
            <span className="font-mono text-foreground">
              {fmtExactUsd(snapshot.simulatedSolPriceUsd)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-5 font-mono tabular-nums">
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-sans text-xs text-muted-foreground">
              Top pools TVL
            </span>
            <span className="text-base font-medium text-foreground">
              {fmtCompactUsd(snapshot.topSolDexTvlUsd)}
            </span>
          </div>
          <Separator orientation="vertical" className="h-8" />
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-sans text-xs text-muted-foreground">
              Corporate overhang
            </span>
            <span className="text-base font-medium text-foreground">
              {fmtMultiple(snapshot.aggregateDexOverhangRatio)}
            </span>
          </div>
        </div>
      </div>

      {/* Live On-Chain Pool Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {topSolDexPools.map((pool) => {
          const widthPct = Math.max(6, (pool.tvlUsd / maxPoolTvl) * 100);
          return (
            <Card
              key={pool.address}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs font-medium text-foreground">
                  {pool.name}
                </span>
                <Badge
                  variant="secondary"
                  className="shrink-0 rounded-md font-mono text-[11px] font-normal text-muted-foreground"
                >
                  {pool.dex}
                </Badge>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-foreground/75"
                  style={{ width: `${widthPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between font-mono text-xs tabular-nums text-muted-foreground">
                <span>TVL {fmtCompactUsd(pool.tvlUsd)}</span>
                <span>24h vol {fmtCompactUsd(pool.volume24hUsd)}</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Full 24-Entity Ledger Table */}
      <Card className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-sm font-medium text-foreground">
              Corporate treasury ledger
            </h2>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {rows.length} of {snapshot.totalCompanies} companies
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
                className="h-8 bg-background pl-8 text-xs"
              />
            </div>

            <ToggleGroup
              type="single"
              value={sortBy}
              onValueChange={(val) => {
                if (
                  val === "holdings" ||
                  val === "breakEven" ||
                  val === "pnl" ||
                  val === "overhang"
                ) {
                  setSortBy(val);
                }
              }}
              spacing={0}
              className="rounded-lg bg-background p-0.5"
            >
              <ToggleGroupItem
                value="holdings"
                size="sm"
                className="h-7 rounded-md px-2 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                Holdings
              </ToggleGroupItem>
              <ToggleGroupItem
                value="breakEven"
                size="sm"
                className="h-7 rounded-md px-2 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                Break-even
              </ToggleGroupItem>
              <ToggleGroupItem
                value="pnl"
                size="sm"
                className="h-7 rounded-md px-2 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                P&amp;L
              </ToggleGroupItem>
              <ToggleGroupItem
                value="overhang"
                size="sm"
                className="h-7 rounded-md px-2 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                Overhang
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        <Separator />

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="pl-5 text-xs font-medium text-muted-foreground">
                  Company
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Holdings
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Supply share
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Cost basis
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Break-even
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Parity
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Unrealized P&amp;L
                </TableHead>
                <TableHead className="pr-5 text-right text-xs font-medium text-muted-foreground">
                  Overhang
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
                      "cursor-pointer border-border transition-colors",
                      isSelected ? "bg-secondary" : "hover:bg-secondary/45"
                    )}
                  >
                    <TableCell className="pl-5 font-sans">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">
                          {c.name}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                          <span>{c.symbol}</span>
                          <span>{c.country}</span>
                        </div>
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
                        <span className="text-caution">
                          Exited ({fmtCompactUsd(c.historicalEntryValueUsd)})
                        </span>
                      ) : c.entryValueUsd !== null ? (
                        <span className="text-foreground">
                          {fmtCompactUsd(c.entryValueUsd)}
                        </span>
                      ) : (
                        <span className="font-sans text-muted-foreground">
                          Undisclosed
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {fmtExactUsd(c.breakEvenUsd)}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {fmtParityRatio(c.parityRatio)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-medium",
                        c.status === "above_parity" && "text-positive",
                        c.status === "below_parity" && "text-negative",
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
                    <TableCell className="pr-5 text-right text-foreground">
                      {fmtMultiple(c.dexOverhangRatio)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
