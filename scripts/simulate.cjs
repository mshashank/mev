/**
 * simulate.cjs
 * Dry-run: fetches live quotes, detects arb, prints opportunities.
 * Does NOT send any transaction or spend any money.
 */
const { ethers } = require("ethers");
require("dotenv").config();

const RPC   = process.env.BSC_RPC_HTTP || "https://bsc-dataseed.binance.org/";
const WBNB  = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";
const BUSD  = "0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56";
const USDT  = "0x55d398326f99059fF775485246999027B3197955";
const AMOUNT= ethers.parseEther("0.5");

const DEXES = [
  { name: "PancakeSwap V2", router: "0x10ED43C718714eb63d5aA57B78B54704E256024E" },
  { name: "BiSwap",         router: "0x3a6d8cA21D1CF76F653A67577FA0D27453350dD8" },
  { name: "MDEX",           router: "0x7dae51bd3e3376b8c7c4900e9107f12be3af1ba8" },
];
const ROUTER_ABI = [
  "function getAmountsOut(uint amountIn, address[] calldata path) external view returns (uint[] memory amounts)",
];

async function getQuote(provider, routerAddr, tokenIn, tokenOut, amountIn) {
  try {
    const r = new ethers.Contract(routerAddr, ROUTER_ABI, provider);
    const [, out] = await r.getAmountsOut(amountIn, [tokenIn, tokenOut]);
    return out;
  } catch { return null; }
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC, { chainId: 56, name: "bnb" });
  const block = await provider.getBlockNumber();
  console.log(`\nSimulator — block #${block}`);
  console.log("=".repeat(60));

  const pairs = [
    { label: "WBNB/BUSD", a: WBNB, b: BUSD },
    { label: "WBNB/USDT", a: WBNB, b: USDT },
  ];

  for (const { label, a, b } of pairs) {
    console.log(`\n${label}:`);
    const quotes = [];
    for (const dex of DEXES) {
      const out = await getQuote(provider, dex.router, a, b, AMOUNT);
      if (out) {
        const price = parseFloat(ethers.formatEther(out));
        console.log(`  ${dex.name.padEnd(20)} ${price.toFixed(4)}`);
        quotes.push({ ...dex, out, price });
      } else {
        console.log(`  ${dex.name.padEnd(20)} (no quote)`);
      }
    }
    if (quotes.length >= 2) {
      quotes.sort((x, y) => (x.out < y.out ? 1 : -1));
      const spread = ((quotes[0].price - quotes[quotes.length - 1].price) / quotes[quotes.length - 1].price) * 100;
      console.log(`  Spread: ${spread.toFixed(4)}%  (buy ${quotes[0].name} -> sell ${quotes[quotes.length - 1].name})`);
    }
  }
  console.log("\nSimulation done — no tx sent.\n");
}

main().catch(console.error);
