const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying FlashArb with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "BNB");

  const Factory = await ethers.getContractFactory("FlashArb");
  const contract = await Factory.deploy();
  await contract.waitForDeployment();

  const addr = await contract.getAddress();
  console.log("\nFlashArb deployed to:", addr);
  console.log("\nNext steps:");
  console.log("  1. Add to .env:  FLASH_ARB_CONTRACT=" + addr);
  console.log("  2. Run:          npm run verify", addr);
  console.log("  3. Run:          npm run simulate");
  console.log("  4. Set in .env:  TRADING_MODE=live");
  console.log("  5. Run:          npm run start:live");
}

main().catch(err => { console.error(err); process.exit(1); });
