"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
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
  formatPoolSubLabel,
  formatTickerRegion,
  parsePoolLabel,
} from "@/lib/analytics/format";
import type {
  AnalyzedCompany,
  DexPoolSummary,
  ParitySnapshot,
} from "@/lib/analytics/types";
import { getCompanyKey } from "@/components/OverviewStage";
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
  const [sortBy, setSortBy] = useState<SortField>("overhang");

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
    <section
      aria-label="Solana DEX liquidity and exit overhang"
      className="flex min-w-0 flex-col gap-7"
    >
      {/* Open Hero Stage */}
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">
          Aggregate corporate SOL overhang vs top on-chain pools
        </span>
        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1 tabular-nums">
          <span className="text-[40px] font-medium leading-none tracking-[-0.03em] text-foreground sm:text-[48px]">
            {fmtMultiple(snapshot.aggregateDexOverhangRatio)}
          </span>
          <span className="text-sm text-muted-foreground">
            {fmtCompactUsd(snapshot.totalSimulatedValueUsd)} corporate value vs{" "}
            {fmtCompactUsd(snapshot.topSolDexTvlUsd)} top SOL pool TVL at{" "}
            {fmtExactUsd(snapshot.simulatedSolPriceUsd)}
          </span>
        </div>
      </div>

      {/* Hairline Pool Depth List (Zero Heavy Card Grid) */}
      <div className="flex flex-col gap-3 border-y border-border py-5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <h2 className="text-[15px] font-medium text-foreground">
            Top Solana SOL/USDC and SOL/USDT pools
          </h2>
          <span>Data provided by CoinGecko</span>
        </div>

        <div className="divide-y divide-border">
          {topSolDexPools.map((pool) => {
            const widthPct = Math.max(4, (pool.tvlUsd / maxPoolTvl) * 100);
            const { pair, feeTier } = parsePoolLabel(pool.name);
            const subLabel = formatPoolSubLabel(pool.dex, feeTier, pool.address);
            return (
              <div
                key={pool.address}
                className="grid grid-cols-1 items-center gap-3 py-3 text-xs tabular-nums sm:grid-cols-[minmax(200px,240px)_minmax(0,1fr)_185px]"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium text-foreground">{pair}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {subLabel}
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-foreground/75"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className="font-medium text-foreground">
                    {fmtCompactUsd(pool.tvlUsd)}
                  </span>
                  <span className="text-muted-foreground">
                    24h {fmtCompactUsd(pool.volume24hUsd)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Overhang Ledger */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[15px] font-medium text-foreground">
              Company exit overhang ledger
            </h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {rows.length} of {snapshot.totalCompanies} companies
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-44">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.75}
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="h-8 bg-card pl-8 text-xs"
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
              className="rounded-lg bg-card p-0.5"
            >
              <ToggleGroupItem
                value="overhang"
                size="sm"
                className="h-7 rounded-md px-2 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
              >
                Overhang
              </ToggleGroupItem>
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
            </ToggleGroup>
          </div>
        </div>

        <Separator />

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
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Supply share
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Break-even
                </TableHead>
                <TableHead className="text-right text-xs font-medium text-muted-foreground">
                  Parity
                </TableHead>
                <TableHead className="pr-2 text-right text-xs font-medium text-muted-foreground">
                  DEX overhang
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className="text-xs tabular-nums">
              {rows.map((c) => {
                const key = getCompanyKey(c);
                const isSelected = key === selectedKey;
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
                        <span className="text-[13px] font-medium text-foreground">
                          {c.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatTickerRegion(c.symbol, c.country)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 text-right font-medium text-foreground">
                      {c.status === "exited"
                        ? "0 SOL"
                        : fmtSol(c.totalHoldings, { compact: true })}
                    </TableCell>
                    <TableCell className="py-3 text-right text-muted-foreground">
                      {fmtPct(c.pctOfLiveSupply, { decimals: 2 })}
                    </TableCell>
                    <TableCell className="py-3 text-right text-muted-foreground">
                      {fmtExactUsd(c.breakEvenUsd)}
                    </TableCell>
                    <TableCell className="py-3 text-right text-muted-foreground">
                      {fmtParityRatio(c.parityRatio)}
                    </TableCell>
                    <TableCell className="py-3 pr-2 text-right font-medium text-foreground">
                      {fmtMultiple(c.dexOverhangRatio)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  );
}
