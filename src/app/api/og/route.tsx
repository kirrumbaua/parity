import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import {
  PARITY_LOWER_ARC_PATH,
  PARITY_UPPER_ARC_PATH,
} from "@/components/ParityMark";
import {
  fmtCompactUsd,
  fmtExactUsd,
  fmtMultiple,
  fmtParityRatio,
  fmtPct,
  fmtSol,
} from "@/lib/analytics/format";
import { simulateParity } from "@/lib/analytics/parity";
import { parseSolQueryParam } from "@/lib/exportData";
import { getTreasuryOverview } from "@/lib/treasuryService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OG_HEADERS: Record<string, string> = {
  "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
  "Vercel-CDN-Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

function shortTicker(symbol: string, name: string): string {
  const base = symbol.split(".")[0] || symbol;
  if (base && base.length <= 6) return base;
  return name.split(" ")[0].slice(0, 7);
}

export async function GET(request: NextRequest) {
  const requestedSol = parseSolQueryParam(
    request.nextUrl.searchParams.get("sol")
  );

  try {
    const overview = await getTreasuryOverview();
    const simulatedSol =
      requestedSol !== null
        ? requestedSol
        : Number(overview.solPriceUsd.toFixed(2));
    const isSimulated = Math.abs(simulatedSol - overview.solPriceUsd) >= 0.5;
    const snapshot = simulateParity(
      overview.companies,
      simulatedSol,
      overview.supply.circulatingSol,
      overview.topSolDexTvlUsd
    );

    const pnlPositive = snapshot.disclosedUnrealizedPnlUsd >= 0;
    const pnlColor = pnlPositive ? "#3fc485" : "#e85966";

    const topCompanies = [...snapshot.disclosedCompanies]
      .sort((a, b) => b.totalHoldings - a.totalHoldings)
      .slice(0, 8);

    const maxAbsPct = Math.max(
      100,
      ...topCompanies.map((c) => Math.abs(c.unrealizedPnlPct ?? 0))
    );

    const summaryCopy = `${snapshot.activeCompaniesCount} active public companies hold ${fmtSol(snapshot.totalHoldingsSol, { compact: true })} (${fmtPct(snapshot.pctOfLiveSupply, { decimals: 2 })} of live Solana supply). ${snapshot.aboveParityCount} of ${snapshot.disclosedCount} disclosing firms sit above break-even parity.`;

    return new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#0f0f10",
            color: "#ededed",
            padding: "46px 56px 40px 56px",
            fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          }}
        >
          {/* Header Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <svg
                width="32"
                height="32"
                viewBox="0 0 100 100"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d={PARITY_UPPER_ARC_PATH} fill="#ededed" />
                <path
                  d={PARITY_LOWER_ARC_PATH}
                  fill="#ededed"
                  fillOpacity="0.46"
                />
              </svg>
              <span
                style={{
                  fontSize: "26px",
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  color: "#ededed",
                }}
              >
                Parity
              </span>
              <span
                style={{
                  fontSize: "16px",
                  color: "#8e8e93",
                  marginLeft: "8px",
                }}
              >
                Solana Corporate Treasury Intelligence
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "8px 16px",
                borderRadius: "8px",
                border: "1px solid #27272a",
                backgroundColor: "#171719",
                fontSize: "16px",
                color: "#ededed",
              }}
            >
              <span style={{ color: "#a1a1a6" }}>
                {isSimulated ? "Simulated SOL" : "Live SOL spot"}
              </span>
              <span style={{ fontWeight: 600 }}>
                {fmtExactUsd(simulatedSol)}
              </span>
            </div>
          </div>

          {/* Main 2-Column Stage */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "stretch",
              gap: "44px",
              width: "100%",
              flex: 1,
              marginTop: "28px",
              marginBottom: "24px",
            }}
          >
            {/* Left: Hero Figure + 3 Supporting Metrics */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                width: "540px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <span style={{ fontSize: "17px", color: "#a1a1a6" }}>
                  Corporate treasury unrealized P&amp;L
                </span>
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: "16px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "72px",
                      fontWeight: 600,
                      letterSpacing: "-0.03em",
                      lineHeight: 1,
                      color: pnlColor,
                    }}
                  >
                    {fmtCompactUsd(snapshot.disclosedUnrealizedPnlUsd, {
                      signed: true,
                    })}
                  </span>
                  <span
                    style={{
                      fontSize: "26px",
                      fontWeight: 500,
                      color: pnlColor,
                    }}
                  >
                    {fmtPct(snapshot.disclosedUnrealizedPnlPct, {
                      signed: true,
                    })}
                  </span>
                </div>
                <span
                  style={{
                    fontSize: "17px",
                    color: "#a1a1a6",
                    lineHeight: 1.45,
                  }}
                >
                  {summaryCopy}
                </span>
              </div>

              {/* 3 Hairline-Divided Metrics */}
              <div
                style={{
                  display: "flex",
                  borderTop: "1px solid #27272a",
                  borderBottom: "1px solid #27272a",
                  paddingTop: "18px",
                  paddingBottom: "18px",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ fontSize: "13px", color: "#8e8e93" }}>
                    Weighted parity
                  </span>
                  <span style={{ fontSize: "24px", fontWeight: 600 }}>
                    {fmtExactUsd(snapshot.weightedBreakEvenUsd)}
                  </span>
                  <span style={{ fontSize: "13px", color: "#8e8e93" }}>
                    {fmtParityRatio(snapshot.weightedParityRatio)} ratio
                  </span>
                </div>

                <div
                  style={{
                    width: "1px",
                    backgroundColor: "#27272a",
                    height: "62px",
                  }}
                />

                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ fontSize: "13px", color: "#8e8e93" }}>
                    Above parity
                  </span>
                  <span style={{ fontSize: "24px", fontWeight: 600 }}>
                    {snapshot.aboveParityCount} / {snapshot.disclosedCount}
                  </span>
                  <span style={{ fontSize: "13px", color: "#8e8e93" }}>
                    {snapshot.exitedCount} exited (0 SOL)
                  </span>
                </div>

                <div
                  style={{
                    width: "1px",
                    backgroundColor: "#27272a",
                    height: "62px",
                  }}
                />

                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ fontSize: "13px", color: "#8e8e93" }}>
                    DEX exit overhang
                  </span>
                  <span style={{ fontSize: "24px", fontWeight: 600 }}>
                    {fmtMultiple(snapshot.aggregateDexOverhangRatio)}
                  </span>
                  <span style={{ fontSize: "13px", color: "#8e8e93" }}>
                    vs {fmtCompactUsd(snapshot.topSolDexTvlUsd)} TVL
                  </span>
                </div>
              </div>
            </div>

            {/* Right: All Active Disclosing Companies Bidirectional Dislocation Bars */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                flex: 1,
                backgroundColor: "#141416",
                border: "1px solid #27272a",
                borderRadius: "14px",
                padding: "20px 24px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "6px",
                }}
              >
                <span style={{ fontSize: "15px", fontWeight: 600 }}>
                  Break-even dislocation ({topCompanies.length} disclosing)
                </span>
                <span style={{ fontSize: "13px", color: "#8e8e93" }}>
                  Below 0% parity | Above
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  flex: 1,
                  justifyContent: "center",
                }}
              >
                {topCompanies.map((c) => {
                  const pct = c.unrealizedPnlPct ?? 0;
                  const isPos = pct >= 0;
                  const fillPct = Math.max(
                    8,
                    Math.min(100, (Math.abs(pct) / maxAbsPct) * 100)
                  );
                  return (
                    <div
                      key={`${c.symbol}-${c.name}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        width: "100%",
                      }}
                    >
                      <div
                        style={{
                          width: "108px",
                          display: "flex",
                          alignItems: "baseline",
                          justifyContent: "space-between",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "#ededed",
                          }}
                        >
                          {shortTicker(c.symbol, c.name)}
                        </span>
                        <span
                          style={{
                            fontSize: "12px",
                            color: "#8e8e93",
                          }}
                        >
                          {fmtExactUsd(c.breakEvenUsd, 0)}
                        </span>
                      </div>

                      <div
                        style={{
                          flex: 1,
                          display: "flex",
                          alignItems: "center",
                          height: "14px",
                        }}
                      >
                        <div
                          style={{
                            flex: 1,
                            height: "12px",
                            backgroundColor: "#1f1f22",
                            borderTopLeftRadius: "4px",
                            borderBottomLeftRadius: "4px",
                            display: "flex",
                            justifyContent: "flex-end",
                            overflow: "hidden",
                          }}
                        >
                          {!isPos && (
                            <div
                              style={{
                                width: `${fillPct}%`,
                                height: "100%",
                                backgroundColor: "#e85966",
                                borderTopLeftRadius: "4px",
                                borderBottomLeftRadius: "4px",
                              }}
                            />
                          )}
                        </div>

                        <div
                          style={{
                            width: "2px",
                            height: "18px",
                            backgroundColor: "#52525b",
                          }}
                        />

                        <div
                          style={{
                            flex: 1,
                            height: "12px",
                            backgroundColor: "#1f1f22",
                            borderTopRightRadius: "4px",
                            borderBottomRightRadius: "4px",
                            display: "flex",
                            justifyContent: "flex-start",
                            overflow: "hidden",
                          }}
                        >
                          {isPos && (
                            <div
                              style={{
                                width: `${fillPct}%`,
                                height: "100%",
                                backgroundColor: "#3fc485",
                                borderTopRightRadius: "4px",
                                borderBottomRightRadius: "4px",
                              }}
                            />
                          )}
                        </div>
                      </div>

                      <span
                        style={{
                          width: "66px",
                          textAlign: "right",
                          fontSize: "13px",
                          fontWeight: 600,
                          color: isPos ? "#3fc485" : "#e85966",
                        }}
                      >
                        {fmtPct(pct, { signed: true, decimals: 0 })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid #27272a",
              paddingTop: "16px",
              fontSize: "14px",
              color: "#8e8e93",
            }}
          >
            <span>Data provided by CoinGecko · Solana Mainnet RPC</span>
            <span>parity-liard.vercel.app</span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: OG_HEADERS,
      }
    );
  } catch {
    return new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#0f0f10",
            color: "#ededed",
            padding: "56px",
            fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <svg
              width="38"
              height="38"
              viewBox="0 0 100 100"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d={PARITY_UPPER_ARC_PATH} fill="#ededed" />
              <path
                d={PARITY_LOWER_ARC_PATH}
                fill="#ededed"
                fillOpacity="0.46"
              />
            </svg>
            <span style={{ fontSize: "34px", fontWeight: 600 }}>Parity</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <span style={{ fontSize: "52px", fontWeight: 600 }}>
              Solana Corporate Treasury Intelligence
            </span>
            <span style={{ fontSize: "22px", color: "#a1a1a6" }}>
              Live break-even parity, unrealized P&amp;L simulator, DEX exit
              overhang, and primary SEC/IR filings.
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "16px",
              color: "#8e8e93",
            }}
          >
            <span>Data provided by CoinGecko · Solana Mainnet RPC</span>
            <span>parity-liard.vercel.app</span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          "Cache-Control": "public, max-age=15",
        },
      }
    );
  }
}
