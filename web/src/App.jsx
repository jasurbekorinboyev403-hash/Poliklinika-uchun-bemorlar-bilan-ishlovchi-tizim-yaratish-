import { useEffect, useState } from "react";
import { ethers } from "ethers";
import { clinicAbi, ROLE_OPTIONS } from "./lib/clinicAbi";
import { decryptJson, encryptJson, sha256Hex } from "./lib/crypto";

const presetAddress = import.meta.env.VITE_CLINIC_CONTRACT_ADDRESS || "";
const presetChainId = Number(import.meta.env.VITE_CHAIN_ID || 11155111);

const emptyCardForm = {
  fullName: "",
  dateOfBirth: "",
  bloodGroup: "",
  allergies: "",
  emergencyContact: "",
  passphrase: ""
};

const emptyRecordForm = {
  patient: "",
  title: "",
  category: "Diagnosis",
  notes: "",
  treatment: "",
  doctorComment: "",
  passphrase: ""
};

const emptyMedicineForm = {
  batchId: "",
  medicineName: "",
  manufacturer: "",
  expiryDate: "",
  metadataHash: ""
};

function Section({ title, description, children }) {
  return (
    <section className="panel">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(Number(value) * 1000).toLocaleString();
}

export default function App() {
  const [wallet, setWallet] = useState("");
  const [contractAddress, setContractAddress] = useState(presetAddress);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [status, setStatus] = useState("Wallet ulanmagan");
  const [roleForm, setRoleForm] = useState({ account: "", role: 1 });
  const [cardForm, setCardForm] = useState(emptyCardForm);
  const [doctorAddress, setDoctorAddress] = useState("");
  const [recordForm, setRecordForm] = useState(emptyRecordForm);
  const [recordLookupPatient, setRecordLookupPatient] = useState("");
  const [recordPassphrase, setRecordPassphrase] = useState("");
  const [records, setRecords] = useState([]);
  const [cardLookupPatient, setCardLookupPatient] = useState("");
  const [cardLookupPassphrase, setCardLookupPassphrase] = useState("");
  const [cardView, setCardView] = useState(null);
  const [auditPatient, setAuditPatient] = useState("");
  const [auditEntries, setAuditEntries] = useState([]);
  const [medicineForm, setMedicineForm] = useState(emptyMedicineForm);
  const [medicineLookup, setMedicineLookup] = useState("");
  const [medicineResult, setMedicineResult] = useState(null);

  useEffect(() => {
    if (!window.ethereum) {
      setStatus("MetaMask topilmadi");
    }
  }, []);

  async function connectWallet() {
    if (!window.ethereum) {
      setStatus("MetaMask kerak");
      return;
    }

    const browserProvider = new ethers.BrowserProvider(window.ethereum);
    const accounts = await browserProvider.send("eth_requestAccounts", []);
    const network = await browserProvider.getNetwork();
    const browserSigner = await browserProvider.getSigner();

    if (Number(network.chainId) !== presetChainId) {
      setStatus(`Noto'g'ri chain. Kutilgan chainId: ${presetChainId}`);
    } else {
      setStatus("Wallet muvaffaqiyatli ulandi");
    }

    setSigner(browserSigner);
    setWallet(accounts[0]);
  }

  function initializeContract() {
    if (!signer || !contractAddress) {
      setStatus("Wallet va contract address kerak");
      return;
    }

    const instance = new ethers.Contract(contractAddress, clinicAbi, signer);
    setContract(instance);
    setStatus("Contract bog'landi");
  }

  async function assignRole(event) {
    event.preventDefault();
    try {
      const tx = await contract.setAuthorizedRole(roleForm.account, Number(roleForm.role));
      await tx.wait();
      setStatus("Role yangilandi");
    } catch (error) {
      setStatus(error.shortMessage || error.message);
    }
  }

  async function savePatientCard(event) {
    event.preventDefault();
    try {
      const payload = {
        fullName: cardForm.fullName,
        dateOfBirth: cardForm.dateOfBirth,
        bloodGroup: cardForm.bloodGroup,
        allergies: cardForm.allergies,
        emergencyContact: cardForm.emergencyContact
      };
      const encryptedCard = await encryptJson(payload, cardForm.passphrase);
      const cardHash = await sha256Hex(encryptedCard);
      const tx = await contract.upsertPatientCard(encryptedCard, cardHash);
      await tx.wait();
      setStatus("Bemor kartasi saqlandi");
      setCardForm(emptyCardForm);
    } catch (error) {
      setStatus(error.shortMessage || error.message);
    }
  }

  async function grantAccess(grant) {
    try {
      const tx = grant
        ? await contract.grantAccess(doctorAddress)
        : await contract.revokeAccess(doctorAddress);
      await tx.wait();
      setStatus(grant ? "Ruxsat berildi" : "Ruxsat bekor qilindi");
    } catch (error) {
      setStatus(error.shortMessage || error.message);
    }
  }

  async function submitRecord(event) {
    event.preventDefault();
    try {
      const payload = {
        notes: recordForm.notes,
        treatment: recordForm.treatment,
        doctorComment: recordForm.doctorComment,
        createdBy: wallet,
        createdAt: new Date().toISOString()
      };
      const encryptedPayload = await encryptJson(payload, recordForm.passphrase);
      const payloadHash = await sha256Hex(encryptedPayload);
      const tx = await contract.addMedicalRecord(
        recordForm.patient,
        recordForm.title,
        recordForm.category,
        encryptedPayload,
        payloadHash
      );
      await tx.wait();
      setStatus("Yangi tibbiy yozuv qo'shildi");
      setRecordForm(emptyRecordForm);
    } catch (error) {
      setStatus(error.shortMessage || error.message);
    }
  }

  async function loadPatientCard() {
    try {
      await (await contract.logCardAccess(cardLookupPatient, "Frontend card access")).wait();
      const response = await contract.getPatientCard(cardLookupPatient);
      const decrypted = await decryptJson(response.encryptedCard, cardLookupPassphrase);
      setCardView({
        ...decrypted,
        updatedAt: formatDate(response.updatedAt)
      });
      setStatus("Bemor kartasi yuklandi");
    } catch (error) {
      setCardView(null);
      setStatus(error.shortMessage || error.message);
    }
  }

  async function loadRecords() {
    try {
      const ids = await contract.getPatientRecordIds(recordLookupPatient);
      const loaded = [];

      for (const id of ids) {
        await (await contract.logRecordAccess(id, "Frontend record read")).wait();
        const record = await contract.getRecord(id);
        const decrypted = await decryptJson(record.encryptedPayload, recordPassphrase);
        loaded.push({
          id: record.id.toString(),
          title: record.title,
          category: record.category,
          patient: record.patient,
          author: record.author,
          createdAt: formatDate(record.createdAt),
          payloadHash: record.payloadHash,
          ...decrypted
        });
      }

      setRecords(loaded);
      setStatus("Yozuvlar yuklandi");
    } catch (error) {
      setRecords([]);
      setStatus(error.shortMessage || error.message);
    }
  }

  async function loadAuditEntries() {
    try {
      const entries = await contract.getAuditEntries(auditPatient);
      setAuditEntries(
        entries.map((entry) => ({
          id: entry.id.toString(),
          actor: entry.actor,
          action: entry.action,
          details: entry.details,
          recordId: entry.recordId.toString(),
          createdAt: formatDate(entry.createdAt)
        }))
      );
      setStatus("Audit trail yuklandi");
    } catch (error) {
      setAuditEntries([]);
      setStatus(error.shortMessage || error.message);
    }
  }

  async function registerMedicine(event) {
    event.preventDefault();
    try {
      const expiryTimestamp = Math.floor(new Date(medicineForm.expiryDate).getTime() / 1000);
      const tx = await contract.registerMedicineBatch(
        medicineForm.batchId,
        medicineForm.medicineName,
        medicineForm.manufacturer,
        expiryTimestamp,
        medicineForm.metadataHash
      );
      await tx.wait();
      setStatus("Dori partiyasi ro'yxatdan o'tkazildi");
      setMedicineForm(emptyMedicineForm);
    } catch (error) {
      setStatus(error.shortMessage || error.message);
    }
  }

  async function verifyMedicine() {
    try {
      const response = await contract.verifyMedicineBatch(medicineLookup);
      setMedicineResult({
        batchId: response.batchId,
        medicineName: response.medicineName,
        manufacturer: response.manufacturer,
        expiryDate: formatDate(response.expiryDate),
        metadataHash: response.metadataHash,
        createdBy: response.createdBy,
        createdAt: formatDate(response.createdAt)
      });
      setStatus("Dori verifikatsiyasi bajarildi");
    } catch (error) {
      setMedicineResult(null);
      setStatus(error.shortMessage || error.message);
    }
  }

  return (
    <main className="app-shell">
      <header className="hero">
        <div>
          <span className="eyebrow">WEB3 POLIKLINIKA BOSHQARUVI</span>
          <h1>Bemor kartasi, ruxsat boshqaruvi va audit trail bir joyda</h1>
          <p>
            Ushbu dApp bemor kartasini shifrlangan holda blockchain bilan bog'laydi,
            shifokor kirishini nazorat qiladi va har bir o'qishni audit trail'da saqlaydi.
          </p>
        </div>
        <div className="hero-card">
          <div className="status">Holat: {status}</div>
          <div className="wallet-row">Wallet: {wallet || "-"}</div>
          <div className="wallet-row">Chain ID: {presetChainId}</div>
        </div>
      </header>

      <Section title="Ulanish" description="MetaMask orqali ulanib, deploy qilingan smart contract manzilini ulang.">
        <div className="grid two">
          <button className="primary" onClick={connectWallet}>Wallet ulash</button>
          <input placeholder="Contract address" value={contractAddress} onChange={(event) => setContractAddress(event.target.value)} />
        </div>
        <button className="secondary" onClick={initializeContract}>Contractni bog'lash</button>
      </Section>

      <Section title="Admin" description="Owner wallet shifokor, farmatsevt yoki auditor rolini biriktiradi.">
        <form className="grid two" onSubmit={assignRole}>
          <input placeholder="Account address" value={roleForm.account} onChange={(event) => setRoleForm((prev) => ({ ...prev, account: event.target.value }))} />
          <select value={roleForm.role} onChange={(event) => setRoleForm((prev) => ({ ...prev, role: event.target.value }))}>
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <button className="primary" type="submit">Rol biriktirish</button>
        </form>
      </Section>

      <Section title="Bemor Kartasi" description="Bemor o'zining elektron tibbiy kartasini shifrlangan ko'rinishda saqlaydi.">
        <form className="grid two" onSubmit={savePatientCard}>
          <input placeholder="To'liq ism" value={cardForm.fullName} onChange={(event) => setCardForm((prev) => ({ ...prev, fullName: event.target.value }))} />
          <input placeholder="Tug'ilgan sana" value={cardForm.dateOfBirth} onChange={(event) => setCardForm((prev) => ({ ...prev, dateOfBirth: event.target.value }))} />
          <input placeholder="Qon guruhi" value={cardForm.bloodGroup} onChange={(event) => setCardForm((prev) => ({ ...prev, bloodGroup: event.target.value }))} />
          <input placeholder="Allergiyalar" value={cardForm.allergies} onChange={(event) => setCardForm((prev) => ({ ...prev, allergies: event.target.value }))} />
          <input placeholder="Favqulodda aloqa" value={cardForm.emergencyContact} onChange={(event) => setCardForm((prev) => ({ ...prev, emergencyContact: event.target.value }))} />
          <input placeholder="Kartani shifrlash paroli" value={cardForm.passphrase} onChange={(event) => setCardForm((prev) => ({ ...prev, passphrase: event.target.value }))} />
          <button className="primary" type="submit">Kartani saqlash</button>
        </form>
      </Section>

      <Section title="Ruxsatlar" description="Bemor qaysi shifokor ma'lumotlarini ko'ra olishini o'zi belgilaydi.">
        <div className="grid two">
          <input placeholder="Doctor wallet address" value={doctorAddress} onChange={(event) => setDoctorAddress(event.target.value)} />
          <div className="button-row">
            <button className="primary" onClick={() => grantAccess(true)}>Ruxsat berish</button>
            <button className="danger" onClick={() => grantAccess(false)}>Bekor qilish</button>
          </div>
        </div>
      </Section>

      <Section title="Yangi Tibbiy Yozuv" description="Bemor yoki ruxsat berilgan shifokor tashxis va davolash yozuvlarini qo'shadi.">
        <form className="grid two" onSubmit={submitRecord}>
          <input placeholder="Bemor address" value={recordForm.patient} onChange={(event) => setRecordForm((prev) => ({ ...prev, patient: event.target.value }))} />
          <input placeholder="Sarlavha" value={recordForm.title} onChange={(event) => setRecordForm((prev) => ({ ...prev, title: event.target.value }))} />
          <input placeholder="Kategoriya" value={recordForm.category} onChange={(event) => setRecordForm((prev) => ({ ...prev, category: event.target.value }))} />
          <input placeholder="Tashxis yoki asosiy note" value={recordForm.notes} onChange={(event) => setRecordForm((prev) => ({ ...prev, notes: event.target.value }))} />
          <input placeholder="Davolash" value={recordForm.treatment} onChange={(event) => setRecordForm((prev) => ({ ...prev, treatment: event.target.value }))} />
          <input placeholder="Shifokor izohi" value={recordForm.doctorComment} onChange={(event) => setRecordForm((prev) => ({ ...prev, doctorComment: event.target.value }))} />
          <input placeholder="Shifrlash paroli" value={recordForm.passphrase} onChange={(event) => setRecordForm((prev) => ({ ...prev, passphrase: event.target.value }))} />
          <button className="primary" type="submit">Blockchain'ga yozish</button>
        </form>
      </Section>

      <Section title="Kartani O'qish" description="Ruxsatli foydalanuvchi bemor kartasini ochib ko'radi va access audit yozuvi yaratiladi.">
        <div className="grid two">
          <input placeholder="Bemor address" value={cardLookupPatient} onChange={(event) => setCardLookupPatient(event.target.value)} />
          <input placeholder="Kartani ochish paroli" value={cardLookupPassphrase} onChange={(event) => setCardLookupPassphrase(event.target.value)} />
        </div>
        <button className="secondary" onClick={loadPatientCard}>Kartani yuklash</button>
        {cardView && (
          <div className="result-card">
            <strong>{cardView.fullName}</strong>
            <span>Tug'ilgan sana: {cardView.dateOfBirth}</span>
            <span>Qon guruhi: {cardView.bloodGroup}</span>
            <span>Allergiyalar: {cardView.allergies}</span>
            <span>Favqulodda aloqa: {cardView.emergencyContact}</span>
            <span>Yangilangan: {cardView.updatedAt}</span>
          </div>
        )}
      </Section>

      <Section title="Tibbiy Yozuvlarni O'qish" description="Har bir yozuv uchun access log transaction yuboriladi va keyin ma'lumot ochiladi.">
        <div className="grid two">
          <input placeholder="Bemor address" value={recordLookupPatient} onChange={(event) => setRecordLookupPatient(event.target.value)} />
          <input placeholder="Yozuvlarni ochish paroli" value={recordPassphrase} onChange={(event) => setRecordPassphrase(event.target.value)} />
        </div>
        <button className="secondary" onClick={loadRecords}>Yozuvlarni yuklash</button>
        <div className="cards">
          {records.map((record) => (
            <article className="result-card" key={record.id}>
              <strong>{record.title}</strong>
              <span>ID: {record.id}</span>
              <span>Kategoriya: {record.category}</span>
              <span>Muallif: {record.author}</span>
              <span>Sana: {record.createdAt}</span>
              <span>Note: {record.notes}</span>
              <span>Davolash: {record.treatment}</span>
              <span>Izoh: {record.doctorComment}</span>
              <span>Hash: {record.payloadHash}</span>
            </article>
          ))}
        </div>
      </Section>

      <Section title="Audit Trail" description="Kim, qachon, qanday yozuvga kirgani blockchain audit jadvalida saqlanadi.">
        <div className="grid two">
          <input placeholder="Bemor address" value={auditPatient} onChange={(event) => setAuditPatient(event.target.value)} />
          <button className="secondary" onClick={loadAuditEntries}>Audit yozuvlarini yuklash</button>
        </div>
        <div className="cards">
          {auditEntries.map((entry) => (
            <article className="result-card" key={entry.id}>
              <strong>{entry.action}</strong>
              <span>ID: {entry.id}</span>
              <span>Actor: {entry.actor}</span>
              <span>Record ID: {entry.recordId}</span>
              <span>Details: {entry.details}</span>
              <span>Sana: {entry.createdAt}</span>
            </article>
          ))}
        </div>
      </Section>

      <Section title="Dori Verifikatsiyasi" description="Farmatsevt partiyani blockchain'ga yozadi, foydalanuvchi esa batch ID bilan tekshiradi.">
        <form className="grid two" onSubmit={registerMedicine}>
          <input placeholder="Batch ID" value={medicineForm.batchId} onChange={(event) => setMedicineForm((prev) => ({ ...prev, batchId: event.target.value }))} />
          <input placeholder="Dori nomi" value={medicineForm.medicineName} onChange={(event) => setMedicineForm((prev) => ({ ...prev, medicineName: event.target.value }))} />
          <input placeholder="Ishlab chiqaruvchi" value={medicineForm.manufacturer} onChange={(event) => setMedicineForm((prev) => ({ ...prev, manufacturer: event.target.value }))} />
          <input type="date" value={medicineForm.expiryDate} onChange={(event) => setMedicineForm((prev) => ({ ...prev, expiryDate: event.target.value }))} />
          <input placeholder="Metadata hash" value={medicineForm.metadataHash} onChange={(event) => setMedicineForm((prev) => ({ ...prev, metadataHash: event.target.value }))} />
          <button className="primary" type="submit">Partiyani ro'yxatdan o'tkazish</button>
        </form>
        <div className="grid two">
          <input placeholder="Tekshiriladigan batch ID" value={medicineLookup} onChange={(event) => setMedicineLookup(event.target.value)} />
          <button className="secondary" onClick={verifyMedicine}>Batch'ni tekshirish</button>
        </div>
        {medicineResult && (
          <div className="result-card">
            <strong>{medicineResult.medicineName}</strong>
            <span>Batch: {medicineResult.batchId}</span>
            <span>Ishlab chiqaruvchi: {medicineResult.manufacturer}</span>
            <span>Expiry: {medicineResult.expiryDate}</span>
            <span>Metadata hash: {medicineResult.metadataHash}</span>
            <span>Yaratgan: {medicineResult.createdBy}</span>
            <span>Yaratilgan: {medicineResult.createdAt}</span>
          </div>
        )}
      </Section>
    </main>
  );
}
