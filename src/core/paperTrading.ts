import { ArbOpportunity } from "../strategies/arbDetector.js";
import { getCachedBnbPrice } from "./bnbPrice.js";
import { logger } from "../utils/logger.js";

interface Trade {
  ts:           number;
  label:        string;
  spreadPct:    number;
  netProfitUSD: number;
  netProfitBNB: number;
}

interface Stats {
  trades:       number;
  wins:         number;
  totalPnlUSD:  number;
  totalPnlBNB:  number;
  startTime:    number;
}

const stats: Stats = {
  trades: 0, wins: 0, totalPnlUSD: 0, totalPnlBNB: 0,
  startTime: Date.now(),
};

export function recordPaperTrade(opp: ArbOpportunity): void {
  stats.trades++;
  if (opp.netProfitUSD > 0) {
    stats.wins++;
    stats.totalPnlUSD += opp.netProfitUSD;
    stats.totalPnlBNB += opp.netProfitBNB;
    console.log(`  \x1b[35m[PAPER WIN]  net=+$${opp.netProfitUSD.toFixed(4)}  (${opp.netProfitBNB.toFixed(6)} BNB)  spread=${opp.spreadPct.toFixed(3)}%\x1b[0m`);
  } else {
    console.log(`  \x1b[31m[PAPER LOSS] net=-$${Math.abs(opp.netProfitUSD).toFixed(4)}  spread=${opp.spreadPct.toFixed(3)}%\x1b[0m`);
  }
}

export function printPaperSummary(): void {
  const elapsed    = (Date.now() - stats.startTime) / 1000 / 3600; // hours
  const winRate    = stats.trades > 0 ? (stats.wins / stats.trades * 100).toFixed(1) : "0.0";
  const hourlyUSD  = elapsed > 0 ? (stats.totalPnlUSD / elapsed).toFixed(2) : "0.00";
  const dailyUSD   = elapsed > 0 ? (stats.totalPnlUSD / elapsed * 24).toFixed(2) : "0.00";

  console.log(
    `\n\x1b[36m[PAPER SUMMARY]\x1b[0m  trades=${stats.trades}  wins=${stats.wins} (${winRate}%)` +
    `  PnL=$${stats.totalPnlUSD.toFixed(4)}  ~$${hourlyUSD}/hr  ~$${dailyUSD}/day\n`
  );
}
