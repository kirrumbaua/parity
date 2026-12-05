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
import type { ParitySnapshot } from "@/lib/analytics/types";
import {
  PARITY_LOWER_ARC_PATH,
  PARITY_UPPER_ARC_PATH,
} from "@/components/ParityMark";

const CARD_W = 1200;
const CARD_H = 675;

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function exportParityCardPng(
  snapshot: ParitySnapshot,
  spotPriceUsd: number,
  columnMode: "weighted" | "equal"
): Promise<void> {
  if (typeof document === "undefined") return;
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background ground (#070B0E Abyssal Slate)
  ctx.fillStyle = "#070b0e";
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle top border accent
  ctx.fillStyle = "rgba(62, 169, 203, 0.35)";
  ctx.fillRect(0, 0, CARD_W, 2);

  // Brand Mark (exact sheared split-ring paths) + Title Case "Parity"
  ctx.save();
  ctx.translate(48, 34);
  ctx.scale(0.32, 0.32);
  ctx.fillStyle = "#3ea9cb";
  ctx.fill(new Path2D(PARITY_UPPER_ARC_PATH));
  ctx.fillStyle = "#f1f3f5";
  ctx.fill(new Path2D(PARITY_LOWER_ARC_PATH));
  ctx.restore();

  ctx.fillStyle = "#f1f3f5";
  ctx.font = '700 24px "Archivo", system-ui, sans-serif';
  ctx.fillText("Parity", 90, 58);

  // Top-right SOL scenario pill
  const isAtSpot = Math.abs(snapshot.simulatedSolPriceUsd - spotPriceUsd) < 0.5;
  const badgeText = isAtSpot
    ? `SOL ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} · LIVE SPOT`
    : `SOL ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} · SCENARIO`;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  const badgeW = ctx.measureText(badgeText).width + 28;
  drawRoundedRect(ctx, CARD_W - 48 - badgeW, 34, badgeW, 32, 6);
  ctx.fillStyle = "#0e1419";
  ctx.fill();
  ctx.strokeStyle = "rgba(241,243,245,0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#54bcdf";
  ctx.fillText(badgeText, CARD_W - 48 - badgeW + 14, 54);

  // Headline
  const headline = buildHeadline(snapshot, spotPriceUsd);
  ctx.fillStyle = "#f1f3f5";
  ctx.font = '600 23px "Archivo", system-ui, sans-serif';
  const lines = wrapLines(ctx, headline, CARD_W - 96);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 48, 108 + idx * 30);
  });

  // Unified 4-metric strip
  const stripY = lines.length > 1 ? 156 : 132;
  const stripW = CARD_W - 96;
  const stripH = 74;
  drawRoundedRect(ctx, 48, stripY, stripW, stripH, 8);
  ctx.fillStyle = "#0e1419";
  ctx.fill();
  ctx.strokeStyle = "rgba(241,243,245,0.1)";
  ctx.stroke();

  const metrics = [
    {
      label: "Corporate SOL",
      value: fmtSol(snapshot.totalHoldingsSol, { compact: true }),
      sub: `${fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })} of RPC supply`,
      color: "#f1f3f5",
    },
    {
      label: "Active Disclosed P&L",
      value: fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, {
        signed: true,
      }),
      sub: `${fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })} (${snapshot.belowParityCount}/${snapshot.disclosedCount} below)`,
      color: snapshot.disclosedUnrealizedPnlUsd >= 0 ? "#3fc6a0" : "#fb7185",
    },
    {
      label: "Weighted Parity",
      value: fmtExactUsd(snapshot.weightedBreakEvenUsd),
      sub: `${fmtParityRatio(snapshot.weightedParityRatio)} parity ratio`,
      color: "#54bcdf",
    },
    {
      label: "DEX Exit Overhang",
      value: fmtMultiple(snapshot.aggregateDexOverhangRatio),
      sub: `vs ${fmtCompactUsd(snapshot.topSolDexTvlUsd)} top pools`,
      color: "#f1f3f5",
    },
  ];

  const colW = stripW / 4;
  metrics.forEach((m, i) => {
    const x = 48 + i * colW;
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(x, stripY + 10);
      ctx.lineTo(x, stripY + stripH - 10);
      ctx.strokeStyle = "rgba(241,243,245,0.09)";
      ctx.stroke();
    }
    ctx.fillStyle = "#9ea2a5";
    ctx.font = '500 11px "Roboto", system-ui, sans-serif';
    ctx.fillText(m.label, x + 18, stripY + 23);

    ctx.fillStyle = m.color;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(m.value, x + 18, stripY + 49);

    ctx.fillStyle = "#9ea2a5";
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillText(m.sub, x + 18, stripY + 65);
  });

  // Chart panel
  const panelY = stripY + stripH + 18;
  const panelH = CARD_H - panelY - 56;
  drawRoundedRect(ctx, 48, panelY, stripW, panelH, 8);
  ctx.fillStyle = "#0b1013";
  ctx.fill();
  ctx.strokeStyle = "rgba(241,243,245,0.09)";
  ctx.stroke();

  // Subtle chart header & inline legend inside panel
  ctx.textAlign = "left";
  ctx.fillStyle = "#d2d4d6";
  ctx.font = '600 12px "Archivo", system-ui, sans-serif';
  ctx.fillText("Break-Even Parity Dislocation", 66, panelY + 22);

  ctx.textAlign = "right";
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillStyle = "#fb7185";
  ctx.fillText("Below Parity", CARD_W - 66, panelY + 22);
  ctx.fillStyle = "#54bcdf";
  ctx.fillText("1.00x Horizon", CARD_W - 172, panelY + 22);
  ctx.fillStyle = "#3fc6a0";
  ctx.fillText("Above Parity", CARD_W - 284, panelY + 22);

  const plotL = 104;
  const plotR = CARD_W - 68;
  const plotW = plotR - plotL;
  const horizonY = panelY + Math.round(panelH * 0.47);
  const neutralGap = 9;
  const maxUp = horizonY - (panelY + 42) - neutralGap;
  const maxDown = panelY + panelH - 52 - horizonY - neutralGap;

  // Gridlines
  ctx.font = '400 11px "JetBrains Mono", monospace';
  ctx.textAlign = "right";
  const gridTicks = [
    { y: panelY + 42, label: "+100%" },
    { y: horizonY + neutralGap + maxDown * 0.5, label: "-50%" },
    { y: horizonY + neutralGap + maxDown, label: "-100%" },
  ];
  for (const t of gridTicks) {
    ctx.beginPath();
    ctx.setLineDash([4, 5]);
    ctx.moveTo(plotL, t.y);
    ctx.lineTo(plotR, t.y);
    ctx.strokeStyle = "rgba(241,243,245,0.08)";
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#788086";
    ctx.fillText(t.label, plotL - 10, t.y + 4);
  }

  // Dedicated dark channel separating Arctic Cyan datum from Rose/Emerald bars
  ctx.fillStyle = "#070b0e";
  ctx.fillRect(plotL, horizonY - neutralGap, plotW, neutralGap * 2);
  ctx.beginPath();
  ctx.setLineDash([7, 5]);
  ctx.moveTo(plotL, horizonY);
  ctx.lineTo(plotR, horizonY);
  ctx.strokeStyle = "#3ea9cb";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#54bcdf";
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText("1.00x", plotL - 10, horizonY + 4);

  const cols = computeProportionalColumns(
    snapshot.disclosedCompanies,
    plotW,
    12,
    columnMode,
    68
  );

  let maxGain = 100;
  for (const col of cols) {
    const p = col.company.unrealizedPnlPct ?? 0;
    if (p > maxGain) maxGain = Math.ceil(p / 50) * 50;
  }

  ctx.textAlign = "center";
  for (const col of cols) {
    const c = col.company;
    const pct = c.unrealizedPnlPct ?? 0;
    const isAbove = pct >= 0;
    const x = plotL + col.x;
    const w = col.width;
    const cx = x + w / 2;

    const barH = Math.max(
      10,
      isAbove
        ? (Math.min(maxGain, pct) / maxGain) * maxUp
        : (Math.min(100, Math.abs(pct)) / 100) * maxDown
    );
    const barY = isAbove
      ? horizonY - neutralGap - barH
      : horizonY + neutralGap;

    const grad = ctx.createLinearGradient(x, barY, x, barY + barH);
    if (isAbove) {
      grad.addColorStop(0, "#3fc6a0");
      grad.addColorStop(1, "#2bb28e");
    } else {
      grad.addColorStop(0, "#fb7185");
      grad.addColorStop(1, "#8a2c3d");
    }

    drawRoundedRect(ctx, x, barY, w, barH, 4);
    ctx.fillStyle = grad;
    ctx.fill();

    // Percentage label
    ctx.fillStyle = isAbove ? "#3fc6a0" : "#fb7185";
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(
      fmtPct(pct, { signed: true, decimals: 0 }),
      cx,
      isAbove ? barY - 8 : barY + barH + 15
    );

    // Ticker & break-even footer
    const ticker = c.symbol.split(".")[0] || c.symbol;
    ctx.fillStyle = "#f1f3f5";
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(ticker, cx, panelY + panelH - 25);

    ctx.fillStyle = "#9ea2a5";
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillText(fmtExactUsd(c.breakEvenUsd, 0), cx, panelY + panelH - 10);
  }

  // Footer attribution
  ctx.textAlign = "left";
  ctx.fillStyle = "#9ea2a5";
  ctx.font = '400 12px "JetBrains Mono", monospace';
  ctx.fillText(
    `${snapshot.disclosedCount} active disclosing · ${snapshot.undisclosedCount} undisclosed & ${snapshot.exitedCount} exited (0 SOL) excluded`,
    48,
    CARD_H - 22
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#d2d4d6";
  ctx.fillText(
    "Data via CoinGecko API & Solana Mainnet RPC · @0xkakarotsh",
    CARD_W - 48,
    CARD_H - 22
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `parity-sol-treasuries-${Math.round(snapshot.simulatedSolPriceUsd)}usd.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
