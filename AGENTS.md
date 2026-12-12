# AGENTS.md - Mocca Topup

## Panjang Panjang Umum

- **Arsitektur**: Aplikasi Next.js 15 TypeScript, satu kode base untuk storefront, akun, dan panel admin.
- **Routing**: URL publik `/`, `/topup`, `/order`, `/joki`, `/account`. URL admin di bawah `/admin/*`.
- **Panel Admin**: Menggunakan layout bersama `src/app/admin/layout.tsx`. Navbar publik hilang (`/admin/*` tidak menampilkan `SiteHeader`). Sidebar kiri menampilkan navigasi: Utama, Transaksi, Katalog & Konten, Keuangan. Ikon SVG inline, aktif berdasarkan pathname.
- **Akses**: Setiap route admin memeriksa `currentAdmin()` sebelum merender; login di `/admin/login`. Keluar via aksi server `logoutAdmin`.

## Struktur Halaman Admin

| Route | Komponen | Keterangan |
|------|----------|------------|
| `/admin` | `src/app/admin/page.tsx` | Dashboard ringkasan: ringkasan kasus, joki, pesanan, MocCash |
| `/admin/cases` | `src/app/admin/cases/page.tsx` | Filter pesanan topup `cases=1` (Kasus perlu ditinjau) |
| `/admin/orders` | `src/app/admin/orders/page.tsx` | Daftar pesanan topup, filter status, tanggal, pencarian |
| `/admin/orders/[number]` | `src/app/admin/orders/[number]/page.tsx` | Detail pesanan beserta aksi pembayaran/refund |
| `/admin/joki` | `src/app/admin/joki/page.tsx` | Daftar permintaan joki, harga layanan, status |
| `/admin/joki/[id]` | `src/app/admin/joki/[id]/page.tsx` | Detail permintaan joki, catatan admin, kredensial |
| `/admin/catalog` | `src/app/admin/catalog/page.tsx` | Kelola produk MLBB, varian, harga dasar/manual |
| `/admin/promotions` | `src/app/admin/promotions/page.tsx` | Banner utama dan pengumuman |
| `/admin/wallet` | `src/app/admin/wallet/page.tsx` | Batas isi saldo, penyesuaian saldo, pengembalian gagal, riwayat |
| `/admin/login` | `src/app/admin/login/page.tsx` | Form login admin, tidak menampilkan sidebar/navbar |

## Komponen Utama

- **`src/app/site-header-gate.tsx`** – Menyembunyikan `SiteHeader` saat pathname dimulai `/admin`.
- **`src/app/admin/admin-chrome.tsx`** – Sidebar kanan kiri (desktop) / drawer (mobile), brand/logo, navigasi grup, ikon SVG, breadcrumb, tombol logout, indentity admin.
- **`src/app/admin/layout.tsx`** – Layout server yang memanggil `currentAdmin()` dan merender `<AdminChrome>`.

## Fitur yang Dicadangkan

- Sidebar terstruktur dengan grup navigasi dan ikon SVG inline.
- BreadCrumb di atas konten untuk men menunjukkan hierarki halaman.
- Navigasi aktif berdasarkan `pathname` (tidak bergantung query param).
- Mobile: sidebar dapat dibuka/tertutup melalui tombol menu; overlay scrim menutup area konten.
- Footer/Navbar publik hilang di semua halaman admin; hanya label "Masuk" terlihat di login.

## Dev

- Menjalankan lokal: `npm run dev` setelah menyiapkan `.env.local` dengan `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
- Build: `npm run build && node scripts/prepare-standalone.mjs`.
- Type check: `npm run typecheck`.
- Lint: `npm run lint`.
