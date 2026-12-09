export type TreasuryChain = "solana" | "bitcoin" | "ethereum";

export interface RawTreasuryCompany {
  name: string;
  symbol: string;
  country: string;
  total_holdings: number;
  total_entry_value_usd: number;
  total_current_value_usd: number;
  percentage_of_total_supply: number;
  entityId?: string | null;
}

export interface RawPublicTreasuryResponse {
  total_holdings: number;
  total_value_usd: number;
  market_cap_dominance: number;
  companies: RawTreasuryCompany[];
}

export interface RawEntityListItem {
  id: string;
  symbol?: string | null;
  name: string;
  country?: string | null;
  figi?: string | null;
}

export interface RawTreasuryTransaction {
  date: number;
  source_url?: string | null;
  coin_id: string;
  type: "buy" | "sell" | string;
  holding_net_change: number;
  transaction_value_usd: number;
  holding_balance: number;
  average_entry_value_usd?: number | null;
}

export interface TreasuryFiling {
  id: string;
  entityId: string;
  entityName: string;
  symbol: string;
  dateMs: number;
  dateIso: string;
  coinId: string;
  type: "buy" | "sell";
  holdingNetChange: number;
  absChangeSol: number;
  transactionValueUsd: number | null;
  impliedPriceUsd: number | null;
  holdingBalanceAfter: number;
  averageEntryValueUsd: number | null;
  sourceUrl: string | null;
  sourceHost: string | null;
  isFullExit: boolean;
}

export type ParityStatus =
  | "below_parity"
  | "above_parity"
  | "undisclosed"
  | "exited";

export interface AnalyzedCompany {
  name: string;
  symbol: string;
  country: string;
  entityId: string | null;
  totalHoldings: number;
  pctOfLiveSupply: number;
  reportedPctOfSupply: number;
  entryValueUsd: number | null;
  historicalEntryValueUsd: number | null;
  hasDisclosedBasis: boolean;
  breakEvenUsd: number | null;
  simulatedValueUsd: number;
  unrealizedPnlUsd: number | null;
  unrealizedPnlPct: number | null;
  parityRatio: number | null; // simulatedSolPrice / breakEvenUsd (1.0x = break-even parity)
  distanceToParityUsd: number | null; // simulatedSolPrice - breakEvenUsd
  multiplierToParity: number | null; // breakEvenUsd / simulatedSolPrice
  status: ParityStatus;
  dexOverhangRatio: number | null;
}

export interface ParitySnapshot {
  simulatedSolPriceUsd: number;
  circulatingSupplySol: number;
  topSolDexTvlUsd: number;
  totalCompanies: number;
  activeCompaniesCount: number;
  exitedCount: number;
  disclosedCount: number;
  undisclosedCount: number;
  belowParityCount: number;
  aboveParityCount: number;
  totalHoldingsSol: number;
  totalSimulatedValueUsd: number;
  pctOfLiveSupply: number;
  disclosedHoldingsSol: number;
  disclosedEntryValueUsd: number;
  disclosedSimulatedValueUsd: number;
  disclosedUnrealizedPnlUsd: number;
  disclosedUnrealizedPnlPct: number;
  weightedBreakEvenUsd: number | null;
  weightedParityRatio: number | null;
  multiplierToWeightedParity: number | null;
  maxBreakEvenUsd: number | null;
  aggregateDexOverhangRatio: number | null;
  companies: AnalyzedCompany[];
  disclosedCompanies: AnalyzedCompany[];
}

export interface ChainBenchmark {
  chain: TreasuryChain;
  label: string;
  ticker: "SOL" | "BTC" | "ETH";
  totalCompanies: number;
  disclosedCompanies: number;
  underwaterCompanies: number;
  pctDisclosedUnderwater: number;
  totalHoldings: number;
  totalCurrentValueUsd: number;
  pctOfSupplyHeld: number;
  disclosedEntryValueUsd: number;
  disclosedCurrentValueUsd: number;
  disclosedDrawdownUsd: number;
  disclosedDrawdownPct: number;
}

export interface HistoricalPricePoint {
  timestampMs: number;
  dateIso: string;
  priceUsd: number;
}

export interface DexPoolSummary {
  name: string;
  dex: string;
  tvlUsd: number;
  volume24hUsd: number;
  address: string;
}

export interface RawOnchainPool {
  id: string;
  attributes?: {
    name?: string;
    address?: string;
    reserve_in_usd?: string | number;
    volume_usd?: { h24?: string | number };
  };
  relationships?: {
    dex?: { data?: { id?: string } };
  };
}

export interface SolanaSupplyTelemetry {
  circulatingSol: number;
  totalSol: number;
  epoch: number | null;
  source: "mainnet_rpc" | "fallback";
  rpcHost: string;
}

export interface TreasuryOverviewPayload {
  fetchedAtIso: string;
  tier: "pro" | "demo" | "public";
  solPriceUsd: number;
  solChange24hPct: number;
  supply: SolanaSupplyTelemetry;
  topSolDexTvlUsd: number;
  topSolDexPools: DexPoolSummary[];
  companies: RawTreasuryCompany[];
  benchmarks: ChainBenchmark[];
  priceHistory365d: HistoricalPricePoint[];
  timelineFilings: TreasuryFiling[];
  entityIdsWithFilings: string[];
}
