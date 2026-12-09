# Parity

**Live Solana Corporate Treasury Cost-Basis, Break-Even Dislocation, and SEC Filing Workbench**

- **Live App:** [https://parity-liard.vercel.app](https://parity-liard.vercel.app)
- **Live Demo Video (X):** [https://x.com/0xkakarotsh/status/2130573423059566908](https://x.com/0xkakarotsh/status/2130573423059566908)
- **Live $180 SOL Scenario + Dynamic OG Card:** [https://parity-liard.vercel.app/?sol=180](https://parity-liard.vercel.app/?sol=180)
- **Live Frameless Embed:** [https://parity-liard.vercel.app/embed/parity](https://parity-liard.vercel.app/embed/parity)
- **Live Solana Actions Blink:** [https://parity-liard.vercel.app/api/actions/parity](https://parity-liard.vercel.app/api/actions/parity)
- **Source Repository:** [https://github.com/kirrumbaua/parity](https://github.com/kirrumbaua/parity)

Parity turns CoinGecko's public-treasury, entity-filing, and Solana DEX endpoints plus live Solana Mainnet RPC supply telemetry into an open-canvas financial intelligence workbench. Track every public company's SOL break-even parity, stress-test P&L across `$20` to `$280` SOL price scenarios, compare corporate SOL overhangs against live DEX pool TVL, and inspect dated primary SEC/IR disclosures directly in the browser.

Built from 1 Dec 2026 by `kakarot.sh` (`@0xkakarotsh`) for the **Superteam x CoinGecko Long Tail Hackathon** (Analytics, Data & Media track). [Data provided by CoinGecko](https://www.coingecko.com/en/api) and Solana Mainnet RPC.

---

## Screenshots

![Parity 3-Pane Workbench](docs/screenshots/01_parity_workbench.png)
![Parity $150 Break-Even Split and SEC Filing Inspector](docs/screenshots/02_parity_split_150_and_filings.png)
![365-Day Corporate Entry Timeline and Cross-Chain Comparison](docs/screenshots/03_parity_timeline_and_crosschain.png)
![Dynamic 1200x630 Open Graph Scenario Card at $180 SOL](docs/screenshots/05_parity_og_180.png)

---

## Key Capabilities

1. **Interactive Break-Even Parity Horizon:** Submerged proportional column chart comparing every active disclosing public SOL treasury against a live `1.00x` break-even datum. Switch between SOL-weighted column widths and equal columns, and scrub SOL price from `$20` to `$280` to watch companies flip from below parity into profit in real time.
2. **Strict Data Integrity (Zero Fabricated Cost Basis):**
   - Companies reporting `total_entry_value_usd === 0` are explicitly tagged **Undisclosed** and excluded from active P&L and weighted break-even denominators.
   - Exited treasuries holding `0 SOL` (such as SkyAI Inc. / formerly Sharps Technology after its verified `-2.08M SOL` liquidation and Remixpoint) are isolated as **Exited (0 SOL)**, keeping their historical entry values and SEC filings auditable without inflating active unrealized losses.
3. **Persistent Live SEC & IR Filing Inspector:** Every company maps to its CoinGecko entity ID to surface chronological `BUY`, `SELL`, and `FULL EXIT` filings with direct clickable `https://` primary source links (`sec.gov`, investor relations portals, newswires), plus exact distance to break-even (`+X% to parity` or `-Y% buffer`).
4. **Solana DEX Exit Overhang & 365-Day Timeline:** Measures corporate SOL market value against live top SOL/USDC and SOL/USDT on-chain pool TVL, and plots dated corporate accumulation and capitulation events over a 365-day SOL spot price curve with net flow totals.
5. **Cross-Chain Cohort Benchmark:** Compares active disclosing drawdown across Solana, Ethereum, and Bitcoin corporate treasuries side by side using unified live SOL spot pricing.
6. **Built-In Media & Distribution Primitives:**
   - Shareable `?sol=<price>` scenario URLs with live dynamic `1200x630` Open Graph preview cards (`/api/og?sol=180`) for X, Discord, and Telegram unfurls.
   - 1-click **CSV** and **JSON** dataset downloads of the full corporate treasury table and active simulated P&L.
   - 1-click `1200x675` PNG chart card exporter with live numbers and linked CoinGecko attribution.
   - Frameless `/embed/parity` iframe route for Substack, Notion, and research blogs.
   - Live 3-post X thread generator linking directly to the active scenario URL.
   - Solana Actions (Blink) endpoint at `/api/actions/parity` + `/actions.json`.

---

## How Coingecko API is used

All CoinGecko calls execute server-side inside `src/lib/coingecko.ts` and `src/lib/treasuryService.ts` with TTL caching, concurrent request deduplication, and stale-if-error fallback (`src/lib/cache.ts`):

- `GET /companies/public_treasury/solana` (live holdings, reported cost basis, and current USD values across all tracked public SOL treasuries)
- `GET /companies/public_treasury/ethereum` and `GET /companies/public_treasury/bitcoin` (cross-chain corporate stress comparison)
- `GET /entities/list?entity_type=company&per_page=250` (1-to-1 symbol and name mapping from treasury rows to CoinGecko entity IDs)
- `GET /public_treasury/{entity_id}/transaction_history?per_page=100` (dated buy/sell/full-exit corporate events and primary `sec.gov` / IR source URLs)
- `GET /coins/solana/market_chart?vs_currency=usd&days=365&interval=daily` (365-day daily SOL spot price curve)
- `GET /simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true` (live SOL spot price and 24h delta)
- `GET /onchain/networks/solana/tokens/So11111111111111111111111111111111111111112/pools?page=1` (live top active SOL/USDC and SOL/USDT Solana DEX pool TVL and 24h volume)

---

## How Solana is used

- **Live Solana Mainnet RPC (`src/lib/solanaRpc.ts`):** Queries `@solana/web3.js` `Connection.getSupply()` and `Connection.getEpochInfo()` to calculate each company's exact percentage of live circulating SOL supply rather than relying on stale static denominators.
- **Solana On-Chain DEX Depth:** Aggregates live active SOL/USDC and SOL/USDT pool reserves to quantify corporate exit liquidity overhang (`Nx` top DEX TVL) consistently across the workbench, embeds, PNG exports, and `/api/og`.
- **Solana Actions / Blink (`src/app/actions.json/route.ts`, `src/app/api/actions/parity/route.ts`):** Exposes a spec-compliant Solana Actions v2.2.1 Blink card summarizing live corporate SOL parity telemetry with full CORS headers.

---

## Local Development

```bash
cp .env.example .env.local
# Add your CoinGecko Pro or Demo API key in .env.local:
# COINGECKO_API_KEY=your_key_here

npm install
npm test
npm run dev
```

Run `npm run build` and `npm run lint` to verify production compilation and code quality. [Data provided by CoinGecko](https://www.coingecko.com/en/api).
