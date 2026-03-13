/**
 * Fetches live BNB/USD price from Binance public API.
 * No API key required. Falls back to .env value if fetch fails.
 * Refreshes every 5 minutes during the main loop.
 */
import { BNB_PRICE_USD } from "../config/index.js";
import { logger } from "../utils/logger.js";

let _price: number = BNB_PRICE_USD;
let _lastFetch = 0;
const REFRESH_MS = 5 * 60 * 1000; // 5 minutes

export async function getLiveBnbPrice(force = false): Promise<number> {
  const now = Date.now();
  if (!force && now - _lastFetch < REFRESH_MS) return _price;

  try {
    const res  = await fetch("https://api.binance.com/api/v3/ticker/price?symbol=BNBUSDT");
    const json = await res.json() as { price?: string };
    const price = parseFloat(json.price ?? "0");
    if (price > 50 && price < 100000) {
      _price     = price;
      _lastFetch = now;
      logger.info("BNBPrice", `Live BNB price: $${price.toFixed(2)}`);
    }
  } catch {
    logger.warn("BNBPrice", `Price fetch failed — using fallback $${_price.toFixed(2)}`);
  }

  return _price;
}

export function getCachedBnbPrice(): number {
  return _price;
}
