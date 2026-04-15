# Web3 Poliklinika Tizimi

Bu loyiha poliklinika uchun web3 asosidagi bemorlar bilan ishlovchi tizimning MVP ko'rinishi:

- bemorning elektron tibbiy kartasi blockchain bilan bog'langan holda yuritiladi
- bemor qaysi shifokorga ruxsat berishini o'zi belgilaydi
- shifokor yoki ruxsatli foydalanuvchi yangi tashxis va davolash ma'lumotini qo'sha oladi
- kim, qachon va qaysi yozuvga kirganini audit trail orqali kuzatish mumkin
- dori partiyasining haqiqiyligini blockchain orqali tekshirish mumkin
- frontend statik hostingda bepul deploy qilinishi mumkin

## Arxitektura

Loyiha ikki qismdan iborat:

1. `contracts/`: Solidity smart contract.
2. `web/`: React + Vite asosidagi dApp frontend.

## Muhim xavfsizlik eslatmasi

Public blockchain'da har qanday yozuvning xom ma'lumoti texnik jihatdan ko'rinishi mumkin. Shu sababli ushbu MVP yozuvlarni shifrlangan ko'rinishda saqlaydi. Faqat ruxsat berilgan shifokor va bemor parol yoki maxfiy kalit orqali mazmunni ochadi.

Ishlab chiqarish muhitida quyidagilar tavsiya etiladi:

- private yoki permissioned blockchain
- IPFS yoki obyekt saqlashda shifrlangan fayl
- wallet + KMS + role-based key management
- server-side monitoring va SIEM integratsiyasi

## Lokal ishga tushirish

### Kutubxonalarni o'rnatish

```bash
npm install
npm --workspace contracts install
npm --workspace web install
```

### Smart contractni compile qilish

```bash
npm run compile:contracts
```

### Testnet deploy uchun `.env`

`contracts/.env`:

```env
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
PRIVATE_KEY=0xyourprivatekey
ETHERSCAN_API_KEY=your_etherscan_api_key
```

### Smart contractni deploy qilish

```bash
npm run deploy:contracts
```

Deploy bo'lgach, contract address'ni frontend env'ga yozing.

### Frontend env

`web/.env`:

```env
VITE_CLINIC_CONTRACT_ADDRESS=0xYourDeployedContractAddress
VITE_CHAIN_ID=11155111
```

### Frontendni ishga tushirish

```bash
npm run dev:web
```

## GitHub'ga yuklash

```bash
git init
git add .
git commit -m "Initial web3 clinic system"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git push -u origin main
```

## Free hosting deploy

### Vercel

1. GitHub repo'ni Vercel'ga ulang
2. Root sifatida `web/` ni tanlang
3. Build command: `npm run build`
4. Output directory: `dist`
5. Env'larni kiriting: `VITE_CLINIC_CONTRACT_ADDRESS`, `VITE_CHAIN_ID`

### Netlify

1. GitHub repo'ni Netlify'ga ulang
2. Base directory: `web`
3. Build command: `npm run build`
4. Publish directory: `dist`

## Ish oqimi

1. Bemor wallet orqali ulanadi
2. Bemor kartasini yaratadi
3. Bemor shifokorga ruxsat beradi
4. Shifokor yangi tashxis yoki davolash yozuvini qo'shadi
5. Har bir o'qish yoki ko'rish harakati audit log'da yoziladi
6. Farmatsevt dori partiyasini ro'yxatdan o'tkazadi, foydalanuvchi esa verifikatsiya qiladi
