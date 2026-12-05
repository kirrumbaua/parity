"use client";

import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { ParityLockup } from "@/components/ParityMark";
import {
  computeProportionalColumns,
  simulateParity,
} from "@/lib/analytics/parity";
import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtParityRatio,
  fmtPct,
} from "@/lib/analytics/format";
import type { TreasuryOverviewPayload } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

interface EmbedParityViewProps {
  initialData: TreasuryOverviewPayload;
}

const W = 760;
const H = 290;
const PAD_L = 50;
const PAD_R = 16;
const PAD_T = 22;
const PAD_B = 52;
const PLOT_W = W - PAD_L - PAD_R;
const HORIZON_Y = 122;
const NEUTRAL_GAP = 7;
const MAX_UP = HORIZON_Y - PAD_T - NEUTRAL_GAP;
const MAX_DOWN = H - PAD_B - HORIZON_Y - NEUTRAL_GAP;

export function EmbedParityView({ initialData }: EmbedParityViewProps) {
  const [simPrice, setSimPrice] = useState<number>(() =>
    Number(initialData.solPriceUsd.toFixed(2))
  );

  const snapshot = useMemo(
    () =>
      simulateParity(
        initialData.companies,
        simPrice,
        initialData.supply.circulatingSol,
        initialData.topSolDexTvlUsd
      ),
    [
      initialData.companies,
      initialData.supply.circulatingSol,
      initialData.topSolDexTvlUsd,
      simPrice,
    ]
  );

  const columns = useMemo(
    () =>
      computeProportionalColumns(
        snapshot.disclosedCompanies,
        PLOT_W,
        8,
        "weighted",
        52
      ),
    [snapshot.disclosedCompanies]
  );

  const maxGainPct = useMemo(() => {
    let m = 100;
    for (const col of columns) {
      const p = col.company.unrealizedPnlPct ?? 0;
      if (p > m) m = Math.ceil(p / 50) * 50;
    }
    return m;
  }, [columns]);

  const presets = [
    { label: "Spot", value: Number(initialData.solPriceUsd.toFixed(2)) },
    { label: "$100", value: 100 },
    { label: "$150", value: 150 },
    { label: "$230", value: 230 },
  ];

  const isPositive = snapshot.disclosedUnrealizedPnlUsd >= 0;

  return (
    <main className="flex min-h-screen flex-col justify-between bg-[#070b0e] p-4 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-3">
          <ParityLockup markSize={20} wordmarkClassName="text-base" />
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <span className="text-muted-foreground">SOL</span>
            <span className="font-semibold text-foreground">
              {fmtExactUsd(simPrice)}
            </span>
            <span
              className={cn(
                "font-semibold",
                isPositive ? "text-parity-above" : "text-parity-below"
              )}
            >
              {fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, {
                signed: true,
              })}{" "}
              ({fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {presets.map((p) => {
            const active = Math.abs(simPrice - p.value) < 0.75;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => setSimPrice(p.value)}
                className={cn(
                  "rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors",
                  active
                    ? "border-foreground/35 bg-secondary text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="my-3 flex flex-1 flex-col justify-center rounded-lg border border-border bg-[#0b1013] p-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Embeddable Parity Solana corporate treasury break-even chart"
        >
          {[
            { y: PAD_T, label: `+${maxGainPct}%` },
            { y: HORIZON_Y + NEUTRAL_GAP + MAX_DOWN * 0.5, label: "-50%" },
            { y: HORIZON_Y + NEUTRAL_GAP + MAX_DOWN, label: "-100%" },
          ].map((tick) => (
            <g key={tick.label}>
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={tick.y}
                y2={tick.y}
                stroke="rgba(241,243,245,0.07)"
                strokeDasharray="3 4"
              />
              <text
                x={PAD_L - 8}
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

          {/* Neutral dark buffer separating Arctic Cyan datum from Rose/Emerald bars */}
          <rect
            x={PAD_L}
            y={HORIZON_Y - NEUTRAL_GAP}
            width={PLOT_W}
            height={NEUTRAL_GAP * 2}
            fill="#070b0e"
          />
          <line
            x1={PAD_L}
            x2={W - PAD_R}
            y1={HORIZON_Y}
            y2={HORIZON_Y}
            stroke="#3ea9cb"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text
            x={PAD_L - 8}
            y={HORIZON_Y + 3.5}
            textAnchor="end"
            fill="#54bcdf"
            fontSize="10"
            fontWeight="600"
            fontFamily="var(--font-jetbrains-mono), monospace"
          >
            1.00x
          </text>

          {columns.map((col) => {
            const c = col.company;
            const pct = c.unrealizedPnlPct ?? 0;
            const isAbove = pct >= 0;
            const x = PAD_L + col.x;
            const w = col.width;
            const cx = x + w / 2;
            const barH = Math.max(
              8,
              isAbove
                ? (Math.min(maxGainPct, pct) / maxGainPct) * MAX_UP
                : (Math.min(100, Math.abs(pct)) / 100) * MAX_DOWN
            );
            const barY = isAbove
              ? HORIZON_Y - NEUTRAL_GAP - barH
              : HORIZON_Y + NEUTRAL_GAP;
            const ticker = c.symbol.split(".")[0] || c.symbol;

            return (
              <g key={c.symbol}>
                <rect
                  x={x}
                  y={barY}
                  width={w}
                  height={barH}
                  rx="3"
                  fill={isAbove ? "#3fc6a0" : "#fb7185"}
                  fillOpacity={isAbove ? 0.88 : 0.78}
                />
                <text
                  x={cx}
                  y={isAbove ? barY - 6 : barY + barH + 13}
                  textAnchor="middle"
                  fill={isAbove ? "#3fc6a0" : "#fb7185"}
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {fmtPct(pct, { signed: true, decimals: 0 })}
                </text>
                <text
                  x={cx}
                  y={H - 24}
                  textAnchor="middle"
                  fill="#f1f3f5"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {ticker}
                </text>
                <text
                  x={cx}
                  y={H - 10}
                  textAnchor="middle"
                  fill="#9ea2a5"
                  fontSize="9"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {fmtExactUsd(c.breakEvenUsd, 0)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
        <span>
          Wtd Parity {fmtExactUsd(snapshot.weightedBreakEvenUsd)} (
          {fmtParityRatio(snapshot.weightedParityRatio)}) · Data via CoinGecko
          API
        </span>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-parity-cyan hover:underline"
        >
          Open Parity Workbench
          <ExternalLink className="size-3" />
        </a>
      </footer>
    </main>
  );
}
