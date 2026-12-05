"use client";

import { useMemo, useState } from "react";
import { FileText, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { fmtCompactUsd, fmtParityRatio, fmtSol } from "@/lib/analytics/format";
import type { AnalyzedCompany } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

type RailFilter = "all" | "disclosed" | "undisclosed" | "exited";

interface EntityRailProps {
  companies: AnalyzedCompany[];
  selectedKey: string;
  entityIdsWithFilings: Set<string>;
  activeCount: number;
  exitedCount: number;
  onSelectCompany: (company: AnalyzedCompany) => void;
  className?: string;
}

export function getCompanyKey(company: {
  entityId: string | null;
  symbol: string;
  name: string;
}): string {
  return company.entityId ?? `${company.symbol}:${company.name}`;
}

export function EntityRail({
  companies,
  selectedKey,
  entityIdsWithFilings,
  activeCount,
  exitedCount,
  onSelectCompany,
  className,
}: EntityRailProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RailFilter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter((c) => {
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
  }, [companies, filter, query]);

  const filters: { id: RailFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "disclosed", label: "Disclosed" },
    { id: "undisclosed", label: "Undisclosed" },
    { id: "exited", label: "Exited" },
  ];

  return (
    <aside
      aria-label="Tracked corporate treasuries"
      className={cn(
        "flex flex-col border-b border-border bg-[#0b1013] xl:h-full xl:border-r xl:border-b-0 xl:overflow-hidden",
        className
      )}
    >
      {/* Rail Header */}
      <div className="flex flex-col gap-2.5 border-b border-border px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="whitespace-nowrap font-display text-xs font-semibold tracking-[-0.01em] text-foreground/90">
            Treasuries
          </h2>
          <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
            {activeCount} active · {exitedCount} exited
          </span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter company or ticker..."
            aria-label="Filter tracked companies"
            className="h-8 border-border bg-[#0e1419] pl-8 text-xs text-foreground placeholder:text-muted-foreground/70 focus-visible:border-parity-cyan focus-visible:ring-0"
          />
        </div>

        <div
          className="grid grid-cols-4 gap-1 rounded-md border border-border bg-[#0e1419] p-0.5"
          role="group"
          aria-label="Filter by disclosure status"
        >
          {filters.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  "rounded px-1.5 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "bg-[#171d21] text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Entity Watchlist */}
      <div className="flex max-h-[340px] flex-1 flex-col divide-y divide-border/60 overflow-y-auto xl:max-h-none">
        {filtered.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            No matching companies for this filter.
          </div>
        ) : (
          filtered.map((company) => {
            const key = getCompanyKey(company);
            const isSelected = key === selectedKey;
            const hasFilings =
              company.entityId !== null &&
              entityIdsWithFilings.has(company.entityId);

            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectCompany(company)}
                className={cn(
                  "group relative flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors",
                  isSelected
                    ? "bg-[#131c22]"
                    : "hover:bg-[#0e1419]"
                )}
              >
                {/* Left selection indicator bar (neutral-separated from any rose values on right) */}
                {isSelected && (
                  <span
                    className="absolute inset-y-1.5 left-0 w-[2.5px] rounded-r bg-parity-cyan"
                    aria-hidden="true"
                  />
                )}

                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "truncate text-[13px] font-medium leading-tight",
                        isSelected ? "text-foreground" : "text-foreground/90"
                      )}
                    >
                      {company.name}
                    </span>
                    {hasFilings && (
                      <FileText
                        className="size-3 shrink-0 text-parity-cyan/80"
                        aria-label="Has primary SEC or IR filings"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                    <span>{company.symbol}</span>
                    <span className="text-muted-foreground/45">·</span>
                    <span>{company.country}</span>
                    {company.parityRatio !== null && (
                      <>
                        <span className="text-muted-foreground/45">·</span>
                        <span className="text-foreground/75">
                          {fmtParityRatio(company.parityRatio)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Right Holdings + Status/P&L (isolated inside neutral slate column) */}
                <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono tabular-nums">
                  <span className="text-xs font-medium text-foreground">
                    {company.status === "exited"
                      ? "0 SOL"
                      : fmtSol(company.totalHoldings, { compact: true })}
                  </span>

                  {company.status === "below_parity" &&
                    company.unrealizedPnlUsd !== null && (
                      <span className="text-[11px] font-medium text-parity-below">
                        {fmtCompactUsd(company.unrealizedPnlUsd, {
                          signed: true,
                        })}
                      </span>
                    )}

                  {company.status === "above_parity" &&
                    company.unrealizedPnlUsd !== null && (
                      <span className="text-[11px] font-medium text-parity-above">
                        {fmtCompactUsd(company.unrealizedPnlUsd, {
                          signed: true,
                        })}
                      </span>
                    )}

                  {company.status === "undisclosed" && (
                    <span className="text-[10px] text-muted-foreground">
                      Undisclosed
                    </span>
                  )}

                  {company.status === "exited" && (
                    <span className="text-[10px] text-parity-warn">
                      Exited · 0 SOL
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
