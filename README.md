# BSC Cross-DEX Flash Loan Arb Bot

TypeScript scanner + Solidity flash loan contract for cross-DEX arbitrage on BNB Chain.

## Quick Start

```bash
npm install
npm run start:paper     # paper trading (live quotes, no real money)
```

## Go Live (real arb)

```bash
# 1. Add your funded private key to .env
WALLET_PRIVATE_KEY=0xYOUR_REAL_KEY

# 2. Compile the contract
npm run compile

# 3. Deploy to BSC mainnet (~0.01 BNB gas)
npm run deploy
# Copy the printed address into .env: FLASH_ARB_CONTRACT=0x...

# 4. Optional: verify on BscScan
npm run verify 0xYOUR_CONTRACT_ADDRESS

# 5. Dry-run the arb detector (no tx)
npm run simulate

# 6. Go live
npm run start:live
```

## Dexes Monitored
| DEX              | Fee    |
|------------------|--------|
| PancakeSwap V2   | 0.25%  |
| BiSwap           | 0.10%  |
| MDEX             | 0.30%  |
| PancakeSwap V3   | varies |

## Key .env Settings
| Variable              | Default  | Notes                             |
|-----------------------|----------|-----------------------------------|
| TRADING_MODE          | paper    | paper or live                     |
| TRADE_AMOUNT_WBNB     | 0.5      | Flash loan size in WBNB           |
| MIN_PROFIT_USD        | 0.10     | Min net profit to execute         |
| MIN_POOL_LIQUIDITY_USD| 25000    | Skip illiquid pools               |
| MAX_GAS_GWEI          | 5        | Pause scanning if gas exceeds     |
| BNB_PRICE_USD         | 600      | Used for paper PnL estimates      |

## How Flash Loan Arb Works
1. Bot detects price spread between two DEXes
2. `executeArb()` called on FlashArb contract
3. Contract borrows tokenA from PancakeSwap V2 pair (0-cost flash loan)
4. Buys tokenB cheaper on DEX A
5. Sells tokenB back to tokenA on DEX B (more expensive)
6. Repays loan + 0.04% fee — keeps profit
7. If unprofitable → entire tx reverts atomically (only gas lost, ~$0.15)
