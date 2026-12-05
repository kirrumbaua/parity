import { EmbedParityView } from "@/components/EmbedParityView";
import { ParityLockup } from "@/components/ParityMark";
import { getTreasuryOverview } from "@/lib/treasuryService";
import type { TreasuryOverviewPayload } from "@/lib/analytics/types";

export const dynamic = "force-dynamic";

export default async function EmbedParityPage() {
  let overview: TreasuryOverviewPayload | null = null;
  try {
    overview = await getTreasuryOverview();
  } catch {
    overview = null;
  }

  if (!overview) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground">
        <ParityLockup markSize={20} />
        <p className="text-xs text-muted-foreground">
          Live Parity chart data is temporarily unavailable.
        </p>
      </main>
    );
  }

  return <EmbedParityView initialData={overview} />;
}
