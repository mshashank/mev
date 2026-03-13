import { ethers } from "ethers";
import { PriceFeed, Quote } from "../core/priceFetcher.js";
import { MIN_PROFIT_USD, MAX_GAS_GWEI, GAS_BOOST_GWEI, TRADING_MODE } from "../config/index.js";
import { getCachedBnbPrice } from "../core/bnbPrice.js";
import { logger } from "../utils/logger.js";

export interface ArbOpportunity {
  label:       string;
  tokenA:      string;
  tokenB:      string;
  buyQuote:    Quote;
  sellQuote:   Quote;
  grossOutBNB: number;
  feeCostBNB:  number;
  gasCostBNB:  number;
  netProfitBNB:number;
  netProfitUSD:number;
  spreadPct:   number;
}

// Estimated gas for a flash loan arb tx
const GAS_UNITS = 300_000n;

export function detectArb(
  feed:     PriceFeed,
  amountIn: bigint,
  gasPriceGwei: number,
): ArbOpportunity | null {
  const { quotes, tokenA, tokenB } = feed;
  if (quotes.length < 2) return null;

  // Find pair with maximum spread
  let best: ArbOpportunity | null = null;

  for (const buyQ of quotes) {
    for (const sellQ of quotes) {
      if (buyQ.router === sellQ.router) continue;
      if (buyQ.amountOut <= sellQ.amountOut) continue;

      const grossOut   = Number(ethers.formatEther(buyQ.amountOut));
      const amountInN  = Number(ethers.formatEther(amountIn));
      const spreadPct  = ((grossOut - amountInN) / amountInN) * 100;

      // Sanity: real cross-DEX arbs are 0.05%–2%. Anything higher is a bad quote.
      if (spreadPct > 5.0) {
        logger.debug("ArbDetector", `Rejected implausible spread ${spreadPct.toFixed(2)}% (${buyQ.dexName} vs ${sellQ.dexName})`);
        continue;
      }

      // Combined DEX fees (buy + sell legs)
      const buyFee     = (buyQ.feeBps  / 10000) * amountInN;
      const sellFee    = (sellQ.feeBps / 10000) * grossOut;
      const feeCost    = buyFee + sellFee;

      // Gas cost
      const effGas     = (gasPriceGwei + GAS_BOOST_GWEI) * 1e9;
      const gasCostBNB = Number(ethers.formatEther(GAS_UNITS * BigInt(Math.round(effGas))));

      const netProfitBNB = grossOut - amountInN - feeCost - gasCostBNB;
      const netProfitUSD = netProfitBNB * getCachedBnbPrice();

      if (netProfitUSD < MIN_PROFIT_USD) continue;
      if (!best || netProfitUSD > best.netProfitUSD) {
        best = {
          label:        `${buyQ.dexName} -> ${sellQ.dexName}`,
          tokenA,
          tokenB,
          buyQuote:     buyQ,
          sellQuote:    sellQ,
          grossOutBNB:  grossOut,
          feeCostBNB:   feeCost,
          gasCostBNB,
          netProfitBNB,
          netProfitUSD,
          spreadPct,
        };
      }
    }
  }

  if (best) {
    const tag = TRADING_MODE === "paper" ? "[PAPER]" : "[LIVE]";
    logger.profit(
      `${tag} ${best.label} | spread=${best.spreadPct.toFixed(3)}% | net=$${best.netProfitUSD.toFixed(4)}`
    );
  }

  return best;
}
