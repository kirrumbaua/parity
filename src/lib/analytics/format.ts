const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function isValidNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clampDecimals(decimals: number): number {
  if (!Number.isFinite(decimals)) return 2;
  return Math.max(0, Math.min(6, Math.trunc(decimals)));
}

export function fmtCompactUsd(
  value: number | null | undefined,
  options?: { signed?: boolean }
): string {
  if (!isValidNumber(value)) return "--";
  const signed = options?.signed ?? false;
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : signed && value > 0 ? "+" : "";

  if (abs === 0) return "$0.00";
  if (abs >= 1_000_000_000) {
    const num = abs / 1_000_000_000;
    const dec = num >= 100 ? 0 : num >= 10 ? 1 : 2;
    return `${sign}$${num.toFixed(dec)}B`;
  }
  if (abs >= 1_000_000) {
    const num = abs / 1_000_000;
    const dec = num >= 100 ? 1 : num >= 10 ? 1 : 2;
    return `${sign}$${num.toFixed(dec)}M`;
  }
  if (abs >= 1_000) {
    const num = abs / 1_000;
    const dec = num >= 100 ? 0 : 1;
    return `${sign}$${num.toFixed(dec)}K`;
  }
  return `${sign}$${abs.toFixed(2)}`;
}

export function fmtExactUsd(
  value: number | null | undefined,
  decimals = 2
): string {
  if (!isValidNumber(value)) return "--";
  const safeDecimals = clampDecimals(decimals);
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: safeDecimals,
    maximumFractionDigits: safeDecimals,
  });
  return `${sign}$${formatted}`;
}

export function fmtSol(
  value: number | null | undefined,
  options?: { compact?: boolean; signed?: boolean }
): string {
  if (!isValidNumber(value)) return "--";
  const compact = options?.compact ?? false;
  const signed = options?.signed ?? false;
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : signed && value > 0 ? "+" : "";

  if (!compact) {
    return `${sign}${Math.round(abs).toLocaleString("en-US")} SOL`;
  }

  if (abs >= 1_000_000) {
    const num = abs / 1_000_000;
    const dec = num >= 100 ? 1 : 2;
    return `${sign}${num.toFixed(dec)}M SOL`;
  }
  if (abs >= 1_000) {
    const num = abs / 1_000;
    const dec = num >= 100 ? 0 : 1;
    return `${sign}${num.toFixed(dec)}K SOL`;
  }
  return `${sign}${Math.round(abs).toLocaleString("en-US")} SOL`;
}

export function fmtPct(
  value: number | null | undefined,
  options?: { signed?: boolean; decimals?: number }
): string {
  if (!isValidNumber(value)) return "--";
  const signed = options?.signed ?? false;
  const dec = clampDecimals(options?.decimals ?? 1);
  const sign = value < 0 ? "-" : signed && value > 0 ? "+" : "";
  return `${sign}${Math.abs(value).toFixed(dec)}%`;
}

export function fmtMultiple(value: number | null | undefined): string {
  if (!isValidNumber(value) || value < 0) return "--";
  if (value >= 100) return `${Math.round(value)}x`;
  return `${value.toFixed(1)}x`;
}

export function fmtParityRatio(value: number | null | undefined): string {
  if (!isValidNumber(value) || value < 0) return "--";
  return `${value.toFixed(2)}x`;
}

export function fmtDateShort(
  dateMsOrIso: number | string | null | undefined
): string {
  if (dateMsOrIso === null || dateMsOrIso === undefined) return "--";
  const date = new Date(dateMsOrIso);
  if (Number.isNaN(date.getTime())) return "--";
  const month = MONTHS_SHORT[date.getUTCMonth()];
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  return `${month} ${day}, ${year}`;
}

export function formatTickerRegion(
  symbol: string,
  country: string | null | undefined
): string {
  const cleanSym = symbol.trim();
  const cleanCountry = (country ?? "").trim();
  if (!cleanCountry || cleanCountry === "--") {
    return cleanSym;
  }
  const upperSym = cleanSym.toUpperCase();
  const upperCountry = cleanCountry.toUpperCase();
  if (
    upperSym.endsWith(`.${upperCountry}`) ||
    upperSym === upperCountry
  ) {
    return cleanSym;
  }
  return `${cleanSym} · ${cleanCountry}`;
}

const DEX_LABEL_MAP: Record<string, string> = {
  orca: "Orca",
  whirlpool: "Orca Whirlpool",
  "raydium-clmm": "Raydium CLMM",
  "raydium-cpmm": "Raydium CPMM",
  raydium: "Raydium",
  "meteora-dlmm": "Meteora DLMM",
  meteora: "Meteora",
  "pancakeswap-v3-solana": "PancakeSwap v3",
  lifinity: "Lifinity",
  phoenix: "Phoenix",
};

export function formatDexLabel(dexId: string): string {
  const trimmed = dexId.trim();
  if (!trimmed) return "Solana DEX";
  const mapped = DEX_LABEL_MAP[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed
    .replace(/-solana$/i, "")
    .split("-")
    .map((part) => {
      const upper = part.toUpperCase();
      if (upper === "CLMM" || upper === "CPMM" || upper === "DLMM" || upper === "AMM") {
        return upper;
      }
      if (/^v\d+$/i.test(part)) return part.toLowerCase();
      return part ? part[0].toUpperCase() + part.slice(1) : "";
    })
    .filter(Boolean)
    .join(" ");
}

export function parsePoolLabel(name: string): {
  pair: string;
  feeTier: string | null;
} {
  const trimmed = name.trim();
  const match = trimmed.match(/^(.*?)\s+(\d+(?:\.\d+)?%)$/);
  if (!match) {
    return { pair: trimmed, feeTier: null };
  }
  return {
    pair: match[1].trim(),
    feeTier: match[2].trim(),
  };
}

export function formatPoolSubLabel(
  dexId: string,
  feeTier: string | null,
  address?: string | null
): string {
  const dexLabel = formatDexLabel(dexId);
  if (feeTier) {
    return `${dexLabel} · ${feeTier}`;
  }
  const cleanAddr = (address ?? "").trim().replace(/^solana_/i, "");
  if (cleanAddr.length >= 4) {
    return `${dexLabel} · ...${cleanAddr.slice(-4)}`;
  }
  return dexLabel;
}
