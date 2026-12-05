"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Flame,
} from "lucide-react";
import {
  fmtCompactUsd,
  fmtDateShort,
  fmtExactUsd,
  fmtSol,
} from "@/lib/analytics/format";
import type {
  AnalyzedCompany,
  HistoricalPricePoint,
  TreasuryFiling,
} from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

interface FilingsViewProps {
  priceHistory365d: HistoricalPricePoint[];
  filings: TreasuryFiling[];
  companies: AnalyzedCompany[];
  weightedBreakEvenUsd: number | null;
  onSelectEntityId: (entityId: string) => void;
}

const SVG_W = 840;
const SVG_H = 260;
const PAD_L = 52;
const PAD_R = 20;
const PAD_T = 20;
const PAD_B = 34;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;

export function FilingsView({
  priceHistory365d,
  filings,
  weightedBreakEvenUsd,
  onSelectEntityId,
}: FilingsViewProps) {
  const [filterType, setFilterType] = useState<"all" | "buy" | "sell">("all");
  const [hoveredFilingId, setHoveredFilingId] = useState<string | null>(null);

  const fullExitFiling = useMemo(
    () =>
      filings.find((f) => f.isFullExit) ??
      filings.find((f) => f.type === "sell") ??
      null,
    [filings]
  );

  const chartGeometry = useMemo(() => {
    if (priceHistory365d.length < 2) return null;

    const minTs = priceHistory365d[0].timestampMs;
    const maxTs = priceHistory365d[priceHistory365d.length - 1].timestampMs;
    const spanTs = Math.max(1, maxTs - minTs);

    let minPrice = Infinity;
    let maxPrice = 0;
    for (const pt of priceHistory365d) {
      if (pt.priceUsd < minPrice) minPrice = pt.priceUsd;
      if (pt.priceUsd > maxPrice) maxPrice = pt.priceUsd;
    }
    if (weightedBreakEvenUsd && weightedBreakEvenUsd > maxPrice) {
      maxPrice = weightedBreakEvenUsd;
    }
    const yMin = Math.max(0, Math.floor((minPrice * 0.85) / 10) * 10);
    const yMax = Math.ceil((maxPrice * 1.1) / 20) * 20;
    const ySpan = Math.max(1, yMax - yMin);

    const xForTs = (ts: number) => PAD_L + ((ts - minTs) / spanTs) * PLOT_W;
    const yForPrice = (price: number) =>
      PAD_T + PLOT_H - ((price - yMin) / ySpan) * PLOT_H;

    const linePath = priceHistory365d
      .map((pt, i) => {
        const x = xForTs(pt.timestampMs).toFixed(1);
        const y = yForPrice(pt.priceUsd).toFixed(1);
        return `${i === 0 ? "M" : "L"}${x} ${y}`;
      })
      .join(" ");

    const areaPath = `${linePath} L${xForTs(maxTs).toFixed(1)} ${(PAD_T + PLOT_H).toFixed(1)} L${xForTs(minTs).toFixed(1)} ${(PAD_T + PLOT_H).toFixed(1)} Z`;

    // Lookup closest historical price for each filing date
    const priceByDate = new Map<string, number>();
    for (const pt of priceHistory365d) {
      priceByDate.set(pt.dateIso, pt.priceUsd);
    }

    const markers = filings
      .filter((f) => f.dateMs >= minTs && f.dateMs <= maxTs)
      .slice(0, 60)
      .map((f) => {
        const matchedPrice =
          priceByDate.get(f.dateIso) ?? f.impliedPriceUsd ?? priceHistory365d[priceHistory365d.length - 1].priceUsd;
        return {
          filing: f,
          x: xForTs(f.dateMs),
          y: yForPrice(Math.min(yMax, Math.max(yMin, matchedPrice))),
          priceUsd: matchedPrice,
        };
      });

    const yTicks = [yMin, yMin + ySpan * 0.33, yMin + ySpan * 0.66, yMax].map(
      (v) => ({
        value: Math.round(v),
        y: yForPrice(v),
      })
    );

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const idx = Math.min(
        priceHistory365d.length - 1,
        Math.round(ratio * (priceHistory365d.length - 1))
      );
      const pt = priceHistory365d[idx];
      return {
        label: fmtDateShort(pt.timestampMs).replace(/, \d{4}$/, ""),
        x: xForTs(pt.timestampMs),
      };
    });

    return {
      linePath,
      areaPath,
      markers,
      yTicks,
      xTicks,
      weightedY:
        weightedBreakEvenUsd !== null ? yForPrice(weightedBreakEvenUsd) : null,
    };
  }, [priceHistory365d, filings, weightedBreakEvenUsd]);

  const filteredFilings = useMemo(() => {
    if (filterType === "all") return filings;
    return filings.filter((f) => f.type === filterType);
  }, [filings, filterType]);

  const hoveredMarker = useMemo(() => {
    if (!hoveredFilingId || !chartGeometry) return null;
    return (
      chartGeometry.markers.find((m) => m.filing.id === hoveredFilingId) ?? null
    );
  }, [chartGeometry, hoveredFilingId]);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 xl:h-full xl:overflow-y-auto">
      {/* 365-Day SOL Price Curve + Corporate Disclosure Markers */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-[#0b1013] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h1 className="font-display text-base font-semibold tracking-[-0.015em] text-foreground">
              365-Day Corporate Entry &amp; Capitulation Timeline
            </h1>
            <p className="text-xs text-muted-foreground">
              Dated SEC and investor-relations disclosures plotted over daily
              SOL spot price. Click any marker or filing row to inspect its
              dossier.
            </p>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-parity-above" />
              Corporate Buy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-parity-below" />
              Sell / Full Exit
            </span>
          </div>
        </div>

        <div className="relative w-full">
          {chartGeometry ? (
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label="365-day SOL price curve overlaid with corporate buy and sell filings"
            >
              <defs>
                <linearGradient id="solCurveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3ea9cb" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#3ea9cb" stopOpacity="0" />
                </linearGradient>
              </defs>

              {chartGeometry.yTicks.map((t) => (
                <g key={t.value}>
                  <line
                    x1={PAD_L}
                    x2={SVG_W - PAD_R}
                    y1={t.y}
                    y2={t.y}
                    stroke="rgba(241,243,245,0.07)"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={PAD_L - 8}
                    y={t.y + 3.5}
                    textAnchor="end"
                    fill="#788086"
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    ${t.value}
                  </text>
                </g>
              ))}

              {chartGeometry.weightedY !== null && (
                <g>
                  <line
                    x1={PAD_L}
                    x2={SVG_W - PAD_R}
                    y1={chartGeometry.weightedY}
                    y2={chartGeometry.weightedY}
                    stroke="#f1f3f5"
                    strokeOpacity="0.3"
                    strokeDasharray="5 4"
                  />
                  <text
                    x={SVG_W - PAD_R - 4}
                    y={chartGeometry.weightedY - 6}
                    textAnchor="end"
                    fill="#d2d4d6"
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    Wtd Break-Even {fmtExactUsd(weightedBreakEvenUsd, 0)}
                  </text>
                </g>
              )}

              <path d={chartGeometry.areaPath} fill="url(#solCurveFill)" />
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke="#3ea9cb"
                strokeWidth="2"
              />

              {/* Corporate filing markers with dark #070b0e halo ring preventing cyan/rose edge contact */}
              {chartGeometry.markers.map((m) => {
                const isSell = m.filing.type === "sell";
                const isFull = m.filing.isFullExit;
                const radius = isFull ? 6.5 : isSell ? 5 : 4;
                return (
                  <g
                    key={m.filing.id}
                    className="cursor-pointer"
                    onClick={() => onSelectEntityId(m.filing.entityId)}
                    onMouseEnter={() => setHoveredFilingId(m.filing.id)}
                    onMouseLeave={() => setHoveredFilingId(null)}
                  >
                    <circle
                      cx={m.x}
                      cy={m.y}
                      r={radius + 2.5}
                      fill="#070b0e"
                    />
                    <circle
                      cx={m.x}
                      cy={m.y}
                      r={radius}
                      fill={isSell ? "#fb7185" : "#3fc6a0"}
                      stroke={isFull ? "#f1f3f5" : "#070b0e"}
                      strokeWidth={isFull ? 1.5 : 1}
                    />
                  </g>
                );
              })}

              {chartGeometry.xTicks.map((t) => (
                <text
                  key={`${t.label}-${t.x}`}
                  x={t.x}
                  y={SVG_H - 10}
                  textAnchor="middle"
                  fill="#788086"
                  fontSize="10"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {t.label}
                </text>
              ))}
            </svg>
          ) : (
            <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
              Historical price series temporarily unavailable.
            </div>
          )}

          {hoveredMarker && (
            <div className="pointer-events-none absolute top-2 left-16 z-20 flex flex-col gap-0.5 rounded-md border border-border bg-[#0e1419]/95 px-3 py-2 font-mono text-[11px] shadow-xl">
              <span className="font-sans font-semibold text-foreground">
                {hoveredMarker.filing.entityName} ({hoveredMarker.filing.symbol})
              </span>
              <span className="text-muted-foreground">
                {fmtDateShort(hoveredMarker.filing.dateMs)} · SOL{" "}
                {fmtExactUsd(hoveredMarker.priceUsd)}
              </span>
              <span
                className={
                  hoveredMarker.filing.type === "sell"
                    ? "text-parity-below"
                    : "text-parity-above"
                }
              >
                {hoveredMarker.filing.isFullExit
                  ? "FULL EXIT "
                  : hoveredMarker.filing.type.toUpperCase() + " "}
                {fmtSol(hoveredMarker.filing.holdingNetChange, {
                  compact: true,
                  signed: true,
                })}
              </span>
            </div>
          )}
        </div>

        {/* Highlighted Capitulation Callout (SkyAI / Sharps Full Exit) */}
        {fullExitFiling && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-parity-warn/35 bg-[#3a2305]/25 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2.5">
              <Flame className="size-4 shrink-0 text-parity-warn" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-foreground">
                  Verified Full Exit: {fullExitFiling.entityName} (
                  {fullExitFiling.symbol})
                </span>
                <span className="font-mono text-parity-below tabular-nums">
                  {fmtSol(fullExitFiling.holdingNetChange, {
                    compact: true,
                    signed: true,
                  })}
                </span>
                <span className="font-mono text-muted-foreground">
                  on {fmtDateShort(fullExitFiling.dateMs)} (balance to 0 SOL)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectEntityId(fullExitFiling.entityId)}
                className="font-mono text-[11px] text-foreground underline-offset-2 hover:underline"
              >
                Inspect dossier
              </button>
              {fullExitFiling.sourceUrl && (
                <a
                  href={fullExitFiling.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-parity-cyan hover:text-parity-cyan-bright hover:underline"
                >
                  <ExternalLink className="size-3" />
                  {fullExitFiling.sourceHost}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Filterable Corporate Disclosures Stream */}
      <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-[#0b1013]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#0d1318] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-foreground/90">
              All Indexed Corporate Disclosures
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {filteredFilings.length} filings
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-md border border-border bg-background p-0.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "buy", label: "Buys" },
                { id: "sell", label: "Sells & Exits" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterType(opt.id)}
                className={cn(
                  "rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                  filterType === opt.id
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-border/60">
          {filteredFilings.slice(0, 40).map((f) => {
            const isSell = f.type === "sell";
            return (
              <div
                key={f.id}
                onClick={() => onSelectEntityId(f.entityId)}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs transition-colors hover:bg-[#0e1419]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "inline-flex w-[74px] shrink-0 items-center justify-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                      f.isFullExit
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
                    {f.isFullExit ? "Exit" : isSell ? "Sell" : "Buy"}
                  </span>

                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {fmtDateShort(f.dateMs)}
                  </span>

                  <span className="truncate font-medium text-foreground">
                    {f.entityName}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {f.symbol}
                  </span>
                </div>

                <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
                  <span
                    className={cn(
                      "font-semibold",
                      isSell ? "text-parity-below" : "text-parity-above"
                    )}
                  >
                    {fmtSol(f.holdingNetChange, {
                      compact: true,
                      signed: true,
                    })}
                  </span>

                  <span className="hidden text-muted-foreground sm:inline">
                    {f.impliedPriceUsd !== null
                      ? `@ ${fmtExactUsd(f.impliedPriceUsd)}`
                      : f.transactionValueUsd !== null
                        ? fmtCompactUsd(f.transactionValueUsd)
                        : "--"}
                  </span>

                  {f.sourceUrl ? (
                    <a
                      href={f.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-parity-cyan hover:text-parity-cyan-bright hover:underline"
                    >
                      <ExternalLink className="size-3" />
                      <span>{f.sourceHost}</span>
                    </a>
                  ) : (
                    <span className="text-muted-foreground/50">No link</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
