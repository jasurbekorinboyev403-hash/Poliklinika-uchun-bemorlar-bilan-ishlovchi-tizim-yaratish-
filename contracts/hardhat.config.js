require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const { SEPOLIA_RPC_URL, PRIVATE_KEY, ETHERSCAN_API_KEY } = process.env;
const hasValidPrivateKey = /^0x[a-fA-F0-9]{64}$/.test(PRIVATE_KEY || "");

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      },
      viaIR: true
    }
  },
  paths: {
    sources: "./src"
  },
  networks: {
    sepolia: {
      url: SEPOLIA_RPC_URL || "",
      accounts: hasValidPrivateKey ? [PRIVATE_KEY] : []
    }
  },
  etherscan: {
    apiKey: ETHERSCAN_API_KEY || ""
  }
};
