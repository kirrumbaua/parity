"use client";

import { Code2, Download, MessageSquareShare, PanelRightOpen } from "lucide-react";
import { ParityLockup } from "@/components/ParityMark";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtExactUsd, fmtPct } from "@/lib/analytics/format";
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
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Brand Lockup + Clean Inline Text Navigation */}
        <div className="flex min-w-0 items-center gap-6">
          <ParityLockup markSize={20} />

          <TabsList
            variant="line"
            className="hidden h-14 items-center gap-1 bg-transparent p-0 md:inline-flex"
          >
            <TabsTrigger
              value="workbench"
              className="h-14 rounded-none border-0 px-3 text-[13px] font-medium text-muted-foreground after:bottom-0 after:h-[1.5px] data-active:bg-transparent data-active:text-foreground dark:data-active:bg-transparent"
            >
              Overview
            </TabsTrigger>
            <TabsTrigger
              value="filings"
              className="h-14 rounded-none border-0 px-3 text-[13px] font-medium text-muted-foreground after:bottom-0 after:h-[1.5px] data-active:bg-transparent data-active:text-foreground dark:data-active:bg-transparent"
            >
              Filings
            </TabsTrigger>
            <TabsTrigger
              value="liquidity"
              className="h-14 rounded-none border-0 px-3 text-[13px] font-medium text-muted-foreground after:bottom-0 after:h-[1.5px] data-active:bg-transparent data-active:text-foreground dark:data-active:bg-transparent"
            >
              Liquidity
            </TabsTrigger>
            <TabsTrigger
              value="crosschain"
              className="h-14 rounded-none border-0 px-3 text-[13px] font-medium text-muted-foreground after:bottom-0 after:h-[1.5px] data-active:bg-transparent data-active:text-foreground dark:data-active:bg-transparent"
            >
              Cross-chain
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Right: Quiet Live Spot Readout + Utility Actions */}
        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-2 text-xs tabular-nums text-muted-foreground lg:flex">
            <span>SOL</span>
            <span className="font-medium text-foreground">
              {fmtExactUsd(solPriceUsd)}
            </span>
            <span className={cn(isUp ? "text-positive" : "text-negative")}>
              {fmtPct(solChange24hPct, { signed: true })}
            </span>
            {supply.epoch !== null && (
              <>
                <Separator orientation="vertical" className="mx-1 h-3.5" />
                <span>Epoch {supply.epoch}</span>
              </>
            )}
          </div>

          <Separator
            orientation="vertical"
            className="hidden h-4 lg:block"
          />

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenMobileInspector}
              className="h-8 gap-1.5 text-xs lg:hidden"
            >
              <PanelRightOpen
                className="size-3.5"
                strokeWidth={1.75}
                data-icon="inline-start"
              />
              <span className="hidden sm:inline">
                {selectedSymbol ? `Dossier (${selectedSymbol})` : "Dossier"}
              </span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onOpenThread}
              className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <MessageSquareShare
                className="size-3.5"
                strokeWidth={1.75}
                data-icon="inline-start"
              />
              <span className="hidden sm:inline">Thread</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onOpenEmbed}
              className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Code2
                className="size-3.5"
                strokeWidth={1.75}
                data-icon="inline-start"
              />
              <span className="hidden sm:inline">Embed</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={onExportPng}
              disabled={isExporting}
              className="h-8 gap-1.5 px-3 text-xs font-medium"
            >
              <Download
                className="size-3.5"
                strokeWidth={1.75}
                data-icon="inline-start"
              />
              <span>{isExporting ? "Exporting" : "Export PNG"}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Tabs */}
      <div className="border-t border-border bg-background px-4 py-1.5 md:hidden">
        <TabsList className="grid h-8 w-full grid-cols-4 bg-card p-0.5">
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
