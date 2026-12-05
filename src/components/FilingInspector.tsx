"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ExternalLink } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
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
        aria-label="Company dossier"
        className={cn(
          "flex flex-col items-center justify-center border-l border-border bg-surface-deep p-6 text-center text-sm text-muted-foreground",
          className
        )}
      >
        Select a company to inspect cost basis and primary disclosures
      </aside>
    );
  }

  const isAbove = company.status === "above_parity";
  const isBelow = company.status === "below_parity";
  const isExited = company.status === "exited";
  const isUndisclosed = company.status === "undisclosed";

  const statusDotClass = isAbove
    ? "bg-positive"
    : isBelow
      ? "bg-negative"
      : isExited
        ? "bg-caution"
        : "bg-muted-foreground";

  const statusText = isBelow
    ? `Below parity (${fmtParityRatio(company.parityRatio)})`
    : isAbove
      ? `Above parity (${fmtParityRatio(company.parityRatio)})`
      : isExited
        ? "Exited position (0 SOL)"
        : "Cost basis undisclosed";

  return (
    <aside
      aria-label="Company dossier and filings"
      className={cn(
        "flex flex-col bg-surface-deep xl:h-full xl:border-l xl:border-border xl:overflow-hidden",
        className
      )}
    >
      {/* Dossier Header */}
      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <h2 className="truncate text-base font-medium text-foreground">
            {company.name}
          </h2>
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-mono text-muted-foreground">
              <span>{company.symbol}</span>
              <span>{company.country}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className={cn("size-1.5 shrink-0 rounded-full", statusDotClass)}
                aria-hidden="true"
              />
              <span className="font-mono tabular-nums text-foreground/90">
                {statusText}
              </span>
            </div>
          </div>
        </div>

        {/* Clean 2x2 Metrics Grid (Inter tabular-nums figures, subtle IBM Plex Mono sub-captions) */}
        <div className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-col gap-1 p-3">
            <span className="text-xs text-muted-foreground">Holdings</span>
            <span className="text-[15px] font-medium tabular-nums text-foreground">
              {isExited
                ? "0 SOL"
                : fmtSol(company.totalHoldings, { compact: true })}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {fmtPct(company.pctOfLiveSupply, { decimals: 3 })} supply
            </span>
          </div>

          <div className="flex flex-col gap-1 p-3">
            <span className="text-xs text-muted-foreground">
              {isExited ? "Historical basis" : "Cost basis"}
            </span>
            <span className="text-[15px] font-medium tabular-nums text-foreground">
              {isExited
                ? fmtCompactUsd(company.historicalEntryValueUsd)
                : company.entryValueUsd !== null
                  ? fmtCompactUsd(company.entryValueUsd)
                  : "Undisclosed"}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {isExited
                ? "Excluded from active P&L"
                : company.breakEvenUsd !== null
                  ? `Break-even ${fmtExactUsd(company.breakEvenUsd)}`
                  : "Not filed"}
            </span>
          </div>

          <div className="flex flex-col gap-1 p-3">
            <span className="text-xs text-muted-foreground">
              Value at {fmtExactUsd(simulatedPriceUsd, 0)}
            </span>
            <span className="text-[15px] font-medium tabular-nums text-foreground">
              {fmtCompactUsd(company.simulatedValueUsd)}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {company.dexOverhangRatio !== null
                ? `${fmtMultiple(company.dexOverhangRatio)} top DEX TVL`
                : "No overhang"}
            </span>
          </div>

          <div className="flex flex-col gap-1 p-3">
            <span className="text-xs text-muted-foreground">
              Unrealized P&amp;L
            </span>
            <span
              className={cn(
                "text-[15px] font-medium tabular-nums",
                isAbove && "text-positive",
                isBelow && "text-negative",
                (isUndisclosed || isExited) && "text-muted-foreground"
              )}
            >
              {company.unrealizedPnlUsd !== null
                ? fmtCompactUsd(company.unrealizedPnlUsd, { signed: true })
                : "--"}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {company.unrealizedPnlPct !== null
                ? fmtPct(company.unrealizedPnlPct, { signed: true })
                : isExited
                  ? "Position closed"
                  : "Not disclosed"}
            </span>
          </div>
        </div>

        {isExited && (
          <Alert className="rounded-xl border-border bg-card px-3.5 py-3">
            <AlertCircle className="size-4 text-caution" strokeWidth={1.5} />
            <AlertDescription className="text-xs leading-relaxed text-muted-foreground">
              Holdings dropped to 0 SOL after full liquidation. Historical cost
              basis stays auditable here and is excluded from active corporate
              P&amp;L.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <Separator />

      {/* Disclosures Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <h3 className="text-[13px] font-medium text-foreground">
          Primary disclosures
        </h3>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {needsRemoteFetch ? "Loading" : `${activeFilings.length} events`}
        </span>
      </div>

      <Separator />

      {/* Disclosures Stream (Quiet Dot + Plain Text, Zero Colored Pill Boxes) */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        {needsRemoteFetch ? (
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : activeError ? (
          <div className="p-4 text-xs text-negative">
            Could not load filings ({activeError})
          </div>
        ) : activeFilings.length === 0 ? (
          <div className="flex flex-col gap-1.5 p-4 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground/90">
              No dated SOL transactions indexed yet
            </p>
            <p>
              CoinGecko tracks this company&apos;s aggregate SOL balance, while
              individual SEC or investor-relations line items are not yet
              indexed.
            </p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {activeFilings.map((filing) => {
              const isSell = filing.type === "sell";
              const dotClass = filing.isFullExit
                ? "bg-caution"
                : isSell
                  ? "bg-negative"
                  : "bg-positive";
              const label = filing.isFullExit
                ? "Full exit"
                : isSell
                  ? "Sell"
                  : "Buy";

              return (
                <div
                  key={filing.id}
                  className="flex flex-col gap-1.5 px-4 py-3.5 transition-colors hover:bg-card/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={cn("size-1.5 shrink-0 rounded-full", dotClass)}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-foreground">
                        {label}
                      </span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {fmtDateShort(filing.dateMs)}
                      </span>
                    </div>

                    <span
                      className={cn(
                        "text-xs font-medium tabular-nums",
                        isSell ? "text-negative" : "text-positive"
                      )}
                    >
                      {fmtSol(filing.holdingNetChange, {
                        compact: true,
                        signed: true,
                      })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums text-muted-foreground">
                    <span>
                      {filing.impliedPriceUsd !== null
                        ? `Implied ${fmtExactUsd(filing.impliedPriceUsd)}`
                        : filing.transactionValueUsd !== null
                          ? fmtCompactUsd(filing.transactionValueUsd)
                          : "Price undisclosed"}
                    </span>
                    <span>
                      Bal{" "}
                      {fmtSol(filing.holdingBalanceAfter, { compact: true })}
                    </span>
                  </div>

                  {filing.sourceUrl && (
                    <a
                      href={filing.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-fit items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
                    >
                      <ExternalLink className="size-3.5 shrink-0" strokeWidth={1.5} />
                      <span className="truncate">
                        {filing.sourceHost ?? "Source filing"}
                      </span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
