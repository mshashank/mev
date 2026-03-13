import { ethers } from "ethers";
import { getProvider, getGasPrice } from "./core/provider.js";
import { fetchPrices, runDiagnostic } from "./core/priceFetcher.js";
import { detectArb } from "./strategies/arbDetector.js";
import { recordPaperTrade, printPaperSummary } from "./core/paperTrading.js";
import { executeLiveArb } from "./core/executor.js";
import { getLiveBnbPrice } from "./core/bnbPrice.js";
import {
  TRADING_MODE, ARB_PAIRS, TRADE_AMOUNT_WBNB,
  POLL_INTERVAL_MS, MAX_GAS_GWEI,
} from "./config/index.js";
import { logger } from "./utils/logger.js";

const AMOUNT_IN = ethers.parseEther(String(TRADE_AMOUNT_WBNB));

async function main(): Promise<void> {
  const bnbPrice = await getLiveBnbPrice(true);

  logger.banner([
    "BSC CROSS-DEX FLASH LOAN ARB BOT",
    `Mode: ${TRADING_MODE.toUpperCase()}`,
    `Trade size: ${TRADE_AMOUNT_WBNB} WBNB  (~$${(TRADE_AMOUNT_WBNB * bnbPrice).toFixed(0)})`,
    `BNB price: $${bnbPrice.toFixed(2)} (live)`,
    `Pairs: ${ARB_PAIRS.length}  |  Poll: ${POLL_INTERVAL_MS}ms`,
  ]);

  const provider = await getProvider();
  await runDiagnostic(provider, ARB_PAIRS, AMOUNT_IN);

  let scanCount  = 0;
  let summaryAt  = Date.now() + 30_000;

  logger.info("Main", "Scanning for arb opportunities...\n");

  while (true) {
    try {
      // Refresh BNB price every 5 min (cached between calls)
      await getLiveBnbPrice();

      const gasPrice    = await getGasPrice(provider);
      const gasPriceGwei = parseFloat(ethers.formatUnits(gasPrice, "gwei"));

      if (gasPriceGwei > MAX_GAS_GWEI) {
        logger.warn("Main", `Gas too high: ${gasPriceGwei.toFixed(2)} gwei (max ${MAX_GAS_GWEI}). Waiting...`);
        await sleep(POLL_INTERVAL_MS);
        continue;
      }

      for (const { label, tokenA, tokenB } of ARB_PAIRS) {
        const feed = await fetchPrices(provider, tokenA, tokenB, AMOUNT_IN);
        const opp  = detectArb(feed, AMOUNT_IN, gasPriceGwei);

        if (opp) {
          if (TRADING_MODE === "paper") {
            recordPaperTrade(opp);
          } else {
            await executeLiveArb(provider, opp);
          }
        }
      }

      scanCount++;

      if (Date.now() > summaryAt) {
        if (TRADING_MODE === "paper") printPaperSummary();
        else logger.info("Main", `Scans completed: ${scanCount}`);
        summaryAt = Date.now() + 30_000;
      }
    } catch (err: any) {
      logger.error("Main", `Loop error: ${err.message?.slice(0, 100) ?? err}`);
    }

    await sleep(POLL_INTERVAL_MS);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

main().catch(err => {
  console.error("Fatal:", err);
  process.exit(1);
});
