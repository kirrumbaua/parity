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
  spotPriceUsd: number;
  buildShareUrl: (origin: string) => string;
}

export function ShareModals({
  embedOpen,
  onEmbedOpenChange,
  threadOpen,
  onThreadOpenChange,
  snapshot,
  benchmarks,
  buildShareUrl,
}: ShareModalsProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://parity-liard.vercel.app";

  const embedUrl = `${origin}/embed/parity`;
  const shareUrl = buildShareUrl(origin);
  const iframeSnippet = `<iframe src="${embedUrl}" title="Parity - Solana Corporate Treasury Break-Even Chart" width="100%" height="560" style="border:1px solid #27272a;border-radius:12px;background:#141415;" loading="lazy"></iframe>`;

  const tweets = useMemo(
    () => buildXThreadCopy(snapshot, benchmarks, shareUrl),
    [snapshot, benchmarks, shareUrl]
  );

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <>
      <Dialog open={embedOpen} onOpenChange={onEmbedOpenChange}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-medium">
              Embed live Parity chart
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Add this frameless iframe to Substack, Notion, or research posts.
              Data provided by CoinGecko.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <pre className="overflow-x-auto rounded-lg border border-border bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground/90 whitespace-pre-wrap break-all">
              {iframeSnippet}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href="/embed/parity"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                <ExternalLink className="size-3.5" strokeWidth={1.75} />
                Preview /embed/parity
              </a>

              <Button
                type="button"
                size="sm"
                onClick={() => copyText("iframe", iframeSnippet)}
              >
                {copiedId === "iframe" ? (
                  <>
                    <Check className="size-3.5" strokeWidth={1.75} data-icon="inline-start" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" strokeWidth={1.75} data-icon="inline-start" />
                    Copy iframe code
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={threadOpen} onOpenChange={onThreadOpenChange}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-medium">
              Shareable X thread
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Generated directly from the active SOL price scenario. Data
              provided by CoinGecko.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2.5">
            {tweets.map((post, idx) => {
              const id = `tweet-${idx}`;
              return (
                <div
                  key={id}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3.5"
                >
                  <p className="text-xs leading-relaxed text-foreground/95">
                    {post}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {post.length}/280 chars
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => copyText(id, post)}
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {copiedId === id ? (
                        <>
                          <Check className="size-3.5" strokeWidth={1.75} data-icon="inline-start" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" strokeWidth={1.75} data-icon="inline-start" />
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
              >
                {copiedId === "all-tweets" ? (
                  <>
                    <Check className="size-3.5" strokeWidth={1.75} data-icon="inline-start" />
                    Copied full thread
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" strokeWidth={1.75} data-icon="inline-start" />
                    Copy full thread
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
