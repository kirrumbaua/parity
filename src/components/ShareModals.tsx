"use client";

import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buildXThreadCopy } from "@/lib/analytics/parity";
import type { ChainBenchmark, ParitySnapshot } from "@/lib/analytics/types";

interface ShareModalsProps {
  embedOpen: boolean;
  onEmbedOpenChange: (open: boolean) => void;
  threadOpen: boolean;
  onThreadOpenChange: (open: boolean) => void;
  snapshot: ParitySnapshot;
  benchmarks: ChainBenchmark[];
}

export function ShareModals({
  embedOpen,
  onEmbedOpenChange,
  threadOpen,
  onThreadOpenChange,
  snapshot,
  benchmarks,
}: ShareModalsProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://parity-sol.vercel.app";

  const embedUrl = `${origin}/embed/parity`;
  const iframeSnippet = `<iframe src="${embedUrl}" title="Parity - Solana Corporate Treasury Break-Even Chart" width="100%" height="560" style="border:1px solid #262c30;border-radius:10px;background:#070b0e;" loading="lazy"></iframe>`;

  const tweets = useMemo(
    () => buildXThreadCopy(snapshot, benchmarks, origin),
    [snapshot, benchmarks, origin]
  );

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  }

  return (
    <>
      {/* Live Embed Modal */}
      <Dialog open={embedOpen} onOpenChange={onEmbedOpenChange}>
        <DialogContent className="border-border bg-[#0e1419] text-foreground sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-base font-semibold">
              Embed Live Parity Chart
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Drop this frameless interactive iframe into Substack, Notion,
              Ghost, or research blogs. Powered live by CoinGecko API.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <pre className="overflow-x-auto rounded-md border border-border bg-[#070b0e] p-3 font-mono text-[11px] leading-relaxed text-parity-cyan-bright whitespace-pre-wrap break-all">
              {iframeSnippet}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href="/embed/parity"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-parity-cyan hover:underline"
              >
                <ExternalLink className="size-3.5" />
                Preview /embed/parity
              </a>

              <Button
                type="button"
                size="sm"
                onClick={() => copyText("iframe", iframeSnippet)}
                className="bg-foreground text-background hover:bg-foreground/90"
              >
                {copiedId === "iframe" ? (
                  <>
                    <Check className="size-3.5" data-icon="inline-start" />
                    Copied snippet
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" data-icon="inline-start" />
                    Copy iframe code
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Live X Thread Modal */}
      <Dialog open={threadOpen} onOpenChange={onThreadOpenChange}>
        <DialogContent className="border-border bg-[#0e1419] text-foreground sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-base font-semibold">
              Shareable X Thread (Live Numbers)
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Generated directly from the current SOL scenario and live
              CoinGecko API + Solana RPC snapshot.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2.5">
            {tweets.map((post, idx) => {
              const id = `tweet-${idx}`;
              return (
                <div
                  key={id}
                  className="flex flex-col gap-2 rounded-md border border-border bg-[#070b0e] p-3"
                >
                  <p className="text-xs leading-relaxed text-foreground/95">
                    {post}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                      {post.length}/280 chars
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => copyText(id, post)}
                      className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      {copiedId === id ? (
                        <>
                          <Check className="size-3" data-icon="inline-start" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" data-icon="inline-start" />
                          Copy post {idx + 1}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                size="sm"
                onClick={() => copyText("all-tweets", tweets.join("\n\n"))}
                className="bg-foreground text-background hover:bg-foreground/90"
              >
                {copiedId === "all-tweets" ? (
                  <>
                    <Check className="size-3.5" data-icon="inline-start" />
                    Copied full thread
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" data-icon="inline-start" />
                    Copy full 3-post thread
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
