# Reset Password Feature (Tanpa Email)

Fitur reset password yang memungkinkan user mereset password tanpa perlu mengirim email.

## Overview

Fitur ini terdiri dari 2 endpoint:

1. **POST /auth/forgot-password** - Generate token reset password
2. **POST /auth/reset-password** - Reset password menggunakan token

## How It Works

### Alur Proses:

1. User memasukkan email di form "Forgot Password"
2. System menggenerate token unik dan menyimpannya di database
3. Token langsung dikembalikan ke user (bisa di-copy atau ditampilkan di UI)
4. User menggunakan token tersebut + password baru untuk reset password
5. Password berhasil direset dan semua token JWT di-invalidate (force login ulang)

## API Endpoints

### 1. Forgot Password (Generate Token)

**Request:**
```http
POST /auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com",
  "np": "123456"
}
```

**Response (Success - 200):**
```json
{
  "statusCode": 200,
  "message": "Reset password token telah digenerate",
  "data": {
    "token": "aB3c4d5E6f7G8h9I0j1K2l3M4n5O6p7Q8",
    "expiresAt": "2026-06-08T01:35:30.000Z",
    "note": "Token ini berlaku selama 30 menit. Gunakan token ini untuk reset password."
  }
}
```

**Response (Error - 400):**
```json
{
  "statusCode": 400,
  "message": "Data tidak cocok"
}
```

### 2. Reset Password

**Request:**
```http
POST /auth/reset-password
Content-Type: application/json

{
  "token": "aB3c4d5E6f7G8h9I0j1K2l3M4n5O6p7Q8",
  "newPassword": "newPassword123",
  "confirmPassword": "newPassword123"
}
```

**Response (Success - 200):**
```json
{
  "statusCode": 200,
  "message": "Password berhasil direset. Silakan login dengan password baru.",
  "data": {
    "userId": 1,
    "email": "user@example.com"
  }
}
```

**Response (Error - 400):**
```json
{
  "statusCode": 400,
  "message": "Password dan konfirmasi password tidak cocok"
}
```

## Database Schema

### Model: PasswordReset

```prisma
model PasswordReset {
  id        Int      @id @default(autoincrement())
  userId    Int
  token     String   @unique @db.VarChar(500)
  expiresAt DateTime
  createdAt DateTime @default(now())
  usedAt    DateTime?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("password_resets")
}
```

**Fields:**
- `id`: Primary key
- `userId`: Foreign key ke User
- `token`: Token unik untuk reset password (32 karakter random)
- `expiresAt`: Waktu expired token (default: 30 menit)
- `createdAt`: Waktu token dibuat
- `usedAt`: Waktu token digunakan (null jika belum digunakan)

## Fitur Keamanan

1. **Token Expiration**: Token hanya berlaku 30 menit
2. **One-time Use**: Token hanya bisa digunakan sekali
3. **Old Tokens Cleanup**: Token lama untuk user yang sama dihapus saat request forgot-password baru
4. **Secondary Verification**: Forgot-password membutuhkan kombinasi `email` + `np`
5. **Office IP Allowlist**: Endpoint hanya bisa diakses dari jaringan kantor `10.10.*.*`
6. **Password Validation**: 
   - Minimum 6 karakter
   - Must match confirmation password
7. **Force Re-login**: Semua JWT token user di-invalidate setelah reset password
8. **Account Status Reset**: Counter failed attempts dan lock status di-reset

## UI Implementation Example

### Frontend Flow:

**Step 1: Forgot Password Form**
```javascript
// User memasukkan email
const response = await fetch('/auth/forgot-password', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: userEmail })
});

const result = await response.json();
// Tampilkan token ke user
console.log('Reset Token:', result.data.token);
```

**Step 2: Reset Password Form**
```javascript
// User memasukkan token + password baru
const response = await fetch('/auth/reset-password', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    token: userToken,
    newPassword: newPassword,
    confirmPassword: confirmPassword
  })
});

const result = await response.json();
// Redirect ke login page
window.location.href = '/login';
```

## Logging

Setiap aktivitas reset password di-log ke tabel `logs`:
- `Request reset password`: Ketika user memasukkan email
- `Reset password berhasil`: Ketika password berhasil direset

## Configuration

Token expiration time dapat diubah di `auth.service.ts` method `forgotPassword`:

```typescript
// Token berlaku selama 30 menit
const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
```

Ubah nilai `30 * 60 * 1000` sesuai kebutuhan:
- 1 jam: `60 * 60 * 1000`
- 15 menit: `15 * 60 * 1000`
- 24 jam: `24 * 60 * 60 * 1000`

## Error Handling

| Error | Status | Message |
|-------|--------|---------|
| Data tidak cocok | 400 | Data tidak cocok |
| User sudah dihapus | 400 | User telah dihapus |
| Token tidak valid | 400 | Token tidak valid |
| Token kadaluarsa | 400 | Token telah kadaluarsa |
| Token sudah digunakan | 400 | Token ini sudah digunakan |
| Password tidak cocok | 400 | Password dan konfirmasi password tidak cocok |
| Password terlalu pendek | 400 | Password minimal 6 karakter |

## Testing dengan Postman/Insomnia

### 1. Test Forgot Password
```
Method: POST
URL: http://localhost:3000/auth/forgot-password
Body:
{
  "email": "user@example.com"
}
```

### 2. Test Reset Password (copy token dari response step 1)
```
Method: POST
URL: http://localhost:3000/auth/reset-password
Body:
{
  "token": "aB3c4d5E6f7G8h9I0j1K2l3M4n5O6p7Q8",
  "newPassword": "newPassword123",
  "confirmPassword": "newPassword123"
}
```

### 3. Login dengan Password Baru
```
Method: POST
URL: http://localhost:3000/auth/login
Body:
{
  "email": "user@example.com",
  "password": "newPassword123",
  "recaptchaToken": "token_recaptcha"
}
```
