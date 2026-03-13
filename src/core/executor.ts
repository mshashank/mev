import { ethers } from "ethers";
import { ArbOpportunity } from "../strategies/arbDetector.js";
import { FLASH_ARB_CONTRACT, FACTORY_ABI as _FACTORY, GAS_BOOST_GWEI } from "../config/index.js";
import { FLASH_ARB_ABI, FACTORY_ABI } from "../utils/abis.js";
import { getWallet, getGasPrice } from "./provider.js";
import { logger } from "../utils/logger.js";

// PancakeSwap V2 factory — used to look up the flash loan pair address
const PANCAKE_FACTORY = "0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73";

export async function executeLiveArb(
  provider: ethers.JsonRpcProvider,
  opp: ArbOpportunity,
): Promise<boolean> {
  if (!FLASH_ARB_CONTRACT) {
    logger.error("Executor", "FLASH_ARB_CONTRACT not set in .env — cannot execute live trade.");
    return false;
  }

  try {
    const wallet   = getWallet(provider);
    const contract = new ethers.Contract(FLASH_ARB_CONTRACT, FLASH_ARB_ABI, wallet);
    const factory  = new ethers.Contract(PANCAKE_FACTORY, FACTORY_ABI, provider);

    // Flash loan pair = PancakeSwap V2 pair for tokenA/tokenB
    const flashLoanPair: string = await factory.getPair(opp.tokenA, opp.tokenB);
    if (!flashLoanPair || flashLoanPair === ethers.ZeroAddress) {
      logger.error("Executor", "No flash loan pair found for the arb tokens.");
      return false;
    }

    const gasPrice = await getGasPrice(provider);
    const boosted  = gasPrice + ethers.parseUnits(String(GAS_BOOST_GWEI), "gwei");

    // minProfit = 0 (contract will revert if unprofitable anyway)
    const tx = await contract.executeArb(
      flashLoanPair,
      opp.tokenA,
      opp.tokenB,
      opp.buyQuote.amountIn,
      opp.buyQuote.router,
      opp.sellQuote.router,
      0n,
      { gasLimit: 400_000n, gasPrice: boosted },
    );

    logger.info("Executor", `Tx submitted: ${tx.hash}`);
    const receipt = await tx.wait();
    logger.profit(`Arb confirmed! Block=${receipt.blockNumber}  Gas=${receipt.gasUsed}`);
    return true;
  } catch (err: any) {
    const msg: string = err.message?.slice(0, 120) ?? String(err);
    logger.error("Executor", `Arb tx failed: ${msg}`);
    return false;
  }
}
