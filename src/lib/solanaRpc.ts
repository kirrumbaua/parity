import { Connection } from "@solana/web3.js";
import { serverCache } from "@/lib/cache";
import type { SolanaSupplyTelemetry } from "@/lib/analytics/types";

const DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com";
const FALLBACK_CIRCULATING_SOL = 593_060_000;
const FALLBACK_TOTAL_SOL = 618_000_000;

function extractHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "api.mainnet-beta.solana.com";
  }
}

export async function getSolanaSupplyTelemetry(): Promise<SolanaSupplyTelemetry> {
  const rpcUrl = process.env.SOLANA_MAINNET_RPC_URL?.trim() || DEFAULT_RPC_URL;
  const rpcHost = extractHost(rpcUrl);

  return serverCache.getOrFetch(
    `solana:rpc_supply:${rpcHost}`,
    2 * 60_000,
    async () => {
      try {
        const connection = new Connection(rpcUrl, {
          commitment: "confirmed",
          disableRetryOnRateLimit: true,
        });

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Solana RPC timeout")), 6_500)
        );

        const [supplyRes, epochInfo] = await Promise.race([
          Promise.all([
            connection.getSupply({ excludeNonCirculatingAccountsList: true }),
            connection.getEpochInfo(),
          ]),
          timeoutPromise,
        ]);

        const circulatingSol = supplyRes.value.circulating / 1e9;
        const totalSol = supplyRes.value.total / 1e9;

        if (!Number.isFinite(circulatingSol) || circulatingSol <= 0) {
          throw new Error("Invalid circulating supply from Solana RPC");
        }

        return {
          circulatingSol,
          totalSol:
            Number.isFinite(totalSol) && totalSol > 0
              ? totalSol
              : circulatingSol,
          epoch: typeof epochInfo.epoch === "number" ? epochInfo.epoch : null,
          source: "mainnet_rpc",
          rpcHost,
        };
      } catch {
        return {
          circulatingSol: FALLBACK_CIRCULATING_SOL,
          totalSol: FALLBACK_TOTAL_SOL,
          epoch: null,
          source: "fallback",
          rpcHost,
        };
      }
    }
  );
}
