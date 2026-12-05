"use client";

import {
  Code2,
  Download,
  FileText,
  Layers,
  MessageSquareShare,
  PanelRightOpen,
  SlidersHorizontal,
  Waves,
} from "lucide-react";
import { ParityLockup } from "@/components/ParityMark";
import { Button } from "@/components/ui/button";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtExactUsd, fmtPct, fmtSol } from "@/lib/analytics/format";
import type { SolanaSupplyTelemetry } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

export type WorkbenchTab = "workbench" | "filings" | "liquidity" | "crosschain";

interface CommandBarProps {
  solPriceUsd: number;
  solChange24hPct: number;
  supply: SolanaSupplyTelemetry;
  tier: "pro" | "demo" | "public";
  isExporting: boolean;
  onExportPng: () => void;
  onOpenEmbed: () => void;
  onOpenThread: () => void;
  onOpenMobileInspector: () => void;
  selectedSymbol?: string;
}

export function CommandBar({
  solPriceUsd,
  solChange24hPct,
  supply,
  tier,
  isExporting,
  onExportPng,
  onOpenEmbed,
  onOpenThread,
  onOpenMobileInspector,
  selectedSymbol,
}: CommandBarProps) {
  const isUp = solChange24hPct >= 0;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-[#070b0e]/95 backdrop-blur-md">
      <div className="flex h-[52px] items-center justify-between gap-3 px-3 sm:px-4">
        {/* Left: Brand Lockup + Live Telemetry */}
        <div className="flex min-w-0 items-center gap-3">
          <ParityLockup markSize={22} />

          <div
            className="hidden h-4 w-px bg-border sm:block"
            aria-hidden="true"
          />

          <div className="hidden items-center gap-3 font-mono text-[11px] tabular-nums text-muted-foreground sm:flex">
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <span
                className="size-1.5 rounded-full bg-parity-above"
                aria-hidden="true"
              />
              <span className="text-muted-foreground">SOL</span>
              <span className="font-medium">{fmtExactUsd(solPriceUsd)}</span>
              <span
                className={cn(
                  "text-[10px]",
                  isUp ? "text-parity-above" : "text-parity-below"
                )}
              >
                {fmtPct(solChange24hPct, { signed: true })}
              </span>
            </span>

            <span className="hidden items-center gap-1.5 lg:inline-flex">
              <span className="text-muted-foreground/60">Supply</span>
              <span className="text-foreground/90">
                {fmtSol(supply.circulatingSol, { compact: true })}
              </span>
              {supply.epoch !== null && (
                <span className="text-muted-foreground/75">
                  Ep {supply.epoch}
                </span>
              )}
            </span>

            <span className="hidden rounded border border-border bg-secondary/70 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-parity-cyan xl:inline-flex">
              CoinGecko {tier.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Center: Primary Workspace Tabs (Desktop) */}
        <div className="hidden md:flex">
          <TabsList className="h-8 bg-[#0e1419] border border-border p-0.5">
            <TabsTrigger
              value="workbench"
              className="gap-1.5 px-2.5 text-xs data-active:bg-[#171d21] data-active:text-foreground"
            >
              <SlidersHorizontal className="size-3.5" data-icon="inline-start" />
              Workbench
            </TabsTrigger>
            <TabsTrigger
              value="filings"
              className="gap-1.5 px-2.5 text-xs data-active:bg-[#171d21] data-active:text-foreground"
            >
              <FileText className="size-3.5" data-icon="inline-start" />
              Filings
            </TabsTrigger>
            <TabsTrigger
              value="liquidity"
              className="gap-1.5 px-2.5 text-xs data-active:bg-[#171d21] data-active:text-foreground"
            >
              <Waves className="size-3.5" data-icon="inline-start" />
              Liquidity
            </TabsTrigger>
            <TabsTrigger
              value="crosschain"
              className="gap-1.5 px-2.5 text-xs data-active:bg-[#171d21] data-active:text-foreground"
            >
              <Layers className="size-3.5" data-icon="inline-start" />
              Cross-Chain
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Right: Media & Inspector Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenMobileInspector}
            className="h-8 gap-1.5 border-border bg-card px-2.5 text-xs text-foreground hover:bg-secondary xl:hidden"
          >
            <PanelRightOpen className="size-3.5" data-icon="inline-start" />
            <span className="hidden sm:inline">
              {selectedSymbol ? `Dossier (${selectedSymbol})` : "Dossier"}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenThread}
            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground sm:px-2.5"
          >
            <MessageSquareShare className="size-3.5" data-icon="inline-start" />
            <span className="hidden sm:inline">X Thread</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenEmbed}
            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground sm:px-2.5"
          >
            <Code2 className="size-3.5" data-icon="inline-start" />
            <span className="hidden sm:inline">Embed</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={onExportPng}
            disabled={isExporting}
            className="h-8 gap-1.5 bg-foreground px-2.5 text-xs font-medium text-background hover:bg-foreground/90 sm:px-3"
          >
            <Download className="size-3.5" data-icon="inline-start" />
            <span>{isExporting ? "Exporting..." : "Export PNG"}</span>
          </Button>
        </div>
      </div>

      {/* Mobile Workspace Switcher Strip */}
      <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-[#0b1013] px-3 py-1.5 md:hidden">
        <TabsList className="grid h-8 w-full grid-cols-4 bg-[#0e1419] border border-border p-0.5">
          <TabsTrigger
            value="workbench"
            className="px-1.5 text-[11px] data-active:bg-[#171d21]"
          >
            Workbench
          </TabsTrigger>
          <TabsTrigger
            value="filings"
            className="px-1.5 text-[11px] data-active:bg-[#171d21]"
          >
            Filings
          </TabsTrigger>
          <TabsTrigger
            value="liquidity"
            className="px-1.5 text-[11px] data-active:bg-[#171d21]"
          >
            Liquidity
          </TabsTrigger>
          <TabsTrigger
            value="crosschain"
            className="px-1.5 text-[11px] data-active:bg-[#171d21]"
          >
            Cross-Chain
          </TabsTrigger>
        </TabsList>
      </div>
    </header>
  );
}
