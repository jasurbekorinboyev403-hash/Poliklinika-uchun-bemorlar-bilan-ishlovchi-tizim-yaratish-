export const clinicAbi = [
  "function owner() view returns (address)",
  "function setAuthorizedRole(address account, uint8 role)",
  "function upsertPatientCard(string encryptedCard, string cardHash)",
  "function getPatientCard(address patient) view returns ((address patient,string encryptedCard,string cardHash,uint256 updatedAt,bool exists))",
  "function grantAccess(address doctor)",
  "function revokeAccess(address doctor)",
  "function hasAccess(address patient, address actor) view returns (bool)",
  "function addMedicalRecord(address patient,string title,string category,string encryptedPayload,string payloadHash) returns (uint256)",
  "function getPatientRecordIds(address patient) view returns (uint256[])",
  "function getRecord(uint256 recordId) view returns ((uint256 id,address patient,address author,string title,string category,string encryptedPayload,string payloadHash,uint256 createdAt))",
  "function logRecordAccess(uint256 recordId, string details)",
  "function logCardAccess(address patient, string details)",
  "function getAuditEntries(address patient) view returns ((uint256 id,address patient,address actor,uint256 recordId,string action,string details,uint256 createdAt)[])",
  "function registerMedicineBatch(string batchId,string medicineName,string manufacturer,uint256 expiryDate,string metadataHash)",
  "function verifyMedicineBatch(string batchId) view returns ((string batchId,string medicineName,string manufacturer,uint256 expiryDate,string metadataHash,address createdBy,uint256 createdAt,bool exists))",
  "function authorizedRoles(address account) view returns (uint8)"
];

export const ROLE_OPTIONS = [
  { label: "Doctor", value: 1 },
  { label: "Pharmacist", value: 2 },
  { label: "Auditor", value: 3 }
];
