"use client";

import { useMemo, useState } from "react";
import { FileText, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fmtCompactUsd, fmtSol } from "@/lib/analytics/format";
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

  return (
    <aside
      aria-label="Tracked corporate treasuries"
      className={cn(
        "flex flex-col border-t border-border bg-surface-deep xl:h-full xl:border-t-0 xl:border-r xl:overflow-hidden",
        className
      )}
    >
      {/* Rail Header */}
      <div className="flex flex-col gap-3 border-b border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-medium text-foreground">
            Treasuries
          </h2>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {activeCount} active, {exitedCount} exited
          </span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search tracked companies"
            className="h-9 bg-background pl-9 text-sm"
          />
        </div>

        <ToggleGroup
          type="single"
          value={filter}
          onValueChange={(val) => {
            if (
              val === "all" ||
              val === "disclosed" ||
              val === "undisclosed" ||
              val === "exited"
            ) {
              setFilter(val);
            }
          }}
          spacing={0}
          className="grid w-full grid-cols-4 rounded-lg bg-background p-0.5"
          aria-label="Filter by disclosure status"
        >
          <ToggleGroupItem
            value="all"
            size="sm"
            className="h-7 rounded-md px-1.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
          >
            All
          </ToggleGroupItem>
          <ToggleGroupItem
            value="disclosed"
            size="sm"
            className="h-7 rounded-md px-1.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
          >
            Disclosed
          </ToggleGroupItem>
          <ToggleGroupItem
            value="undisclosed"
            size="sm"
            className="h-7 rounded-md px-1.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
          >
            Open
          </ToggleGroupItem>
          <ToggleGroupItem
            value="exited"
            size="sm"
            className="h-7 rounded-md px-1.5 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground"
          >
            Exited
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {/* Scrollable Entity List (overflow-y-auto keeps width locked to 100% so right column never clips) */}
      <div className="max-h-[380px] flex-1 overflow-y-auto overflow-x-hidden xl:max-h-none">
        <div className="flex w-full min-w-0 flex-col gap-1 p-2">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted-foreground">
              No matching companies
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
                    "grid h-14 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors",
                    isSelected
                      ? "bg-secondary text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-foreground/90 hover:bg-card"
                  )}
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium leading-tight text-foreground">
                        {company.name}
                      </span>
                      {hasFilings && (
                        <FileText
                          className="size-3.5 shrink-0 text-muted-foreground"
                          strokeWidth={1.5}
                          aria-label="Primary filings indexed"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                      <span className="truncate">{company.symbol}</span>
                      <span className="shrink-0">{company.country}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono tabular-nums">
                    <span className="text-xs font-medium text-foreground">
                      {company.status === "exited"
                        ? "0 SOL"
                        : fmtSol(company.totalHoldings, { compact: true })}
                    </span>

                    {company.status === "below_parity" &&
                      company.unrealizedPnlUsd !== null && (
                        <span className="text-[11px] text-negative">
                          {fmtCompactUsd(company.unrealizedPnlUsd, {
                            signed: true,
                          })}
                        </span>
                      )}

                    {company.status === "above_parity" &&
                      company.unrealizedPnlUsd !== null && (
                        <span className="text-[11px] text-positive">
                          {fmtCompactUsd(company.unrealizedPnlUsd, {
                            signed: true,
                          })}
                        </span>
                      )}

                    {company.status === "undisclosed" && (
                      <span className="font-sans text-[11px] text-muted-foreground">
                        Undisclosed
                      </span>
                    )}

                    {company.status === "exited" && (
                      <span className="font-sans text-[11px] text-caution">
                        Exited
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
