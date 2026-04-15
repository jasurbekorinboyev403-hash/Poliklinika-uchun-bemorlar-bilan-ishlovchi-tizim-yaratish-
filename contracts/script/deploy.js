const hre = require("hardhat");

async function main() {
  const ClinicRecords = await hre.ethers.getContractFactory("ClinicRecords");
  const clinicRecords = await ClinicRecords.deploy();
  await clinicRecords.waitForDeployment();
  console.log("ClinicRecords deployed to:", await clinicRecords.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
