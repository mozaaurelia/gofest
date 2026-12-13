# Gofest Mobile

Aplikasi mobile native-first untuk platform ticketing **Gofest** dibangun dengan **Expo SDK 57**, **Expo Router**, **React Native 0.86**, **TypeScript**, dan **TanStack Query**, terhubung langsung ke REST API existing di `../gofest-be` serta skema validasi bersama di `../packages/shared`.

## Cakupan Fitur

- **Customer & Public (P0):** Beranda editorial (hero banner, kategori, kota, acara unggulan dari API), Jelajah dengan pencarian debounce dan bottom sheet filter, Detail Event, Halaman Kota & Organizer, Auth 3-langkah OTP + reset password, Checkout 2-tahap (live `POST /orders/quote`, form pemegang tiket dinamis, aturan usia `< 17` Asia/Jakarta, nomor telepon E.164, kupon, idempotency), Pembayaran Xendit hosted web return + mode Mock dev, Tiket Digital dengan QR privat (`Cache-Control: no-store`, fullscreen + auto brightness, regenerate QR), Riwayat Pesanan & Refund, Profil & Manajemen Sesi Perangkat, Bantuan & Dokumen Legal.
- **Staff Check-in (P0 Operasional):** Daftar event penugasan staff, pemindai kamera `expo-camera` dengan izin just-in-time, senter, deduplikasi frame, lock in-flight, input kode manual fallback, 5 hasil scan (`VALID`, `ALREADY_USED`, `WRONG_EVENT`, `CANCELLED`, `INVALID`), haptics, retry idempotent saat timeout, dan ringkasan kehadiran real-time.
- **Creator / Organizer Workspace (P1):** Pendaftaran organizer & pelacakan status review, shell navigasi Creator terpisah, ringkasan KPI & kehadiran, buat/edit/publish/delete event, manajemen jenis tiket & kupon, daftar pesanan & peserta (termasuk ekspor CSV via `expo-file-system` + `expo-sharing`), manajemen staff event, manajemen rekening bank dengan modal re-authentication (`403 REAUTH_REQUIRED`), pengajuan payout, laporan keuangan, buku besar (ledger), notifikasi workspace, pengaturan organisasi, dan kontak bantuan.
- **Deferred (P2):** Admin & Superadmin control plane tetap di web `gofest-fe`; push notification perangkat dan daftar favorit akun menunggu kontrak endpoint backend. Lihat [web-parity.md](../docs/mobile/web-parity.md) untuk matriks lengkap.

## Struktur Direktori

```text
mobile/
  assets/brand/         # Logo, maskot, dan ilustrasi resmi Gofest
  assets/images/        # App icon, adaptive icon, splash icon, favicon
  src/
    api/                # Client REST (X-GoFest-Client: native, refresh single-flight), types, endpoints
    app/                # Expo Router routes: (tabs), auth, checkout, orders, tickets, staff, creator, account, cities, events, organizers, legal
    auth/               # AuthContext & secure storage (Keychain/Keystore di native, HttpOnly cookie di web)
    components/ui/      # Komponen UI native reusable (Button, Input, BottomSheetModal, PhoneCountryInput, ReauthModal, dll.)
    design/             # Tokens warna (WCAG AA light & dark), tipografi DM Sans, spacing, theme provider
    features/           # Form dan modul fitur (Creator EventFormView)
    i18n/               # Bahasa Indonesia (utama) dan Inggris
    store/              # Checkout draft in-memory dan toast state
    tests/              # Unit tests Vitest untuk domain, format, validasi, dan deep link
    utils/              # Formatter IDR/tanggal, exhaustive enum mappers, validasi umur 17 tahun, deep-link parser
  app.json              # Konfigurasi Expo, scheme `gofest`, izin kamera & galeri
  metro.config.js       # Resolusi monorepo `@gofest/shared`
  .env.example          # Template variabel environment publik (tanpa secret)
```

## Prasyarat

- Node.js 22.13 atau lebih baru
- `pnpm` (untuk menjalankan backend `gofest-be` dan paket monorepo)
- PostgreSQL lokal sesuai setup pada README root `gofest-web`
- Xcode (untuk iOS Simulator) atau Android Studio (untuk Android Emulator)

## Konfigurasi Environment

Salin `.env.example` menjadi `.env.local` bila perlu mengubah alamat API:

```bash
cp .env.example .env.local
```

Variabel publik yang didukung:

- `EXPO_PUBLIC_API_URL`: URL base API termasuk `/api/v1`.
  - Default browser & iOS Simulator: `http://localhost:4000/api/v1`
  - Default Android Emulator: `http://10.0.2.2:4000/api/v1`
  - Perangkat fisik (LAN): set ke IP lokal komputer, misalnya `http://192.168.1.10:4000/api/v1`

Jangan pernah menyimpan API key privat, Xendit secret, JWT secret, atau kredensial database di file `.env` mobile. Semua proses secret berada di `gofest-be`.

## Menjalankan Secara Lokal

### 1. Jalankan Backend (`gofest-be`)

Dari root `gofest-web` (pastikan migrasi dan seed PostgreSQL sudah dijalankan):

```bash
MOBILE_WEB_URL=http://localhost:8081 \
PAYMENT_PROVIDER=mock \
XENDIT_PAYOUTS_ENABLED=false \
EMAIL_PROVIDER=console \
REGISTRATION_TEST_OTP=true \
pnpm dev:api
```

### 2. Jalankan Mobile App

Di terminal kedua dari folder `mobile/`:

```bash
cd mobile
npm ci
```

Pilih target runtime:

- **Web preview:** `npm run web -- --port 8081` lalu buka `http://localhost:8081`
- **iOS Simulator:** `npm run ios` (membutuhkan Xcode)
- **Android Emulator:** `npm run android` (membutuhkan Android Studio)
- **Perangkat fisik (Wi-Fi LAN):** set `EXPO_PUBLIC_API_URL` di `.env.local` ke IP LAN komputer, lalu jalankan `npm start -- --lan` dan pindai QR dengan Expo Go SDK 57 atau development build.

## Pembayaran (Xendit vs Mock Development)

- **Mode Development (`PAYMENT_PROVIDER=mock`):** Tombol simulasi pembayaran aktif di layar status pesanan (`PENDING`) hanya ketika backend mengembalikan `paymentProvider: "mock"`.
- **Mode Xendit (`PAYMENT_PROVIDER=xendit`):** Aplikasi membuka `paymentPageUrl` menggunakan `expo-web-browser` (in-app browser) sehingga alur Xendit Components / 3DS berjalan di domain web resmi backend (`WEB_URL`). Saat pengguna kembali ke aplikasi, aplikasi menyinkronkan status pesanan langsung dari server melalui `POST /orders/:orderCode/payment/sync` dan polling `GET /orders/:orderCode/status`. Tidak ada konfirmasi pembayaran lokal di klien.

## Pemeriksaan & Verifikasi Lokal

Jalankan perintah berikut dari `mobile/`:

```bash
npm run typecheck
npm run lint
npm test
npx expo install --check
npx expo export --platform all --clear
```

Untuk memastikan tidak ada regresi pada monorepo web & backend (dari root `gofest-web`):

```bash
pnpm lint
pnpm typecheck
pnpm build
PAYMENT_PROVIDER=mock XENDIT_PAYOUTS_ENABLED=false pnpm --filter @gofest/api test
```

## Build Native, Signing & Checklist Pra-Rilis Store

1. **Development / Staging / Production Build (EAS atau Prebuild):**
   - Siapkan proyek EAS (`eas build:configure`) atau native build (`npx expo prebuild`) dengan profil environment terpisah (`development`, `staging`, `production`) menggunakan HTTPS untuk `EXPO_PUBLIC_API_URL`.
   - **iOS:** Konfigurasi Apple Developer Account, Bundle Identifier (`id.gofest.mobile`), Distribution Certificate, Provisioning Profile, dan Associated Domains (`applinks:`) untuk Universal Links.
   - **Android:** Konfigurasi Google Play App Signing / Upload Keystore, Application ID (`id.gofest.mobile`), dan Digital Asset Links (`/.well-known/assetlinks.json`) untuk App Links.
2. **Checklist Pra-Rilis Store Wajib:**
   - Verifikasi live webhook & Payment Sessions Xendit di staging dengan HTTPS aktif.
   - Uji fisik kamera check-in, Keychain/Keystore persistence, deep link return, dan aksesibilitas VoiceOver/TalkBack di perangkat iOS & Android nyata.
   - **Gap penghapusan akun (store policy):** Backend `gofest-be` saat ini belum menyediakan endpoint self-service penghapusan akun (`DELETE /auth/account` atau alur penghapusan terverifikasi). Sesuai kebijakan Apple App Store dan Google Play Store, mekanisme penghapusan akun di backend dan klien wajib diselesaikan sebelum distribusi publik ke store.
   - Lengkapi kuesioner privasi store (App Privacy / Data Safety) sesuai data yang diproses (profil, data pemegang tiket, sesi perangkat, dan kamera hanya untuk scan QR / unggah foto).

## Dokumentasi Terkait

- [Matriks Parity & Gap API](../docs/mobile/web-parity.md)
- [Sistem Desain & Blueprint Layar](../docs/mobile/design-system.md)
- [Laporan QA & Verifikasi](../docs/mobile/qa-report.md)
