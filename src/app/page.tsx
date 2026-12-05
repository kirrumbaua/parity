import { ParityLockup } from "@/components/ParityMark";
import { ParityWorkbench } from "@/components/ParityWorkbench";
import { getTreasuryOverview } from "@/lib/treasuryService";
import type { TreasuryOverviewPayload } from "@/lib/analytics/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let overview: TreasuryOverviewPayload | null = null;
  let errorMessage: string | null = null;

  try {
    overview = await getTreasuryOverview();
  } catch (err) {
    errorMessage =
      err instanceof Error
        ? err.message
        : "Unable to load live CoinGecko treasury data";
  }

  if (!overview) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <ParityLockup markSize={28} wordmarkClassName="text-2xl" />
        <p className="max-w-md text-sm text-muted-foreground">
          Live corporate treasury telemetry could not be fetched from upstream
          APIs right now ({errorMessage}). Please refresh in a few seconds.
        </p>
      </main>
    );
  }

  return <ParityWorkbench initialData={overview} />;
}
