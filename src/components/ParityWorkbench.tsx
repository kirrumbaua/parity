"use client";

import { useMemo, useState } from "react";
import { CommandBar, type WorkbenchTab } from "@/components/CommandBar";
import { CrossChainView } from "@/components/CrossChainView";
import { EntityRail, getCompanyKey } from "@/components/EntityRail";
import { FilingInspector } from "@/components/FilingInspector";
import { FilingsView } from "@/components/FilingsView";
import { LiquidityView } from "@/components/LiquidityView";
import { ParityDepthChart } from "@/components/ParityDepthChart";
import { ShareModals } from "@/components/ShareModals";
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

interface ParityWorkbenchProps {
  initialData: TreasuryOverviewPayload;
}

export function ParityWorkbench({ initialData }: ParityWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("workbench");
  const [simulatedPrice, setSimulatedPrice] = useState<number>(() =>
    Number(initialData.solPriceUsd.toFixed(2))
  );
  const [columnMode, setColumnMode] = useState<"weighted" | "equal">(
    "weighted"
  );
  const [embedOpen, setEmbedOpen] = useState(false);
  const [threadOpen, setThreadOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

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
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      setMobileInspectorOpen(true);
    }
  }

  function handleSelectEntityId(entityId: string) {
    const match = snapshot.companies.find((c) => c.entityId === entityId);
    if (match) {
      handleSelectCompany(match);
    }
  }

  async function handleExportPng() {
    setIsExporting(true);
    try {
      await exportParityCardPng(snapshot, initialData.solPriceUsd, columnMode);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground xl:h-screen xl:overflow-hidden">
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as WorkbenchTab)}
        className="flex min-h-screen flex-1 flex-col gap-0 xl:h-full xl:overflow-hidden"
      >
        <CommandBar
          solPriceUsd={initialData.solPriceUsd}
          solChange24hPct={initialData.solChange24hPct}
          supply={initialData.supply}
          tier={initialData.tier}
          isExporting={isExporting}
          onExportPng={handleExportPng}
          onOpenEmbed={() => setEmbedOpen(true)}
          onOpenThread={() => setThreadOpen(true)}
          onOpenMobileInspector={() => setMobileInspectorOpen(true)}
          selectedSymbol={selectedCompany?.symbol}
        />

        {/* Tab 1: Default 3-Pane Intelligence Workbench */}
        <TabsContent
          value="workbench"
          className="mt-0 flex-1 xl:h-[calc(100vh-52px)] xl:overflow-hidden"
        >
          <div className="grid grid-cols-1 xl:h-full xl:grid-cols-[296px_minmax(0,1fr)_356px]">
            <EntityRail
              companies={snapshot.companies}
              selectedKey={selectedKey}
              entityIdsWithFilings={entityIdsWithPreload}
              activeCount={snapshot.activeCompaniesCount}
              exitedCount={snapshot.exitedCount}
              onSelectCompany={handleSelectCompany}
              className="order-2 xl:order-1"
            />

            <div className="order-1 min-w-0 xl:order-2 xl:h-full xl:overflow-hidden">
              <ParityDepthChart
                snapshot={snapshot}
                spotPriceUsd={initialData.solPriceUsd}
                simulatedPrice={simulatedPrice}
                columnMode={columnMode}
                selectedKey={selectedKey}
                onChangeSimulatedPrice={setSimulatedPrice}
                onChangeColumnMode={setColumnMode}
                onSelectCompany={handleSelectCompany}
              />
            </div>

            <div className="order-3 hidden xl:block xl:h-full xl:overflow-hidden">
              <FilingInspector
                company={selectedCompany}
                preloadedFilings={initialData.timelineFilings}
                entityIdsWithPreload={entityIdsWithPreload}
                simulatedPriceUsd={simulatedPrice}
              />
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: 365-Day Corporate Filings & Capitulation Timeline */}
        <TabsContent
          value="filings"
          className="mt-0 flex-1 xl:h-[calc(100vh-52px)] xl:overflow-hidden"
        >
          <div className="grid grid-cols-1 xl:h-full xl:grid-cols-[minmax(0,1fr)_356px]">
            <FilingsView
              priceHistory365d={initialData.priceHistory365d}
              filings={initialData.timelineFilings}
              companies={snapshot.companies}
              weightedBreakEvenUsd={snapshot.weightedBreakEvenUsd}
              onSelectEntityId={handleSelectEntityId}
            />
            <div className="hidden xl:block xl:h-full xl:overflow-hidden">
              <FilingInspector
                company={selectedCompany}
                preloadedFilings={initialData.timelineFilings}
                entityIdsWithPreload={entityIdsWithPreload}
                simulatedPriceUsd={simulatedPrice}
              />
            </div>
          </div>
        </TabsContent>

        {/* Tab 3: On-Chain DEX Depth & Complete 24-Entity Ledger */}
        <TabsContent
          value="liquidity"
          className="mt-0 flex-1 xl:h-[calc(100vh-52px)] xl:overflow-hidden"
        >
          <div className="grid grid-cols-1 xl:h-full xl:grid-cols-[minmax(0,1fr)_356px]">
            <LiquidityView
              snapshot={snapshot}
              topSolDexPools={initialData.topSolDexPools}
              selectedKey={selectedKey}
              onSelectCompany={handleSelectCompany}
            />
            <div className="hidden xl:block xl:h-full xl:overflow-hidden">
              <FilingInspector
                company={selectedCompany}
                preloadedFilings={initialData.timelineFilings}
                entityIdsWithPreload={entityIdsWithPreload}
                simulatedPriceUsd={simulatedPrice}
              />
            </div>
          </div>
        </TabsContent>

        {/* Tab 4: Cross-Chain SOL vs ETH vs BTC Benchmarks */}
        <TabsContent
          value="crosschain"
          className="mt-0 flex-1 xl:h-[calc(100vh-52px)] xl:overflow-hidden"
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col xl:h-full">
            <CrossChainView benchmarks={initialData.benchmarks} />
          </div>
        </TabsContent>
      </Tabs>

      {/* Mobile & Tablet Dossier Drawer */}
      <Sheet open={mobileInspectorOpen} onOpenChange={setMobileInspectorOpen}>
        <SheetContent
          side="right"
          className="w-full max-w-[380px] border-l border-border bg-[#0b1013] p-0 sm:max-w-[400px]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>
              {selectedCompany?.name ?? "Corporate Dossier"}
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
            className="h-full"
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
      />
    </div>
  );
}
