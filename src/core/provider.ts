import { ethers } from "ethers";
import { BSC_RPC_HTTP, WALLET_PRIVATE_KEY } from "../config/index.js";
import { logger } from "../utils/logger.js";

let _provider: ethers.JsonRpcProvider | null = null;

export async function getProvider(): Promise<ethers.JsonRpcProvider> {
  if (_provider) return _provider;

  _provider = new ethers.JsonRpcProvider(BSC_RPC_HTTP, { chainId: 56, name: "bnb" });

  const block = await _provider.getBlockNumber();
  logger.info("Provider", `BSC connected — block #${block}`);

  return _provider;
}

export function getWallet(provider: ethers.JsonRpcProvider): ethers.Wallet {
  if (!WALLET_PRIVATE_KEY || WALLET_PRIVATE_KEY === "0xYOUR_PRIVATE_KEY_HERE") {
    throw new Error("Set WALLET_PRIVATE_KEY in .env before going live.");
  }
  return new ethers.Wallet(WALLET_PRIVATE_KEY, provider);
}

export async function getGasPrice(provider: ethers.JsonRpcProvider): Promise<bigint> {
  const fd = await provider.getFeeData();
  return fd.gasPrice ?? ethers.parseUnits("3", "gwei");
}
