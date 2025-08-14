# Subscription API (Langganan)

Backend API untuk mengelola langganan aplikasi (registrasi/login, rencana langganan, checkout, aktivasi, status, dan proteksi akses fitur aplikasi).

## Quickstart

1. Salin `.env.example` menjadi `.env` dan sesuaikan nilainya.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Jalankan server (dev):
   ```bash
   npm run dev
   ```
   atau produksi:
   ```bash
   npm start
   ```

Server default berjalan di `http://localhost:3000`.

## Fitur Utama
- Autentikasi JWT (register/login)
- Manajemen Rencana Langganan (admin)
- Checkout/konfirmasi langganan (mock payment)
- Status langganan pengguna & pembatalan
- Middleware proteksi akses fitur untuk pengguna berlangganan aktif

## Endpoint (ringkas)
- Auth
  - POST `/auth/register` { email, password, name }
  - POST `/auth/login` { email, password }
  - GET `/auth/me` (Bearer Token)
- Rencana (admin)
  - POST `/plans` { name, priceCents, intervalDays, description }
  - GET `/plans`
  - PATCH `/plans/:id`
  - DELETE `/plans/:id`
- Langganan (user)
  - POST `/subscriptions/checkout` { planId }
  - POST `/subscriptions/confirm` { subscriptionId }
  - POST `/subscriptions/cancel`
  - GET `/subscriptions/my`
  - GET `/subscriptions/status`

- Contoh route aplikasi yang diproteksi langganan aktif
  - GET `/app/protected` (butuh JWT + langganan aktif)

Catatan: Alur pembayaran disimulasikan (mock). Integrasi payment gateway (misalnya Stripe/Midtrans) dapat ditambahkan di kemudian hari.
