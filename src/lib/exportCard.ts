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
  sortMode: "weighted" | "equal"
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

  // Open Graphite canvas (#0f0f10) matching the web app, zero boxed KPI soup
  ctx.fillStyle = "#0f0f10";
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Top Header Row: Parity mark + wordmark on left, live SOL price on right
  ctx.save();
  ctx.translate(56, 38);
  ctx.scale(0.26, 0.26);
  ctx.fillStyle = "#ededed";
  ctx.fill(new Path2D(PARITY_UPPER_ARC_PATH));
  ctx.fillStyle = "rgba(237, 237, 237, 0.46)";
  ctx.fill(new Path2D(PARITY_LOWER_ARC_PATH));
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ededed";
  ctx.font = '600 20px "Inter", system-ui, sans-serif';
  ctx.fillText("Parity", 92, 57);

  const isAtSpot = Math.abs(snapshot.simulatedSolPriceUsd - spotPriceUsd) < 0.5;
  ctx.textAlign = "right";
  ctx.fillStyle = "#8e8e93";
  ctx.font = '500 14px "Inter", system-ui, sans-serif';
  ctx.fillText(
    isAtSpot
      ? `SOL ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} live spot`
      : `SOL ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} scenario`,
    CARD_W - 56,
    56
  );

  // Monumental Open Hero Figure (just like the web app, zero KPI card boxes!)
  const pnlPos = snapshot.disclosedUnrealizedPnlUsd >= 0;
  ctx.textAlign = "left";
  ctx.fillStyle = "#8e8e93";
  ctx.font = '400 14px "Inter", system-ui, sans-serif';
  ctx.fillText("Solana corporate treasury unrealized P&L", 56, 108);

  const heroVal = fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, {
    signed: true,
  });
  ctx.fillStyle = pnlPos ? "#4cc38a" : "#e5484d";
  ctx.font = '500 52px "Inter", system-ui, sans-serif';
  ctx.fillText(heroVal, 56, 166);
  const heroWidth = ctx.measureText(heroVal).width;

  const pctLabel = fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true });
  ctx.font = '500 20px "Inter", system-ui, sans-serif';
  ctx.fillText(pctLabel, 56 + heroWidth + 16, 164);
  const pctWidth = ctx.measureText(pctLabel).width;

  ctx.fillStyle = "#8e8e93";
  ctx.font = '400 16px "Inter", system-ui, sans-serif';
  ctx.fillText(
    `across ${snapshot.disclosedCount} disclosing public companies`,
    56 + heroWidth + 16 + pctWidth + 12,
    164
  );

  // Hairline-divided supporting figures bar (ZERO boxes!)
  const barTop = 190;
  const barBot = 256;
  ctx.strokeStyle = "rgba(237, 237, 237, 0.09)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, barTop);
  ctx.lineTo(CARD_W - 56, barTop);
  ctx.moveTo(56, barBot);
  ctx.lineTo(CARD_W - 56, barBot);
  ctx.stroke();

  const stats = [
    {
      label: "Corporate value",
      val: fmtCompactUsd(snapshot.totalSimulatedValueUsd),
      sub: `${fmtSol(snapshot.totalHoldingsSol, { compact: true })} (${fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })})`,
    },
    {
      label: "Weighted parity",
      val: fmtExactUsd(snapshot.weightedBreakEvenUsd),
      sub: `${fmtParityRatio(snapshot.weightedParityRatio)} parity ratio`,
    },
    {
      label: "DEX exit overhang",
      val: fmtMultiple(snapshot.aggregateDexOverhangRatio),
      sub: `vs ${fmtCompactUsd(snapshot.topSolDexTvlUsd)} top DEX TVL`,
    },
    {
      label: "Excluded from P&L",
      val: `${snapshot.undisclosedCount + snapshot.exitedCount} firms`,
      sub: `${snapshot.undisclosedCount} undisclosed, ${snapshot.exitedCount} exited`,
    },
  ];

  const colW = (CARD_W - 112) / 4;
  stats.forEach((s, i) => {
    const x = 56 + i * colW;
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(x - 16, barTop + 12);
      ctx.lineTo(x - 16, barBot - 12);
      ctx.strokeStyle = "rgba(237, 237, 237, 0.08)";
      ctx.stroke();
    }
    ctx.fillStyle = "#8e8e93";
    ctx.font = '400 12px "Inter", system-ui, sans-serif';
    ctx.fillText(s.label, x, barTop + 20);

    ctx.fillStyle = "#ededed";
    ctx.font = '500 20px "Inter", system-ui, sans-serif';
    ctx.fillText(s.val, x, barTop + 44);

    ctx.fillStyle = "#8e8e93";
    ctx.font = '400 11px "Inter", system-ui, sans-serif';
    ctx.fillText(s.sub, x, barTop + 60);
  });

  // Open Full-Width Break-Even Chart directly on canvas (zero inner card box)
  const ordered =
    sortMode === "weighted"
      ? [...snapshot.disclosedCompanies].sort(
          (a, b) => b.totalHoldings - a.totalHoldings
        )
      : [...snapshot.disclosedCompanies].sort(
          (a, b) => (b.breakEvenUsd ?? 0) - (a.breakEvenUsd ?? 0)
        );

  ctx.textAlign = "left";
  ctx.fillStyle = "#ededed";
  ctx.font = '500 15px "Inter", system-ui, sans-serif';
  ctx.fillText("Break-even dislocation by company", 56, 294);

  ctx.textAlign = "right";
  ctx.font = '400 12px "Inter", system-ui, sans-serif';
  ctx.fillStyle = "#4cc38a";
  ctx.fillText("Above parity", CARD_W - 156, 294);
  ctx.fillStyle = "#e5484d";
  ctx.fillText("Below parity", CARD_W - 56, 294);

  const plotL = 108;
  const plotR = CARD_W - 56;
  const plotW = plotR - plotL;
  const plotTop = 324;
  const plotBottom = 564;

  let maxGain = 50;
  for (const c of ordered) {
    const p = c.unrealizedPnlPct ?? 0;
    if (p > maxGain) maxGain = Math.ceil(p / 25) * 25;
  }
  const minLoss = -100;
  const totalRange = maxGain - minLoss;
  const yForPct = (pct: number) =>
    plotTop + ((maxGain - pct) / totalRange) * (plotBottom - plotTop);
  const zeroY = yForPct(0);

  ctx.font = '400 11px "Inter", system-ui, sans-serif';
  ctx.textAlign = "right";
  for (const tick of [maxGain, 0, -50, -100]) {
    const y = yForPct(tick);
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(plotL, y);
    ctx.lineTo(plotR, y);
    ctx.strokeStyle =
      tick === 0
        ? "rgba(237, 237, 237, 0.34)"
        : "rgba(237, 237, 237, 0.06)";
    ctx.lineWidth = tick === 0 ? 1.25 : 1;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = tick === 0 ? "#ededed" : "#8e8e93";
    ctx.fillText(`${tick > 0 ? "+" : ""}${tick}%`, plotL - 12, y + 4);
  }

  const n = Math.max(1, ordered.length);
  const slotW = plotW / n;
  const barW = Math.min(76, slotW * 0.62);

  ctx.textAlign = "center";
  ordered.forEach((c, idx) => {
    const pct = c.unrealizedPnlPct ?? 0;
    const isPos = pct >= 0;
    const cx = plotL + slotW * idx + slotW / 2;
    const x = cx - barW / 2;
    const valY = yForPct(Math.max(minLoss, Math.min(maxGain, pct)));
    const barY = isPos ? valY : zeroY;
    const barH = Math.max(4, Math.abs(valY - zeroY));

    drawRoundedRect(ctx, x, barY, barW, barH, 5);
    ctx.fillStyle = isPos ? "#4cc38a" : "#e5484d";
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = isPos ? "#4cc38a" : "#e5484d";
    ctx.font = '500 12px "Inter", system-ui, sans-serif';
    ctx.fillText(
      fmtPct(pct, { signed: true, decimals: 0 }),
      cx,
      isPos ? barY - 8 : barY + barH + 17
    );

    const ticker = c.symbol.split(".")[0] || c.symbol;
    ctx.fillStyle = "#ededed";
    ctx.font = '500 12px "Inter", system-ui, sans-serif';
    ctx.fillText(ticker, cx, 594);

    ctx.fillStyle = "#8e8e93";
    ctx.font = '400 11px "Inter", system-ui, sans-serif';
    ctx.fillText(fmtExactUsd(c.breakEvenUsd, 0), cx, 610);
  });

  // Footer attribution
  ctx.beginPath();
  ctx.moveTo(56, 632);
  ctx.lineTo(CARD_W - 56, 632);
  ctx.strokeStyle = "rgba(237, 237, 237, 0.08)";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#8e8e93";
  ctx.font = '400 12px "Inter", system-ui, sans-serif';
  ctx.fillText(
    `${snapshot.disclosedCount} active disclosing firms charted. ${snapshot.undisclosedCount} undisclosed and ${snapshot.exitedCount} exited (0 SOL) excluded.`,
    56,
    654
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#a1a1a6";
  ctx.fillText(
    "Data provided by CoinGecko · Solana Mainnet RPC  @0xkakarotsh",
    CARD_W - 56,
    654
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
