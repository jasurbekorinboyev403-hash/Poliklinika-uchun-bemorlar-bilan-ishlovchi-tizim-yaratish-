// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ClinicRecords {
    address public immutable owner;
    uint256 public nextRecordId = 1;
    uint256 public nextAuditId = 1;

    enum Role {
        None,
        Doctor,
        Pharmacist,
        Auditor
    }

    struct PatientCard {
        address patient;
        string encryptedCard;
        string cardHash;
        uint256 updatedAt;
        bool exists;
    }

    struct MedicalRecord {
        uint256 id;
        address patient;
        address author;
        string title;
        string category;
        string encryptedPayload;
        string payloadHash;
        uint256 createdAt;
    }

    struct AuditEntry {
        uint256 id;
        address patient;
        address actor;
        uint256 recordId;
        string action;
        string details;
        uint256 createdAt;
    }

    struct MedicineBatch {
        string batchId;
        string medicineName;
        string manufacturer;
        uint256 expiryDate;
        string metadataHash;
        address createdBy;
        uint256 createdAt;
        bool exists;
    }

    mapping(address => Role) public authorizedRoles;
    mapping(address => PatientCard) private patientCards;
    mapping(address => mapping(address => bool)) public accessPermissions;
    mapping(uint256 => MedicalRecord) private recordsById;
    mapping(address => uint256[]) private patientRecordIds;
    mapping(address => AuditEntry[]) private auditTrailByPatient;
    mapping(string => MedicineBatch) private medicineBatches;

    event RoleUpdated(address indexed account, Role role);
    event PatientCardUpdated(address indexed patient, string cardHash, uint256 updatedAt);
    event AccessGranted(address indexed patient, address indexed actor, uint256 timestamp);
    event AccessRevoked(address indexed patient, address indexed actor, uint256 timestamp);
    event RecordAdded(uint256 indexed recordId, address indexed patient, address indexed author, string category);
    event AuditLogged(uint256 indexed auditId, address indexed patient, address indexed actor, uint256 recordId, string action);
    event MedicineRegistered(string indexed batchId, string medicineName, address indexed createdBy);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyPatient(address patient) {
        require(msg.sender == patient, "Only patient");
        _;
    }

    modifier onlyPatientOrGrantedDoctor(address patient) {
        bool isPatient = msg.sender == patient;
        bool isDoctor = authorizedRoles[msg.sender] == Role.Doctor && accessPermissions[patient][msg.sender];
        require(isPatient || isDoctor, "No patient access");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setAuthorizedRole(address account, Role role) external onlyOwner {
        authorizedRoles[account] = role;
        emit RoleUpdated(account, role);
    }

    function upsertPatientCard(string calldata encryptedCard, string calldata cardHash) external {
        PatientCard storage card = patientCards[msg.sender];
        card.patient = msg.sender;
        card.encryptedCard = encryptedCard;
        card.cardHash = cardHash;
        card.updatedAt = block.timestamp;
        card.exists = true;

        emit PatientCardUpdated(msg.sender, cardHash, block.timestamp);
    }

    function getPatientCard(address patient) external view onlyPatientOrGrantedDoctor(patient) returns (PatientCard memory) {
        require(patientCards[patient].exists, "Card not found");
        return patientCards[patient];
    }

    function grantAccess(address doctor) external onlyPatient(msg.sender) {
        require(authorizedRoles[doctor] == Role.Doctor, "Doctor not authorized");
        accessPermissions[msg.sender][doctor] = true;
        emit AccessGranted(msg.sender, doctor, block.timestamp);
    }

    function revokeAccess(address doctor) external onlyPatient(msg.sender) {
        accessPermissions[msg.sender][doctor] = false;
        emit AccessRevoked(msg.sender, doctor, block.timestamp);
    }

    function hasAccess(address patient, address actor) external view returns (bool) {
        return accessPermissions[patient][actor];
    }

    function addMedicalRecord(
        address patient,
        string calldata title,
        string calldata category,
        string calldata encryptedPayload,
        string calldata payloadHash
    ) external onlyPatientOrGrantedDoctor(patient) returns (uint256) {
        require(patientCards[patient].exists, "Patient card required");

        uint256 recordId = nextRecordId++;
        recordsById[recordId] = MedicalRecord({
            id: recordId,
            patient: patient,
            author: msg.sender,
            title: title,
            category: category,
            encryptedPayload: encryptedPayload,
            payloadHash: payloadHash,
            createdAt: block.timestamp
        });

        patientRecordIds[patient].push(recordId);

        emit RecordAdded(recordId, patient, msg.sender, category);
        _logAudit(patient, recordId, "ADD_RECORD", title);
        return recordId;
    }

    function getPatientRecordIds(address patient) external view onlyPatientOrGrantedDoctor(patient) returns (uint256[] memory) {
        return patientRecordIds[patient];
    }

    function getRecord(uint256 recordId) external view returns (MedicalRecord memory) {
        MedicalRecord memory record = recordsById[recordId];
        require(record.id != 0, "Record not found");

        bool allowed = msg.sender == record.patient || (authorizedRoles[msg.sender] == Role.Doctor && accessPermissions[record.patient][msg.sender]);
        require(allowed, "No record access");
        return record;
    }

    function logRecordAccess(uint256 recordId, string calldata details) external {
        MedicalRecord memory record = recordsById[recordId];
        require(record.id != 0, "Record not found");

        bool allowed = msg.sender == record.patient || (authorizedRoles[msg.sender] == Role.Doctor && accessPermissions[record.patient][msg.sender]);
        require(allowed, "No record access");

        _logAudit(record.patient, recordId, "READ_RECORD", details);
    }

    function logCardAccess(address patient, string calldata details) external onlyPatientOrGrantedDoctor(patient) {
        require(patientCards[patient].exists, "Card not found");
        _logAudit(patient, 0, "READ_CARD", details);
    }

    function getAuditEntries(address patient) external view returns (AuditEntry[] memory) {
        bool allowed = msg.sender == patient || msg.sender == owner || authorizedRoles[msg.sender] == Role.Auditor;
        require(allowed, "No audit access");
        return auditTrailByPatient[patient];
    }

    function registerMedicineBatch(
        string calldata batchId,
        string calldata medicineName,
        string calldata manufacturer,
        uint256 expiryDate,
        string calldata metadataHash
    ) external {
        require(msg.sender == owner || authorizedRoles[msg.sender] == Role.Pharmacist, "No pharmacy access");
        require(!medicineBatches[batchId].exists, "Batch exists");

        medicineBatches[batchId] = MedicineBatch({
            batchId: batchId,
            medicineName: medicineName,
            manufacturer: manufacturer,
            expiryDate: expiryDate,
            metadataHash: metadataHash,
            createdBy: msg.sender,
            createdAt: block.timestamp,
            exists: true
        });

        emit MedicineRegistered(batchId, medicineName, msg.sender);
    }

    function verifyMedicineBatch(string calldata batchId) external view returns (MedicineBatch memory) {
        require(medicineBatches[batchId].exists, "Batch not found");
        return medicineBatches[batchId];
    }

    function _logAudit(address patient, uint256 recordId, string memory action, string memory details) internal {
        AuditEntry memory entry = AuditEntry({
            id: nextAuditId++,
            patient: patient,
            actor: msg.sender,
            recordId: recordId,
            action: action,
            details: details,
            createdAt: block.timestamp
        });

        auditTrailByPatient[patient].push(entry);
        emit AuditLogged(entry.id, patient, msg.sender, recordId, action);
    }
}
