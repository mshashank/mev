import "dotenv/config";

// ── RPC ──────────────────────────────────────────────────────────────────────
export const BSC_RPC_HTTP = process.env.BSC_RPC_HTTP || "https://bsc-dataseed.binance.org/";
export const BSC_RPC_WS   = process.env.BSC_RPC_WS   || "";

// ── Wallet ───────────────────────────────────────────────────────────────────
export const WALLET_PRIVATE_KEY  = process.env.WALLET_PRIVATE_KEY  || "";
export const FLASH_ARB_CONTRACT  = process.env.FLASH_ARB_CONTRACT  || "";

// ── Mode ─────────────────────────────────────────────────────────────────────
export type TradingMode = "paper" | "live";
export const TRADING_MODE: TradingMode =
  process.env.TRADING_MODE === "live" ? "live" : "paper";

// ── Strategy params ───────────────────────────────────────────────────────────
export const TRADE_AMOUNT_WBNB      = parseFloat(process.env.TRADE_AMOUNT_WBNB       || "0.5");
export const MIN_PROFIT_USD         = parseFloat(process.env.MIN_PROFIT_USD          || "0.10");
export const MIN_POOL_LIQUIDITY_USD = parseFloat(process.env.MIN_POOL_LIQUIDITY_USD  || "25000");
export const MAX_GAS_GWEI           = parseFloat(process.env.MAX_GAS_GWEI            || "5");
export const GAS_BOOST_GWEI         = parseFloat(process.env.GAS_BOOST_GWEI          || "1");
export const POLL_INTERVAL_MS       = parseInt  (process.env.POLL_INTERVAL_MS        || "3000");
export const BNB_PRICE_USD          = parseFloat(process.env.BNB_PRICE_USD           || "600");
export const LOG_LEVEL              = process.env.LOG_LEVEL || "info";

// ── Tokens ───────────────────────────────────────────────────────────────────
export const TOKENS: Record<string, string> = {
  WBNB: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
  BUSD: "0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56",
  USDT: "0x55d398326f99059fF775485246999027B3197955",
  USDC: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
  ETH:  "0x2170Ed0880ac9A755fd29B2688956BD959F933F8",
  BTCB: "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c",
  CAKE: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82",
};

// ── DEXes ────────────────────────────────────────────────────────────────────
export const DEXES = {
  pancakeswap: {
    name:    "PancakeSwap V2",
    router:  "0x10ED43C718714eb63d5aA57B78B54704E256024E",
    factory: "0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73",
    fee:     25,
  },
  biswap: {
    name:    "BiSwap",
    router:  "0x3a6d8cA21D1CF76F653A67577FA0D27453350dD8",
    factory: "0x858E3312ed3A876947EA49d572A7C42DE08af7EE",
    fee:     10,
  },
  mdex: {
    name:    "MDEX",
    router:  "0x7dae51bd3e3376b8c7c4900e9107f12be3af1ba8",
    factory: "0x3CD1C46068dAEa5Ebb0d3f55F6915B10648062B8",
    fee:     30,
  },
} as const;

// ── V3 ───────────────────────────────────────────────────────────────────────
export const V3_QUOTER  = "0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997";
export const V3_ROUTER  = "0x1b81D678ffb9C0263b24A97847620C99d213eB14";
export const V3_FACTORY = "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865";

// ── Arb pairs ────────────────────────────────────────────────────────────────
export const ARB_PAIRS: Array<{ label: string; tokenA: string; tokenB: string }> = [
  { label: "WBNB/BUSD", tokenA: TOKENS.WBNB, tokenB: TOKENS.BUSD },
  { label: "WBNB/USDT", tokenA: TOKENS.WBNB, tokenB: TOKENS.USDT },
  { label: "WBNB/ETH",  tokenA: TOKENS.WBNB, tokenB: TOKENS.ETH  },
  { label: "WBNB/BTCB", tokenA: TOKENS.WBNB, tokenB: TOKENS.BTCB },
  { label: "WBNB/CAKE", tokenA: TOKENS.WBNB, tokenB: TOKENS.CAKE },
];
