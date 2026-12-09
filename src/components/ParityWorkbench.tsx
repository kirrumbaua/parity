"use client";

import { useEffect, useMemo, useState } from "react";
import { CommandBar, type WorkbenchTab } from "@/components/CommandBar";
import { CrossChainView } from "@/components/CrossChainView";
import { FilingInspector } from "@/components/FilingInspector";
import { FilingsView } from "@/components/FilingsView";
import { LiquidityView } from "@/components/LiquidityView";
import { OverviewStage, getCompanyKey } from "@/components/OverviewStage";
import { ShareModals } from "@/components/ShareModals";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { simulateParity } from "@/lib/analytics/parity";
import type {
  AnalyzedCompany,
  TreasuryOverviewPayload,
} from "@/lib/analytics/types";
import { exportParityCardPng } from "@/lib/exportCard";
import {
  buildShareScenarioUrl,
  formatSolParamValue,
} from "@/lib/exportData";

interface ParityWorkbenchProps {
  initialData: TreasuryOverviewPayload;
  initialSimulatedPrice?: number | null;
}

export function ParityWorkbench({
  initialData,
  initialSimulatedPrice = null,
}: ParityWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("workbench");
  const [simulatedPrice, setSimulatedPrice] = useState<number>(() =>
    initialSimulatedPrice !== null
      ? initialSimulatedPrice
      : Number(initialData.solPriceUsd.toFixed(2))
  );
  const [sortMode, setSortMode] = useState<"weighted" | "equal">("weighted");
  const [embedOpen, setEmbedOpen] = useState(false);
  const [threadOpen, setThreadOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const atSpot = Math.abs(simulatedPrice - initialData.solPriceUsd) < 0.5;
    if (atSpot) {
      url.searchParams.delete("sol");
    } else {
      url.searchParams.set("sol", formatSolParamValue(simulatedPrice));
    }
    const nextRelative = `${url.pathname}${url.search}${url.hash}`;
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(null, "", nextRelative);
    }
  }, [simulatedPrice, initialData.solPriceUsd]);

  const entityIdsWithPreload = useMemo(
    () => new Set(initialData.entityIdsWithFilings),
    [initialData.entityIdsWithFilings]
  );

  const snapshot = useMemo(
    () =>
      simulateParity(
        initialData.companies,
        simulatedPrice,
        initialData.supply.circulatingSol,
        initialData.topSolDexTvlUsd
      ),
    [
      initialData.companies,
      initialData.supply.circulatingSol,
      initialData.topSolDexTvlUsd,
      simulatedPrice,
    ]
  );

  const defaultSelectedKey = useMemo(() => {
    const solanaCo = snapshot.companies.find(
      (c) =>
        c.entityId === "solana-company" ||
        c.symbol.toUpperCase() === "HSDT.US"
    );
    if (solanaCo) return getCompanyKey(solanaCo);
    const firstDisclosedWithFilings = snapshot.disclosedCompanies.find(
      (c) => c.entityId !== null && entityIdsWithPreload.has(c.entityId)
    );
    if (firstDisclosedWithFilings) {
      return getCompanyKey(firstDisclosedWithFilings);
    }
    return snapshot.disclosedCompanies[0]
      ? getCompanyKey(snapshot.disclosedCompanies[0])
      : snapshot.companies[0]
        ? getCompanyKey(snapshot.companies[0])
        : "";
  }, [snapshot.companies, snapshot.disclosedCompanies, entityIdsWithPreload]);

  const [selectedKey, setSelectedKey] = useState<string>(defaultSelectedKey);

  const selectedCompany = useMemo(() => {
    return (
      snapshot.companies.find((c) => getCompanyKey(c) === selectedKey) ??
      snapshot.companies.find((c) => getCompanyKey(c) === defaultSelectedKey) ??
      null
    );
  }, [snapshot.companies, selectedKey, defaultSelectedKey]);

  function handleSelectCompany(company: AnalyzedCompany) {
    setSelectedKey(getCompanyKey(company));
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  }

  function handleSelectEntityId(entityId: string) {
    const match = snapshot.companies.find((c) => c.entityId === entityId);
    if (match) {
      handleSelectCompany(match);
    }
  }

  function handleJumpToSkyAi() {
    const sky = snapshot.companies.find(
      (c) =>
        c.entityId === "sharps-technology" ||
        c.symbol.toUpperCase() === "SKYA.US"
    );
    if (sky) handleSelectCompany(sky);
  }

  async function handleExportPng() {
    setIsExporting(true);
    try {
      await exportParityCardPng(snapshot, initialData.solPriceUsd, sortMode);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as WorkbenchTab)}
        className="flex min-h-screen flex-col gap-0"
      >
        <CommandBar
          solPriceUsd={initialData.solPriceUsd}
          solChange24hPct={initialData.solChange24hPct}
          supply={initialData.supply}
          isExporting={isExporting}
          onExportPng={handleExportPng}
          onOpenEmbed={() => setEmbedOpen(true)}
          onOpenThread={() => setThreadOpen(true)}
          onOpenMobileInspector={() => setMobileInspectorOpen(true)}
          selectedSymbol={selectedCompany?.symbol}
        />

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-7 pb-16 sm:px-6 lg:pt-8">
          {/* Tab 1: Overview (Asymmetric 2-Column Open Canvas + Sticky Dossier Card) */}
          <TabsContent value="workbench" className="mt-0">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_376px] lg:gap-12">
              <OverviewStage
                snapshot={snapshot}
                spotPriceUsd={initialData.solPriceUsd}
                simulatedPrice={simulatedPrice}
                sortMode={sortMode}
                selectedKey={selectedKey}
                entityIdsWithFilings={entityIdsWithPreload}
                onChangeSimulatedPrice={setSimulatedPrice}
                onChangeSortMode={setSortMode}
                onSelectCompany={handleSelectCompany}
              />

              <div className="hidden lg:sticky lg:top-20 lg:block">
                <FilingInspector
                  company={selectedCompany}
                  preloadedFilings={initialData.timelineFilings}
                  entityIdsWithPreload={entityIdsWithPreload}
                  simulatedPriceUsd={simulatedPrice}
                  onJumpToSkyAi={handleJumpToSkyAi}
                />
              </div>
            </div>
          </TabsContent>

          {/* Tab 2: 365-Day Filings & Capitulation Timeline */}
          <TabsContent value="filings" className="mt-0">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_376px] lg:gap-12">
              <FilingsView
                priceHistory365d={initialData.priceHistory365d}
                filings={initialData.timelineFilings}
                weightedBreakEvenUsd={snapshot.weightedBreakEvenUsd}
                onSelectEntityId={handleSelectEntityId}
              />
              <div className="hidden lg:sticky lg:top-20 lg:block">
                <FilingInspector
                  company={selectedCompany}
                  preloadedFilings={initialData.timelineFilings}
                  entityIdsWithPreload={entityIdsWithPreload}
                  simulatedPriceUsd={simulatedPrice}
                  onJumpToSkyAi={handleJumpToSkyAi}
                />
              </div>
            </div>
          </TabsContent>

          {/* Tab 3: On-Chain DEX Depth & Exit Overhang */}
          <TabsContent value="liquidity" className="mt-0">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_376px] lg:gap-12">
              <LiquidityView
                snapshot={snapshot}
                topSolDexPools={initialData.topSolDexPools}
                selectedKey={selectedKey}
                onSelectCompany={handleSelectCompany}
              />
              <div className="hidden lg:sticky lg:top-20 lg:block">
                <FilingInspector
                  company={selectedCompany}
                  preloadedFilings={initialData.timelineFilings}
                  entityIdsWithPreload={entityIdsWithPreload}
                  simulatedPriceUsd={simulatedPrice}
                  onJumpToSkyAi={handleJumpToSkyAi}
                />
              </div>
            </div>
          </TabsContent>

          {/* Tab 4: Cross-Chain SOL vs ETH vs BTC Benchmarks */}
          <TabsContent value="crosschain" className="mt-0">
            <CrossChainView benchmarks={initialData.benchmarks} />
          </TabsContent>

          <Separator className="mt-12 mb-6" />

          <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Data provided by{" "}
              <a
                href="https://www.coingecko.com/en/api"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-foreground"
              >
                CoinGecko
              </a>{" "}
              and Solana Mainnet RPC. Exited (0 SOL) and undisclosed firms are
              excluded from active P&amp;L.
            </span>
            <span>Built by kakarot.sh (@0xkakarotsh)</span>
          </footer>
        </main>
      </Tabs>

      {/* Mobile & Tablet Dossier Sheet */}
      <Sheet open={mobileInspectorOpen} onOpenChange={setMobileInspectorOpen}>
        <SheetContent
          side="right"
          className="w-full max-w-[390px] border-l border-border bg-card p-0"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>
              {selectedCompany?.name ?? "Company dossier"}
            </SheetTitle>
            <SheetDescription>
              Primary SEC and investor-relations SOL filings
            </SheetDescription>
          </SheetHeader>
          <FilingInspector
            company={selectedCompany}
            preloadedFilings={initialData.timelineFilings}
            entityIdsWithPreload={entityIdsWithPreload}
            simulatedPriceUsd={simulatedPrice}
            onJumpToSkyAi={handleJumpToSkyAi}
            className="h-full rounded-none border-0"
          />
        </SheetContent>
      </Sheet>

      <ShareModals
        embedOpen={embedOpen}
        onEmbedOpenChange={setEmbedOpen}
        threadOpen={threadOpen}
        onThreadOpenChange={setThreadOpen}
        snapshot={snapshot}
        benchmarks={initialData.benchmarks}
        spotPriceUsd={initialData.solPriceUsd}
        buildShareUrl={(origin) =>
          buildShareScenarioUrl(origin, simulatedPrice, initialData.solPriceUsd)
        }
      />
    </div>
  );
}
