require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-verify");
require("dotenv").config();

const PK  = process.env.WALLET_PRIVATE_KEY || "0x0000000000000000000000000000000000000000000000000000000000000001";
const RPC = process.env.BSC_RPC_HTTP       || "https://bsc-dataseed.binance.org/";
const BSC = process.env.BSCSCAN_API_KEY    || "";

/** @type {import('hardhat/config').HardhatUserConfig} */
module.exports = {
  solidity: {
    version:  "0.8.20",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    bsc: {
      url:      RPC,
      chainId:  56,
      accounts: [PK],
      gasPrice: 3_000_000_000,
    },
  },
  etherscan: {
    apiKey: { bsc: BSC },
  },
};
