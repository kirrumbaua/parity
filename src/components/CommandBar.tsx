"use client";

import { Code2, Download, MessageSquareShare, PanelRightOpen } from "lucide-react";
import { ParityLockup } from "@/components/ParityMark";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtExactUsd, fmtPct, fmtSol } from "@/lib/analytics/format";
import type { SolanaSupplyTelemetry } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

export type WorkbenchTab = "workbench" | "filings" | "liquidity" | "crosschain";

interface CommandBarProps {
  solPriceUsd: number;
  solChange24hPct: number;
  supply: SolanaSupplyTelemetry;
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
  isExporting,
  onExportPng,
  onOpenEmbed,
  onOpenThread,
  onOpenMobileInspector,
  selectedSymbol,
}: CommandBarProps) {
  const isUp = solChange24hPct >= 0;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-surface-deep">
      <div className="flex h-14 items-center justify-between gap-4 px-4">
        {/* Left: Quiet Brand Lockup and Live Market Readout */}
        <div className="flex min-w-0 items-center gap-4">
          <ParityLockup markSize={20} />

          <Separator
            orientation="vertical"
            className="hidden h-4 sm:block"
          />

          <div className="hidden items-center gap-4 text-xs tabular-nums text-muted-foreground sm:flex">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">SOL</span>
              <span className="font-medium text-foreground">
                {fmtExactUsd(solPriceUsd)}
              </span>
              <span
                className={cn(
                  "font-mono",
                  isUp ? "text-positive" : "text-negative"
                )}
              >
                {fmtPct(solChange24hPct, { signed: true })}
              </span>
            </div>

            <div className="hidden items-center gap-2 lg:flex">
              <span className="text-muted-foreground">Supply</span>
              <span className="font-medium text-foreground/90">
                {fmtSol(supply.circulatingSol, { compact: true })}
              </span>
              {supply.epoch !== null && (
                <span className="font-mono text-muted-foreground">
                  Epoch {supply.epoch}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Official shadcn TabsList */}
        <div className="hidden md:flex">
          <TabsList className="h-9 bg-background p-1">
            <TabsTrigger value="workbench" className="px-3 text-[13px] font-medium">
              Overview
            </TabsTrigger>
            <TabsTrigger value="filings" className="px-3 text-[13px] font-medium">
              Filings
            </TabsTrigger>
            <TabsTrigger value="liquidity" className="px-3 text-[13px] font-medium">
              Liquidity
            </TabsTrigger>
            <TabsTrigger value="crosschain" className="px-3 text-[13px] font-medium">
              Cross-chain
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Right: Quiet Actions + Single Primary Off-White Export Button */}
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenMobileInspector}
            className="h-8 gap-1.5 text-xs xl:hidden"
          >
            <PanelRightOpen className="size-4" strokeWidth={1.5} data-icon="inline-start" />
            <span className="hidden sm:inline">
              {selectedSymbol ? `Dossier (${selectedSymbol})` : "Dossier"}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenThread}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <MessageSquareShare className="size-4" strokeWidth={1.5} data-icon="inline-start" />
            <span className="hidden sm:inline">Thread</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenEmbed}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Code2 className="size-4" strokeWidth={1.5} data-icon="inline-start" />
            <span className="hidden sm:inline">Embed</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={onExportPng}
            disabled={isExporting}
            className="h-8 gap-1.5 text-xs font-medium"
          >
            <Download className="size-4" strokeWidth={1.5} data-icon="inline-start" />
            <span>{isExporting ? "Exporting" : "Export PNG"}</span>
          </Button>
        </div>
      </div>

      {/* Mobile Navigation Tabs */}
      <div className="border-t border-border bg-surface-deep px-4 py-2 md:hidden">
        <TabsList className="grid h-9 w-full grid-cols-4 bg-background p-1">
          <TabsTrigger value="workbench" className="px-1.5 text-xs">
            Overview
          </TabsTrigger>
          <TabsTrigger value="filings" className="px-1.5 text-xs">
            Filings
          </TabsTrigger>
          <TabsTrigger value="liquidity" className="px-1.5 text-xs">
            Liquidity
          </TabsTrigger>
          <TabsTrigger value="crosschain" className="px-1.5 text-xs">
            Cross-chain
          </TabsTrigger>
        </TabsList>
      </div>
    </header>
  );
}
