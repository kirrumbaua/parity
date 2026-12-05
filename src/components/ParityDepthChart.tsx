"use client";

import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  buildHeadline,
  computeProportionalColumns,
} from "@/lib/analytics/parity";
import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtMultiple,
  fmtParityRatio,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import type { AnalyzedCompany, ParitySnapshot } from "@/lib/analytics/types";
import { getCompanyKey } from "@/components/EntityRail";
import { cn } from "@/lib/utils";

interface ParityDepthChartProps {
  snapshot: ParitySnapshot;
  spotPriceUsd: number;
  simulatedPrice: number;
  columnMode: "weighted" | "equal";
  selectedKey: string;
  onChangeSimulatedPrice: (price: number) => void;
  onChangeColumnMode: (mode: "weighted" | "equal") => void;
  onSelectCompany: (company: AnalyzedCompany) => void;
}

const CHART_W = 860;
const CHART_H = 340;
const PAD_LEFT = 54;
const PAD_RIGHT = 18;
const PAD_TOP = 26;
const PAD_BOTTOM = 58;
const PLOT_W = CHART_W - PAD_LEFT - PAD_RIGHT;
const HORIZON_Y = 148;
// Dedicated neutral slate buffer above/below the cyan parity line so cyan & rose NEVER touch edge-to-edge
const NEUTRAL_GAP = 7;
const MAX_UP_H = HORIZON_Y - PAD_TOP - NEUTRAL_GAP;
const MAX_DOWN_H = CHART_H - PAD_BOTTOM - HORIZON_Y - NEUTRAL_GAP;

function shortLabel(company: AnalyzedCompany): string {
  const ticker = company.symbol.split(".")[0] || company.symbol;
  if (ticker && ticker.length <= 6) return ticker;
  return company.name.split(" ")[0].slice(0, 8);
}

export function ParityDepthChart({
  snapshot,
  spotPriceUsd,
  simulatedPrice,
  columnMode,
  selectedKey,
  onChangeSimulatedPrice,
  onChangeColumnMode,
  onSelectCompany,
}: ParityDepthChartProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const headline = useMemo(
    () => buildHeadline(snapshot, spotPriceUsd),
    [snapshot, spotPriceUsd]
  );

  const isAtSpot = Math.abs(simulatedPrice - spotPriceUsd) < 0.5;
  const spotDeltaPct =
    spotPriceUsd > 0 ? ((simulatedPrice - spotPriceUsd) / spotPriceUsd) * 100 : 0;

  const columns = useMemo(
    () =>
      computeProportionalColumns(
        snapshot.disclosedCompanies,
        PLOT_W,
        10,
        columnMode,
        58
      ),
    [snapshot.disclosedCompanies, columnMode]
  );

  // Calibrate positive scale cleanly so gains above parity scale dynamically up to 160%+
  const maxGainPct = useMemo(() => {
    let maxVal = 100;
    for (const col of columns) {
      const pct = col.company.unrealizedPnlPct ?? 0;
      if (pct > maxVal) maxVal = pct;
    }
    return Math.ceil(maxVal / 50) * 50;
  }, [columns]);

  const hoveredCompany = useMemo(() => {
    if (!hoveredKey) return null;
    return (
      columns.find((c) => getCompanyKey(c.company) === hoveredKey)?.company ??
      null
    );
  }, [columns, hoveredKey]);

  const presets: { label: string; value: number }[] = useMemo(() => {
    const down30 = Math.max(20, Math.round(spotPriceUsd * 0.7));
    const allAbove = Math.min(
      280,
      Math.max(230, Math.ceil((snapshot.maxBreakEvenUsd ?? 225) / 5) * 5)
    );
    return [
      { label: "Spot", value: Number(spotPriceUsd.toFixed(2)) },
      { label: "-30%", value: down30 },
      { label: "$100", value: 100 },
      { label: "$150", value: 150 },
      { label: `$${allAbove}+`, value: allAbove },
    ];
  }, [spotPriceUsd, snapshot.maxBreakEvenUsd]);

  const pnlPositive = snapshot.disclosedUnrealizedPnlUsd >= 0;

  return (
    <section
      aria-label="Corporate SOL break-even parity simulator"
      className="flex min-w-0 flex-1 flex-col gap-3.5 px-4 py-3.5 xl:h-full xl:overflow-y-auto"
    >
      {/* Dynamic Analytical Headline */}
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[17px] font-semibold leading-snug tracking-[-0.02em] text-foreground sm:text-[19px]">
          {headline}
        </h1>
      </div>

      {/* Unified Hairline-Divided 4-Metric Telemetry Strip (Zero Boxy Card Grid) */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-[#0d1318] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Corporate SOL
          </span>
          <span className="font-mono text-[17px] font-semibold tracking-tight tabular-nums text-foreground">
            {fmtSol(snapshot.totalHoldingsSol, { compact: true })}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })} of RPC supply
          </span>
        </div>

        <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Disclosed P&amp;L
          </span>
          <span
            className={cn(
              "font-mono text-[17px] font-semibold tracking-tight tabular-nums",
              pnlPositive ? "text-parity-above" : "text-parity-below"
            )}
          >
            {fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, { signed: true })}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })} ·{" "}
            {snapshot.belowParityCount}/{snapshot.disclosedCount} below
          </span>
        </div>

        <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Weighted Parity
          </span>
          <span className="font-mono text-[17px] font-semibold tracking-tight tabular-nums text-foreground">
            {fmtExactUsd(snapshot.weightedBreakEvenUsd)}
          </span>
          <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-parity-cyan">
            {fmtParityRatio(snapshot.weightedParityRatio)} ·{" "}
            {fmtMultiple(snapshot.multiplierToWeightedParity)} to 1.0x
          </span>
        </div>

        <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            DEX Exit Overhang
          </span>
          <span className="font-mono text-[17px] font-semibold tracking-tight tabular-nums text-foreground">
            {fmtMultiple(snapshot.aggregateDexOverhangRatio)}
          </span>
          <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
            vs {fmtCompactUsd(snapshot.topSolDexTvlUsd)} DEX TVL
          </span>
        </div>
      </div>

      {/* Interactive SOL Price Scenario Scrubber */}
      <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-[#0d1318] px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              SOL Scenario
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-foreground">
              {fmtExactUsd(simulatedPrice)}
            </span>
            <span
              className={cn(
                "whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums",
                isAtSpot
                  ? "border-parity-cyan/40 bg-parity-cyan-deep/60 text-parity-cyan-bright"
                  : spotDeltaPct >= 0
                    ? "border-parity-above/35 bg-parity-above-deep/60 text-parity-above"
                    : "border-parity-below/35 bg-parity-below-deep/60 text-parity-below"
              )}
            >
              {isAtSpot
                ? "Live Spot"
                : fmtPct(spotDeltaPct, { signed: true, decimals: 0 })}
            </span>

            {!isAtSpot && (
              <button
                type="button"
                onClick={() =>
                  onChangeSimulatedPrice(Number(spotPriceUsd.toFixed(2)))
                }
                title="Reset to live spot"
                aria-label="Reset to live spot"
                className="inline-flex size-6 items-center justify-center rounded border border-border bg-background/70 text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
              >
                <RotateCcw className="size-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Presets */}
            <div className="flex flex-wrap items-center gap-1">
              {presets.map((preset) => {
                const isActive = Math.abs(simulatedPrice - preset.value) < 0.75;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeSimulatedPrice(preset.value)}
                    className={cn(
                      "rounded-md border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors",
                      isActive
                        ? "border-foreground/35 bg-secondary text-foreground"
                        : "border-border bg-background/70 text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Column Mode Toggle */}
            <ToggleGroup
              type="single"
              value={columnMode}
              onValueChange={(val) => {
                if (val === "weighted" || val === "equal") {
                  onChangeColumnMode(val);
                }
              }}
              spacing={0}
              className="rounded-md border border-border bg-background p-0.5"
              aria-label="Column width mode"
            >
              <ToggleGroupItem
                value="weighted"
                size="sm"
                className="h-6 rounded-sm px-2 text-[11px] text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:text-foreground"
              >
                Weighted
              </ToggleGroupItem>
              <ToggleGroupItem
                value="equal"
                size="sm"
                className="h-6 rounded-sm px-2 text-[11px] text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:text-foreground"
              >
                Equal
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 pt-0.5">
          <Slider
            aria-label="Simulated SOL price in USD"
            min={20}
            max={280}
            step={1}
            value={[Math.min(280, Math.max(20, simulatedPrice))]}
            onValueChange={([next]) => {
              if (typeof next === "number") onChangeSimulatedPrice(next);
            }}
            className="[&_[data-slot=slider-range]]:bg-parity-cyan [&_[data-slot=slider-track]]:h-1.5 [&_[data-slot=slider-track]]:bg-[#1a232a] [&_[data-slot=slider-thumb]]:size-4 [&_[data-slot=slider-thumb]]:border-parity-cyan [&_[data-slot=slider-thumb]]:bg-foreground"
          />
          <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-muted-foreground/80">
            <span>$20</span>
            <span>Spot {fmtExactUsd(spotPriceUsd, 0)}</span>
            <span>$100</span>
            <span>
              Wtd Parity {fmtExactUsd(snapshot.weightedBreakEvenUsd, 0)}
            </span>
            <span>$230</span>
            <span>$280</span>
          </div>
        </div>
      </div>

      {/* Signature Submerged Proportional Break-Even Parity Horizon Chart */}
      <div className="relative flex min-h-[340px] flex-1 flex-col justify-between rounded-lg border border-border bg-[#0b1013] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xs font-semibold tracking-[-0.01em] text-foreground/95">
              Break-Even Parity Dislocation
            </h2>
            <span className="font-mono text-[11px] text-muted-foreground">
              {columnMode === "weighted"
                ? "Width = SOL held"
                : "Sorted by break-even"}
            </span>
          </div>

          {/* Legend: Cyan datum isolated with neutral dark chip, never edge-to-edge with Rose */}
          <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-xs bg-parity-above"
                aria-hidden="true"
              />
              Above Parity
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0.5 w-3 bg-parity-cyan"
                aria-hidden="true"
              />
              1.00x Horizon
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-xs bg-parity-below"
                aria-hidden="true"
              />
              Below Parity
            </span>
          </div>
        </div>

        {/* SVG Canvas */}
        <div className="relative w-full flex-1">
          <svg
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            className="h-full max-h-[380px] w-full select-none"
            role="img"
            aria-label="Submerged break-even parity dislocation chart across active disclosing public Solana treasuries"
          >
            <defs>
              <linearGradient id="parityRoseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#ab2f48" stopOpacity="0.62" />
              </linearGradient>
              <linearGradient id="parityRoseDim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#722834" stopOpacity="0.45" />
              </linearGradient>
              <linearGradient id="parityEmeraldGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#2bb28e" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#3fc6a0" stopOpacity="0.96" />
              </linearGradient>
            </defs>

            {/* Horizontal subtle reference gridlines */}
            {[
              { y: PAD_TOP, label: `+${maxGainPct}%` },
              {
                y: PAD_TOP + MAX_UP_H * 0.5,
                label: `+${Math.round(maxGainPct / 2)}%`,
              },
              { y: HORIZON_Y + NEUTRAL_GAP + MAX_DOWN_H * 0.5, label: "-50%" },
              { y: HORIZON_Y + NEUTRAL_GAP + MAX_DOWN_H, label: "-100%" },
            ].map((tick) => (
              <g key={tick.label}>
                <line
                  x1={PAD_LEFT}
                  x2={CHART_W - PAD_RIGHT}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="rgba(241,243,245,0.07)"
                  strokeDasharray="3 4"
                />
                <text
                  x={PAD_LEFT - 8}
                  y={tick.y + 3.5}
                  textAnchor="end"
                  fill="#788086"
                  fontSize="10"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {tick.label}
                </text>
              </g>
            ))}

            {/* Dedicated Dark Neutral Channel isolating the Arctic Cyan 1.00x Parity Datum */}
            <rect
              x={PAD_LEFT}
              y={HORIZON_Y - NEUTRAL_GAP}
              width={PLOT_W}
              height={NEUTRAL_GAP * 2}
              fill="#070b0e"
            />
            <line
              x1={PAD_LEFT}
              x2={CHART_W - PAD_RIGHT}
              y1={HORIZON_Y}
              y2={HORIZON_Y}
              stroke="#3ea9cb"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <text
              x={PAD_LEFT - 8}
              y={HORIZON_Y + 3.5}
              textAnchor="end"
              fill="#54bcdf"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              1.00x
            </text>

            {/* Disclosed Company Columns */}
            {columns.map((col) => {
              const c = col.company;
              const key = getCompanyKey(c);
              const isSelected = key === selectedKey;
              const isHovered = key === hoveredKey;
              const pnlPct = c.unrealizedPnlPct ?? 0;
              const isAbove = pnlPct >= 0;

              const barX = PAD_LEFT + col.x;
              const barW = col.width;
              const centerX = barX + barW / 2;

              const rawHeight = isAbove
                ? (Math.min(maxGainPct, pnlPct) / maxGainPct) * MAX_UP_H
                : (Math.min(100, Math.abs(pnlPct)) / 100) * MAX_DOWN_H;
              const barH = Math.max(8, rawHeight);

              const barY = isAbove
                ? HORIZON_Y - NEUTRAL_GAP - barH
                : HORIZON_Y + NEUTRAL_GAP;

              const pctLabelY = isAbove ? barY - 7 : barY + barH + 14;
              const tickerLabelY = CHART_H - 28;
              const basisLabelY = CHART_H - 13;

              return (
                <g
                  key={key}
                  className="cursor-pointer transition-opacity"
                  onClick={() => onSelectCompany(c)}
                  onMouseEnter={() => setHoveredKey(key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${c.name}: break-even ${fmtExactUsd(c.breakEvenUsd)}, P&L ${fmtPct(pnlPct, { signed: true })}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectCompany(c);
                    }
                  }}
                >
                  {/* Full-height hit target */}
                  <rect
                    x={barX}
                    y={PAD_TOP}
                    width={barW}
                    height={CHART_H - PAD_TOP - 8}
                    fill={
                      isSelected
                        ? "rgba(241, 243, 245, 0.035)"
                        : isHovered
                          ? "rgba(241, 243, 245, 0.02)"
                          : "transparent"
                    }
                    rx="4"
                  />

                  {/* Dislocation Column Bar */}
                  <rect
                    x={barX + 1}
                    y={barY}
                    width={Math.max(4, barW - 2)}
                    height={barH}
                    rx="3"
                    fill={
                      isAbove
                        ? "url(#parityEmeraldGrad)"
                        : isSelected || isHovered
                          ? "url(#parityRoseGrad)"
                          : "url(#parityRoseDim)"
                    }
                    stroke={
                      isSelected
                        ? "#f1f3f5"
                        : isHovered
                          ? "rgba(241,243,245,0.55)"
                          : "rgba(241,243,245,0.08)"
                    }
                    strokeWidth={isSelected ? 1.5 : 1}
                  />

                  {/* Value Label (% P&L) */}
                  <text
                    x={centerX}
                    y={pctLabelY}
                    textAnchor="middle"
                    fill={isAbove ? "#3fc6a0" : "#fb7185"}
                    fontSize={barW >= 72 ? "11" : "10"}
                    fontWeight="600"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {fmtPct(pnlPct, { signed: true, decimals: 0 })}
                  </text>

                  {/* Inside-bar Holdings Label when column is wide and tall enough */}
                  {barW >= 82 && barH >= 42 && (
                    <text
                      x={centerX}
                      y={barY + barH / 2 + 4}
                      textAnchor="middle"
                      fill="#f1f3f5"
                      fillOpacity="0.92"
                      fontSize="10.5"
                      fontWeight="500"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {fmtSol(c.totalHoldings, { compact: true })}
                    </text>
                  )}

                  {/* Footer Ticker & Break-Even Labels */}
                  <text
                    x={centerX}
                    y={tickerLabelY}
                    textAnchor="middle"
                    fill={isSelected ? "#f1f3f5" : "#d2d4d6"}
                    fontSize={barW >= 64 ? "11" : "9.5"}
                    fontWeight={isSelected ? "700" : "500"}
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {shortLabel(c)}
                  </text>

                  <text
                    x={centerX}
                    y={basisLabelY}
                    textAnchor="middle"
                    fill="#8b9298"
                    fontSize="9.5"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {fmtExactUsd(c.breakEvenUsd, 0)}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Compact Hover Inspection Readout */}
          {hoveredCompany && (
            <div className="pointer-events-none absolute top-2 right-2 z-20 flex flex-col gap-1 rounded-md border border-border bg-[#0e1419]/95 px-3 py-2 shadow-xl backdrop-blur-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="font-display text-xs font-semibold text-foreground">
                  {hoveredCompany.name}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {hoveredCompany.symbol}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-[11px] tabular-nums">
                <span className="text-muted-foreground">Break-Even</span>
                <span className="text-right text-foreground">
                  {fmtExactUsd(hoveredCompany.breakEvenUsd)}
                </span>
                <span className="text-muted-foreground">Parity Ratio</span>
                <span className="text-right text-parity-cyan">
                  {fmtParityRatio(hoveredCompany.parityRatio)}
                </span>
                <span className="text-muted-foreground">Simulated P&amp;L</span>
                <span
                  className={cn(
                    "text-right font-medium",
                    (hoveredCompany.unrealizedPnlUsd ?? 0) >= 0
                      ? "text-parity-above"
                      : "text-parity-below"
                  )}
                >
                  {fmtCompactUsd(hoveredCompany.unrealizedPnlUsd, {
                    signed: true,
                  })}{" "}
                  ({fmtPct(hoveredCompany.unrealizedPnlPct, { signed: true })})
                </span>
                <span className="text-muted-foreground">DEX Overhang</span>
                <span className="text-right text-foreground">
                  {fmtMultiple(hoveredCompany.dexOverhangRatio)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Honesty & Attribution Footer inside Canvas */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">
          <span className="font-mono tabular-nums">
            {snapshot.disclosedCount} active disclosing ·{" "}
            {snapshot.undisclosedCount} undisclosed (excluded) ·{" "}
            {snapshot.exitedCount} exited at 0 SOL (excluded)
          </span>
          <span>
            Click any bar to inspect SEC/IR filings · Data via CoinGecko API &amp;
            Solana Mainnet RPC
          </span>
        </div>
      </div>
    </section>
  );
}
