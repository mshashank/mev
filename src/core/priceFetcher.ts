import { ethers } from "ethers";
import {
  DEXES, V3_QUOTER, V3_FACTORY, V3_ROUTER,
  MIN_POOL_LIQUIDITY_USD, BNB_PRICE_USD,
} from "../config/index.js";
import { ROUTER_ABI, FACTORY_ABI, PAIR_ABI, V3_QUOTER_ABI, V3_FACTORY_ABI } from "../utils/abis.js";
import { logger } from "../utils/logger.js";

export interface Quote {
  dexName:      string;
  router:       string;
  amountIn:     bigint;
  amountOut:    bigint;
  priceRatio:   number;
  feeBps:       number;
  liquidityUSD: number;
}

export interface PriceFeed {
  tokenA:    string;
  tokenB:    string;
  quotes:    Quote[];
  bestBuy:   Quote | null;   // highest amountOut — buy here
  bestSell:  Quote | null;   // lowest  amountOut — sell here (reverse leg)
  timestamp: number;
}

// ── Pair address cache ────────────────────────────────────────────────────────
interface CachedPair {
  addr:       string | null;
  token0:     string;
  liquidOk:   boolean;
}
const pairCache = new Map<string, CachedPair>();

// ── V2 quote ─────────────────────────────────────────────────────────────────
async function quoteV2(
  provider:  ethers.JsonRpcProvider,
  dex:       typeof DEXES[keyof typeof DEXES],
  tokenA:    string,
  tokenB:    string,
  amountIn:  bigint,
  checkLiq:  boolean,
): Promise<Quote | null> {
  const ck = `${dex.factory}:${tokenA}:${tokenB}`;

  let cached = pairCache.get(ck);
  if (!cached) {
    const factory = new ethers.Contract(dex.factory, FACTORY_ABI, provider);
    const addr: string = await factory.getPair(tokenA, tokenB);
    if (!addr || addr === ethers.ZeroAddress) {
      pairCache.set(ck, { addr: null, token0: "", liquidOk: false });
      return null;
    }
    const pair   = new ethers.Contract(addr, PAIR_ABI, provider);
    const token0: string = await pair.token0();
    cached = { addr, token0, liquidOk: false };
    pairCache.set(ck, cached);
  }
  if (!cached.addr) return null;

  // Liquidity check (once per pair, or always when diagnostic)
  if (checkLiq || !cached.liquidOk) {
    const pair      = new ethers.Contract(cached.addr, PAIR_ABI, provider);
    const [r0, r1]: bigint[] = await pair.getReserves();
    const isA       = cached.token0.toLowerCase() === tokenA.toLowerCase();
    const bnbRes    = isA ? r0 : r1;
    const liqUSD    = parseFloat(ethers.formatEther(bnbRes)) * 2 * BNB_PRICE_USD;
    if (liqUSD < MIN_POOL_LIQUIDITY_USD) return null;
    cached.liquidOk = true;
    pairCache.set(ck, cached);
  }

  const router  = new ethers.Contract(dex.router, ROUTER_ABI, provider);
  const amounts: bigint[] = await router.getAmountsOut(amountIn, [tokenA, tokenB]);
  const amountOut = amounts[1];
  if (!amountOut || amountOut === 0n) return null;

  return {
    dexName:    dex.name,
    router:     dex.router,
    amountIn,
    amountOut,
    priceRatio: Number(ethers.formatEther(amountOut)) / Number(ethers.formatEther(amountIn)),
    feeBps:     dex.fee,
    liquidityUSD: 0,
  };
}

// ── V3 quote ─────────────────────────────────────────────────────────────────
const V3_FEES = [500, 100, 2500, 10000];

// Sanity guard: reject quotes where output/input ratio is implausible.
// For WBNB->stable: expect ~500-700 range. For WBNB->ETH: expect ~0.1-0.5.
// We just reject anything > 10000x or < 0.00001x as clearly broken.
function isSaneRatio(amountIn: bigint, amountOut: bigint, decimalsOut = 18): boolean {
  const inF  = Number(ethers.formatEther(amountIn));
  const outF = Number(ethers.formatUnits(amountOut, decimalsOut));
  const ratio = outF / inF;
  return ratio > 0.00001 && ratio < 10000;
}

async function quoteV3(
  provider: ethers.JsonRpcProvider,
  tokenIn:  string,
  tokenOut: string,
  amountIn: bigint,
): Promise<Quote | null> {
  const factory = new ethers.Contract(V3_FACTORY, V3_FACTORY_ABI, provider);
  // Use a runner that supports staticCall (ethers v6: pass provider as runner)
  const quoter  = new ethers.Contract(V3_QUOTER, V3_QUOTER_ABI, provider);

  let best: { amountOut: bigint; fee: number } | null = null;

  await Promise.all(V3_FEES.map(async (fee) => {
    try {
      const pool: string = await factory.getPool(tokenIn, tokenOut, fee);
      if (!pool || pool === ethers.ZeroAddress) return;

      // quoteExactInputSingle is non-view — must use eth_call override trick
      const iface    = quoter.interface;
      const calldata = iface.encodeFunctionData("quoteExactInputSingle", [
        { tokenIn, tokenOut, amountIn, fee, sqrtPriceLimitX96: 0n },
      ]);

      const raw = await provider.call({ to: V3_QUOTER, data: calldata });
      if (!raw || raw === "0x" || raw.length < 66) return;

      // Decode only the first return value (amountOut) to avoid struct misalign issues
      const amountOut = BigInt(ethers.dataSlice(raw, 0, 32));
      if (amountOut === 0n) return;

      // Sanity check: reject obviously wrong values
      if (!isSaneRatio(amountIn, amountOut)) {
        logger.debug("V3Quoter", `Insane ratio rejected fee=${fee} amountOut=${amountOut.toString()}`);
        return;
      }

      if (!best || amountOut > best.amountOut) {
        best = { amountOut, fee };
      }
    } catch { /* pool may not exist or revert — silent */ }
  }));

  if (!best) return null;
  const b = best as { amountOut: bigint; fee: number };

  const priceRatio = Number(ethers.formatEther(b.amountOut)) / Number(ethers.formatEther(amountIn));

  return {
    dexName:      `PancakeSwap V3 (${(b.fee / 10000).toFixed(2)}%)`,
    router:       V3_ROUTER,
    amountIn,
    amountOut:    b.amountOut,
    priceRatio,
    feeBps:       b.fee / 100,
    liquidityUSD: 999999,
  };
}

// ── Main fetch ────────────────────────────────────────────────────────────────
export async function fetchPrices(
  provider:  ethers.JsonRpcProvider,
  tokenA:    string,
  tokenB:    string,
  amountIn:  bigint,
  checkLiq = false,
): Promise<PriceFeed> {
  const [v2s, v3] = await Promise.all([
    Promise.all(
      Object.values(DEXES).map(dex =>
        quoteV2(provider, dex, tokenA, tokenB, amountIn, checkLiq).catch(() => null)
      )
    ),
    quoteV3(provider, tokenA, tokenB, amountIn).catch(() => null),
  ]);

  const quotes = [...v2s, v3].filter((q): q is Quote => q !== null);
  const bestBuy  = quotes.reduce<Quote | null>((b, q) => (!b || q.amountOut > b.amountOut ? q : b), null);
  const bestSell = quotes.reduce<Quote | null>((b, q) => (!b || q.amountOut < b.amountOut ? q : b), null);

  return { tokenA, tokenB, quotes, bestBuy, bestSell, timestamp: Date.now() };
}

// ── Startup diagnostic ────────────────────────────────────────────────────────
export async function runDiagnostic(
  provider:  ethers.JsonRpcProvider,
  pairs:     Array<{ label: string; tokenA: string; tokenB: string }>,
  amountIn:  bigint,
): Promise<void> {
  logger.banner(["BSC CROSS-DEX ARB BOT", "Startup Diagnostic"]);

  let ok = 0, skipped = 0;

  for (const { label, tokenA, tokenB } of pairs) {
    const feed = await fetchPrices(provider, tokenA, tokenB, amountIn, true);
    for (const dex of Object.values(DEXES)) {
      const q = feed.quotes.find(x => x.router === dex.router);
      if (q) {
        console.log(`  \x1b[32m[OK]\x1b[0m  ${label.padEnd(12)} ${dex.name.padEnd(22)} out=${ethers.formatEther(q.amountOut).slice(0, 10)}`);
        ok++;
      } else {
        console.log(`  \x1b[33m[--]\x1b[0m  ${label.padEnd(12)} ${dex.name.padEnd(22)} \x1b[2mno quote / low liq\x1b[0m`);
        skipped++;
      }
    }
    const v3q = feed.quotes.find(x => x.router === V3_ROUTER);
    if (v3q) {
      console.log(`  \x1b[32m[OK]\x1b[0m  ${label.padEnd(12)} ${v3q.dexName.padEnd(22)} out=${ethers.formatEther(v3q.amountOut).slice(0, 10)}`);
      ok++;
    }
  }

  console.log(`\n  \x1b[32m${ok} routes OK\x1b[0m  \x1b[2m${skipped} skipped\x1b[0m\n`);
}
