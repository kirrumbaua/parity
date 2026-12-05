"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  FileText,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fmtCompactUsd,
  fmtDateShort,
  fmtExactUsd,
  fmtMultiple,
  fmtParityRatio,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import type { AnalyzedCompany, TreasuryFiling } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

interface FilingInspectorProps {
  company: AnalyzedCompany | null;
  preloadedFilings: TreasuryFiling[];
  entityIdsWithPreload: Set<string>;
  simulatedPriceUsd: number;
  className?: string;
}

interface RemoteFilingState {
  entityId: string;
  filings: TreasuryFiling[];
  error: string | null;
}

export function FilingInspector({
  company,
  preloadedFilings,
  entityIdsWithPreload,
  simulatedPriceUsd,
  className,
}: FilingInspectorProps) {
  const [remoteState, setRemoteState] = useState<RemoteFilingState | null>(
    null
  );

  const entityId = company?.entityId ?? null;

  const preloadedForEntity = useMemo(() => {
    if (!entityId) return [];
    return preloadedFilings.filter((f) => f.entityId === entityId);
  }, [entityId, preloadedFilings]);

  const needsRemoteFetch =
    entityId !== null &&
    !entityIdsWithPreload.has(entityId) &&
    remoteState?.entityId !== entityId;

  useEffect(() => {
    if (!entityId || entityIdsWithPreload.has(entityId)) return;

    let cancelled = false;
    fetch(`/api/treasury/entity/${encodeURIComponent(entityId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as { filings?: TreasuryFiling[] };
      })
      .then((json) => {
        if (cancelled) return;
        setRemoteState({
          entityId,
          filings: Array.isArray(json.filings) ? json.filings : [],
          error: null,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setRemoteState({
          entityId,
          filings: [],
          error:
            err instanceof Error
              ? err.message
              : "Could not load primary filings",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [entityId, entityIdsWithPreload]);

  const activeFilings = useMemo(() => {
    if (!entityId) return [];
    if (entityIdsWithPreload.has(entityId)) return preloadedForEntity;
    if (remoteState?.entityId === entityId) return remoteState.filings;
    return preloadedForEntity;
  }, [entityId, entityIdsWithPreload, preloadedForEntity, remoteState]);

  const activeError =
    entityId &&
    !entityIdsWithPreload.has(entityId) &&
    remoteState?.entityId === entityId
      ? remoteState.error
      : null;

  if (!company) {
    return (
      <aside
        aria-label="Entity filing inspector"
        className={cn(
          "flex flex-col items-center justify-center border-l border-border bg-[#0b1013] p-6 text-center text-xs text-muted-foreground",
          className
        )}
      >
        Select a company from the watchlist or parity chart to inspect primary
        SEC/IR disclosures.
      </aside>
    );
  }

  const isAbove = company.status === "above_parity";
  const isBelow = company.status === "below_parity";
  const isExited = company.status === "exited";
  const isUndisclosed = company.status === "undisclosed";

  return (
    <aside
      aria-label="Entity filing inspector"
      className={cn(
        "flex flex-col bg-[#0b1013] xl:h-full xl:border-l xl:border-border xl:overflow-hidden",
        className
      )}
    >
      {/* Dossier Header */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="truncate font-display text-base font-semibold tracking-[-0.015em] text-foreground">
              {company.name}
            </h2>
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              <span>{company.symbol}</span>
              <span className="text-muted-foreground/50">·</span>
              <span>{company.country}</span>
              {company.entityId && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span className="truncate text-muted-foreground/75">
                    {company.entityId}
                  </span>
                </>
              )}
            </div>
          </div>

          <span
            className={cn(
              "shrink-0 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums",
              isBelow &&
                "border-parity-below/35 bg-parity-below-deep/65 text-parity-below",
              isAbove &&
                "border-parity-above/35 bg-parity-above-deep/65 text-parity-above",
              isUndisclosed &&
                "border-border bg-secondary text-muted-foreground",
              isExited &&
                "border-parity-warn/40 bg-[#3a2305]/70 text-parity-warn"
            )}
          >
            {isBelow && `Below · ${fmtParityRatio(company.parityRatio)}`}
            {isAbove && `Above · ${fmtParityRatio(company.parityRatio)}`}
            {isUndisclosed && "Undisclosed"}
            {isExited && "Exited · 0 SOL"}
          </span>
        </div>

        {/* Hairline-divided 2x2 Monospace Dossier Grid */}
        <div className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-md border border-border bg-[#0e1419] font-mono tabular-nums">
          <div className="flex flex-col gap-0.5 px-3 py-2">
            <span className="font-sans text-[10px] text-muted-foreground">
              Holdings
            </span>
            <span className="text-xs font-semibold text-foreground">
              {isExited
                ? "0 SOL"
                : fmtSol(company.totalHoldings, { compact: true })}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {fmtPct(company.pctOfLiveSupply, { decimals: 3 })} RPC supply
            </span>
          </div>

          <div className="flex flex-col gap-0.5 px-3 py-2">
            <span className="font-sans text-[10px] text-muted-foreground">
              {isExited ? "Historical Basis" : "Cost Basis"}
            </span>
            <span className="text-xs font-semibold text-foreground">
              {isExited
                ? fmtCompactUsd(company.historicalEntryValueUsd)
                : company.entryValueUsd !== null
                  ? fmtCompactUsd(company.entryValueUsd)
                  : "Undisclosed"}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {isExited
                ? "Excluded from active P&L"
                : company.breakEvenUsd !== null
                  ? `BE ${fmtExactUsd(company.breakEvenUsd)}`
                  : "No basis filed"}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 px-3 py-2">
            <span className="font-sans text-[10px] text-muted-foreground">
              Value @ {fmtExactUsd(simulatedPriceUsd, 0)}
            </span>
            <span className="text-xs font-semibold text-foreground">
              {fmtCompactUsd(company.simulatedValueUsd)}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {company.dexOverhangRatio !== null
                ? `${fmtMultiple(company.dexOverhangRatio)} top DEX TVL`
                : "No active overhang"}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 px-3 py-2">
            <span className="font-sans text-[10px] text-muted-foreground">
              Simulated P&amp;L
            </span>
            <span
              className={cn(
                "text-xs font-semibold",
                isAbove && "text-parity-above",
                isBelow && "text-parity-below",
                (isUndisclosed || isExited) && "text-muted-foreground"
              )}
            >
              {company.unrealizedPnlUsd !== null
                ? fmtCompactUsd(company.unrealizedPnlUsd, { signed: true })
                : "--"}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {company.unrealizedPnlPct !== null
                ? fmtPct(company.unrealizedPnlPct, { signed: true })
                : isExited
                  ? "Position closed"
                  : "Not disclosed"}
            </span>
          </div>
        </div>

        {isExited && (
          <div className="flex items-start gap-2 rounded-md border border-parity-warn/30 bg-[#3a2305]/35 px-3 py-2 text-[11px] leading-relaxed text-[#f3bd7f]">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Holdings are 0 SOL after full liquidation. Historical entry value
              is kept for filing audit and excluded from active corporate P&amp;L.
            </span>
          </div>
        )}
      </div>

      {/* Primary Source Filings Stream */}
      <div className="flex items-center justify-between border-b border-border/80 bg-[#0d1318] px-4 py-2">
        <div className="flex items-center gap-1.5">
          <FileText className="size-3.5 text-parity-cyan" aria-hidden="true" />
          <span className="font-display text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Primary SEC &amp; IR Disclosures
          </span>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          {needsRemoteFetch ? "..." : `${activeFilings.length} events`}
        </span>
      </div>

      <div className="flex flex-1 flex-col divide-y divide-border/60 overflow-y-auto">
        {needsRemoteFetch ? (
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-16 w-full bg-secondary/70" />
            <Skeleton className="h-16 w-full bg-secondary/70" />
            <Skeleton className="h-16 w-full bg-secondary/70" />
          </div>
        ) : activeError ? (
          <div className="p-4 text-xs text-parity-below">
            Unable to load filings right now ({activeError}).
          </div>
        ) : activeFilings.length === 0 ? (
          <div className="flex flex-col gap-1.5 p-5 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground/85">
              No dated SOL transaction history published on CoinGecko yet.
            </p>
            <p>
              CoinGecko tracks this company&apos;s aggregate SOL balance, but
              per-transaction SEC/IR entries are not yet indexed for this
              entity.
            </p>
          </div>
        ) : (
          activeFilings.map((filing) => {
            const isSell = filing.type === "sell";
            return (
              <div
                key={filing.id}
                className="flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-[#0e1419]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                        filing.isFullExit
                          ? "bg-[#3a2305] text-parity-warn"
                          : isSell
                            ? "bg-parity-below-deep text-parity-below"
                            : "bg-parity-above-deep text-parity-above"
                      )}
                    >
                      {isSell ? (
                        <ArrowDownRight className="size-3" />
                      ) : (
                        <ArrowUpRight className="size-3" />
                      )}
                      {filing.isFullExit
                        ? "Full Exit"
                        : isSell
                          ? "Sell"
                          : "Buy"}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {fmtDateShort(filing.dateMs)}
                    </span>
                  </div>

                  <span
                    className={cn(
                      "font-mono text-xs font-semibold tabular-nums",
                      isSell ? "text-parity-below" : "text-parity-above"
                    )}
                  >
                    {fmtSol(filing.holdingNetChange, {
                      compact: true,
                      signed: true,
                    })}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                  <span>
                    {filing.impliedPriceUsd !== null
                      ? `Implied ${fmtExactUsd(filing.impliedPriceUsd)}`
                      : filing.transactionValueUsd !== null
                        ? fmtCompactUsd(filing.transactionValueUsd)
                        : "Price undisclosed"}
                  </span>
                  <span>
                    Bal {fmtSol(filing.holdingBalanceAfter, { compact: true })}
                  </span>
                </div>

                {filing.sourceUrl && (
                  <a
                    href={filing.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-1 font-mono text-[11px] text-parity-cyan transition-colors hover:text-parity-cyan-bright hover:underline"
                  >
                    <ExternalLink className="size-3 shrink-0" />
                    <span className="truncate">
                      {filing.sourceHost ?? "Primary source"}
                    </span>
                  </a>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
