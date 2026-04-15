const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ClinicRecords", function () {
  async function deployFixture() {
    const [owner, patient, doctor, pharmacist, outsider] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("ClinicRecords");
    const clinic = await Factory.deploy();
    await clinic.waitForDeployment();

    return { clinic, owner, patient, doctor, pharmacist, outsider };
  }

  it("creates patient card, grants doctor access and stores medical record", async function () {
    const { clinic, owner, patient, doctor } = await deployFixture();

    await clinic.connect(owner).setAuthorizedRole(doctor.address, 1);
    await clinic.connect(patient).upsertPatientCard("encrypted-card", "hash-card");
    await clinic.connect(patient).grantAccess(doctor.address);

    await clinic
      .connect(doctor)
      .addMedicalRecord(patient.address, "Initial diagnosis", "Diagnosis", "encrypted-payload", "payload-hash");

    const ids = await clinic.connect(doctor).getPatientRecordIds(patient.address);
    expect(ids).to.have.length(1);

    const record = await clinic.connect(doctor).getRecord(ids[0]);
    expect(record.patient).to.equal(patient.address);
    expect(record.author).to.equal(doctor.address);
    expect(record.title).to.equal("Initial diagnosis");
  });

  it("keeps audit trail for record access", async function () {
    const { clinic, owner, patient, doctor } = await deployFixture();

    await clinic.connect(owner).setAuthorizedRole(doctor.address, 1);
    await clinic.connect(patient).upsertPatientCard("encrypted-card", "hash-card");
    await clinic.connect(patient).grantAccess(doctor.address);
    await clinic
      .connect(doctor)
      .addMedicalRecord(patient.address, "Checkup", "Treatment", "payload", "hash");

    const ids = await clinic.connect(doctor).getPatientRecordIds(patient.address);
    await clinic.connect(doctor).logRecordAccess(ids[0], "Doctor viewed the patient record");

    const auditEntries = await clinic.connect(patient).getAuditEntries(patient.address);
    expect(auditEntries).to.have.length(2);
    expect(auditEntries[1].action).to.equal("READ_RECORD");
  });

  it("registers and verifies medicine batches", async function () {
    const { clinic, owner, pharmacist, outsider } = await deployFixture();

    await clinic.connect(owner).setAuthorizedRole(pharmacist.address, 2);
    await clinic
      .connect(pharmacist)
      .registerMedicineBatch("BATCH-100", "Amoxicillin", "Demo Pharma", 1893456000, "meta-hash");

    const batch = await clinic.connect(outsider).verifyMedicineBatch("BATCH-100");
    expect(batch.medicineName).to.equal("Amoxicillin");
    expect(batch.createdBy).to.equal(pharmacist.address);
  });
});
