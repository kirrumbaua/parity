import { buildHeadline } from "@/lib/analytics/parity";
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

  // Quiet Graphite ground (#141415)
  ctx.fillStyle = "#141415";
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Brand Mark (monochrome sheared split-ring) + Title Case Parity
  ctx.save();
  ctx.translate(48, 36);
  ctx.scale(0.28, 0.28);
  ctx.fillStyle = "#ededed";
  ctx.fill(new Path2D(PARITY_UPPER_ARC_PATH));
  ctx.fillStyle = "rgba(237, 237, 237, 0.46)";
  ctx.fill(new Path2D(PARITY_LOWER_ARC_PATH));
  ctx.restore();

  ctx.fillStyle = "#ededed";
  ctx.font = '600 22px "Inter", system-ui, sans-serif';
  ctx.fillText("Parity", 86, 57);

  // Quiet right-aligned scenario text (zero neon badge)
  const isAtSpot = Math.abs(snapshot.simulatedSolPriceUsd - spotPriceUsd) < 0.5;
  const scenarioLabel = isAtSpot
    ? `SOL ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} live spot`
    : `SOL ${fmtExactUsd(snapshot.simulatedSolPriceUsd)} scenario`;
  ctx.textAlign = "right";
  ctx.fillStyle = "#a1a1a6";
  ctx.font = '500 13px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillText(scenarioLabel, CARD_W - 48, 56);

  // Headline
  ctx.textAlign = "left";
  const headline = buildHeadline(snapshot, spotPriceUsd).replace(/\.$/, "");
  ctx.fillStyle = "#ededed";
  ctx.font = '500 24px "Inter", system-ui, sans-serif';
  const lines = wrapLines(ctx, headline, CARD_W - 96);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 48, 106 + idx * 32);
  });

  // 4 Clean Graphite Stat Cards
  const stripY = lines.length > 1 ? 156 : 130;
  const cardGap = 14;
  const cardW = (CARD_W - 96 - cardGap * 3) / 4;
  const cardH = 82;

  const metrics = [
    {
      label: "Corporate holdings",
      value: fmtCompactUsd(snapshot.totalSimulatedValueUsd),
      sub: `${fmtSol(snapshot.totalHoldingsSol, { compact: true })} (${fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })} supply)`,
      color: "#ededed",
    },
    {
      label: "Disclosed P&L",
      value: fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, {
        signed: true,
      }),
      sub: `${fmtPct(snapshot.disclosedUnrealizedPnlPct, { signed: true })} across ${snapshot.disclosedCount} firms`,
      color: snapshot.disclosedUnrealizedPnlUsd >= 0 ? "#4cc38a" : "#e5484d",
    },
    {
      label: "Weighted parity",
      value: fmtExactUsd(snapshot.weightedBreakEvenUsd),
      sub: `${fmtParityRatio(snapshot.weightedParityRatio)} parity ratio`,
      color: "#ededed",
    },
    {
      label: "DEX exit overhang",
      value: fmtMultiple(snapshot.aggregateDexOverhangRatio),
      sub: `vs ${fmtCompactUsd(snapshot.topSolDexTvlUsd)} top DEX TVL`,
      color: "#ededed",
    },
  ];

  metrics.forEach((m, i) => {
    const x = 48 + i * (cardW + cardGap);
    drawRoundedRect(ctx, x, stripY, cardW, cardH, 12);
    ctx.fillStyle = "#19191b";
    ctx.fill();
    ctx.strokeStyle = "rgba(237, 237, 237, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#8e8e93";
    ctx.font = '400 12px "Inter", system-ui, sans-serif';
    ctx.fillText(m.label, x + 16, stripY + 24);

    ctx.fillStyle = m.color;
    ctx.font = '500 24px "Inter", system-ui, sans-serif';
    ctx.fillText(m.value, x + 16, stripY + 53);

    ctx.fillStyle = "#8e8e93";
    ctx.font = '400 11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(m.sub, x + 16, stripY + 71);
  });

  // Main Chart Card
  const panelY = stripY + cardH + 18;
  const panelW = CARD_W - 96;
  const panelH = CARD_H - panelY - 54;
  drawRoundedRect(ctx, 48, panelY, panelW, panelH, 12);
  ctx.fillStyle = "#19191b";
  ctx.fill();
  ctx.strokeStyle = "rgba(237, 237, 237, 0.08)";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ededed";
  ctx.font = '500 14px "Inter", system-ui, sans-serif';
  ctx.fillText("Break-even dislocation by company", 68, panelY + 28);

  ctx.textAlign = "right";
  ctx.font = '400 12px "Inter", system-ui, sans-serif';
  ctx.fillStyle = "#4cc38a";
  ctx.fillText("Above parity", CARD_W - 170, panelY + 28);
  ctx.fillStyle = "#e5484d";
  ctx.fillText("Below parity", CARD_W - 68, panelY + 28);

  const ordered =
    sortMode === "weighted"
      ? [...snapshot.disclosedCompanies].sort(
          (a, b) => b.totalHoldings - a.totalHoldings
        )
      : [...snapshot.disclosedCompanies].sort(
          (a, b) => (b.breakEvenUsd ?? 0) - (a.breakEvenUsd ?? 0)
        );

  const plotL = 110;
  const plotR = CARD_W - 72;
  const plotW = plotR - plotL;
  const plotTop = panelY + 52;
  const plotBottom = panelY + panelH - 54;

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

  // Subtle horizontal gridlines
  ctx.font = '400 11px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = "right";
  for (const tick of [maxGain, 0, -50, -100]) {
    const y = yForPct(tick);
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(plotL, y);
    ctx.lineTo(plotR, y);
    ctx.strokeStyle =
      tick === 0
        ? "rgba(237, 237, 237, 0.3)"
        : "rgba(237, 237, 237, 0.06)";
    ctx.lineWidth = tick === 0 ? 1.25 : 1;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = tick === 0 ? "#ededed" : "#8e8e93";
    ctx.fillText(`${tick > 0 ? "+" : ""}${tick}%`, plotL - 12, y + 4);
  }

  // Clean uniform Recharts-style bars
  const n = Math.max(1, ordered.length);
  const slotW = plotW / n;
  const barW = Math.min(72, slotW * 0.64);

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
    ctx.globalAlpha = 0.86;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = isPos ? "#4cc38a" : "#e5484d";
    ctx.font = '500 12px "Inter", system-ui, sans-serif';
    ctx.fillText(
      fmtPct(pct, { signed: true, decimals: 0 }),
      cx,
      isPos ? barY - 8 : barY + barH + 16
    );

    const ticker = c.symbol.split(".")[0] || c.symbol;
    ctx.fillStyle = "#ededed";
    ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(ticker, cx, panelY + panelH - 22);

    ctx.fillStyle = "#8e8e93";
    ctx.font = '400 11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(fmtExactUsd(c.breakEvenUsd, 0), cx, panelY + panelH - 8);
  });

  // Clean footer attribution (zero middots)
  ctx.textAlign = "left";
  ctx.fillStyle = "#8e8e93";
  ctx.font = '400 11px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillText(
    `${snapshot.disclosedCount} active disclosing charted. ${snapshot.undisclosedCount} undisclosed and ${snapshot.exitedCount} exited excluded.`,
    48,
    CARD_H - 20
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#a1a1a6";
  ctx.fillText(
    "Data via CoinGecko API and Solana Mainnet RPC  @0xkakarotsh",
    CARD_W - 48,
    CARD_H - 20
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
