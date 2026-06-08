# Reset Password Feature - Technical Documentation

## Implementasi Detail

### 1. Database Changes

#### Prisma Schema Update
File: `prisma/schema.prisma`

Ditambahkan model baru:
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

Dan relasi di User model:
```prisma
PasswordReset      PasswordReset[]
```

#### Migration
File: `prisma/migrations/20260608030330_add/migration.sql`

Table `password_resets` dibuat otomatis oleh Prisma.

### 2. DTOs (Data Transfer Objects)

#### ForgotPasswordDto
File: `src/auth/dto/forgot-password.dto.ts`

```typescript
export class ForgotPasswordDto {
  @IsNotEmpty({ message: 'Email tidak boleh kosong' })
  @IsEmail({}, { message: 'Email harus valid' })
  email: string;
}
```

#### ResetPasswordDto
File: `src/auth/dto/reset-password.dto.ts`

```typescript
export class ResetPasswordDto {
  @IsNotEmpty({ message: 'Token tidak boleh kosong' })
  @IsString()
  token: string;

  @IsNotEmpty({ message: 'Password baru tidak boleh kosong' })
  @IsString()
  @MinLength(6, { message: 'Password minimal 6 karakter' })
  newPassword: string;

  @IsNotEmpty({ message: 'Konfirmasi password tidak boleh kosong' })
  @IsString()
  confirmPassword: string;
}
```

### 3. Service Implementation

#### AuthService - New Methods

File: `src/auth/auth.service.ts`

**Method 1: forgotPassword()**
```typescript
async forgotPassword(data: ForgotPasswordDto) {
  // 1. Validasi email ada
  // 2. Cek user tidak dihapus
  // 3. Generate token random (32 char)
  // 4. Hapus token lama
  // 5. Buat password_resets record (expires 30 menit)
  // 6. Log aktivitas
  // 7. Return token
}
```

**Method 2: resetPassword()**
```typescript
async resetPassword(data: ResetPasswordDto) {
  // 1. Validasi password match & min length
  // 2. Cari reset token yang valid
  // 3. Cek token tidak expired
  // 4. Cek token belum digunakan
  // 5. Hash password baru
  // 6. Update user password
  // 7. Mark token sebagai used
  // 8. Invalidate semua JWT tokens
  // 9. Log aktivitas
  // 10. Return success
}
```

**Method 3: generateResetToken()** (Private)
```typescript
private generateResetToken(): string {
  // Generate 32 karakter random
}
```

### 4. Controller Implementation

File: `src/auth/auth.controller.ts`

#### Endpoint 1: POST /auth/forgot-password
```typescript
@HttpCode(HttpStatus.OK)
@Post('forgot-password')
async forgotPassword(@Body(new ValidationPipe()) data: ForgotPasswordDto) {
  try {
    const result = await this.authService.forgotPassword(data);
    return result;
  } catch (error) {
    throw new BadRequestException(error.message);
  }
}
```

#### Endpoint 2: POST /auth/reset-password
```typescript
@HttpCode(HttpStatus.OK)
@Post('reset-password')
async resetPassword(@Body(new ValidationPipe()) data: ResetPasswordDto) {
  try {
    const result = await this.authService.resetPassword(data);
    return result;
  } catch (error) {
    throw new BadRequestException(error.message);
  }
}
```

## File Changes Summary

### New Files
1. `src/auth/dto/forgot-password.dto.ts` - DTO untuk forgot password
2. `src/auth/dto/reset-password.dto.ts` - DTO untuk reset password
3. `src/auth/dto/index.ts` - Export DTOs
4. `RESET_PASSWORD_FEATURE.md` - User documentation
5. `prisma/migrations/20260608030330_add/` - Migration files

### Modified Files
1. `prisma/schema.prisma` - Tambah model PasswordReset & relasi
2. `src/auth/auth.service.ts` - Tambah 3 methods baru, import DTOs
3. `src/auth/auth.controller.ts` - Tambah 2 endpoints, import DTOs

## Security Considerations

### 1. Token Security
- Token adalah 32 karakter random (alfanumerik)
- Token disimpan di database (tidak di-hash) untuk validasi
- Token hanya berlaku 30 menit
- Token one-time use

### 2. Password Security
- Password di-hash menggunakan bcrypt sebelum disimpan
- Validasi panjang minimal 6 karakter
- Validasi password match confirmation

### 3. Account Security
- JWT tokens lama di-invalidate setelah reset
- Failed attempts counter di-reset
- Account lock status di-reset
- Activity di-log untuk audit trail

### 4. SQL Injection Prevention
- Menggunakan Prisma ORM (parameterized queries)
- Input validation dengan class-validator

## Performance Considerations

### Database Queries
1. `forgotPassword()`: 3 queries (findUnique, deleteMany, create, create log)
2. `resetPassword()`: 4 queries (findUnique, update, update, deleteMany, create log)

### Indexing
- `token` field unique untuk fast lookup
- Foreign key `userId` indexed otomatis

## Future Improvements

1. **Email Notification**: Tambah opsi kirim email dengan token
2. **Email Link**: Generate clickable link dengan token embed
3. **OTP Method**: Alternatif menggunakan OTP (One-Time Password)
4. **Audit Trail**: Detailed audit log untuk security events
5. **Token Rotation**: Generate new token jika belum digunakan
6. **Rate Limiting**: Limit forgot-password requests per email/IP
7. **Password History**: Prevent reuse of old passwords
8. **Admin Override**: Admin bisa reset user password tanpa token

## Troubleshooting

### Token Expired
- Check sistem clock (clock skew)
- Verify expiresAt calculation
- Check server timezone

### Token Not Found
- Verify token format (case-sensitive)
- Check database connection
- Verify token belum dihapus

### Password Update Failed
- Check bcrypt library installed
- Verify user exists in database
- Check password validation rules

## Testing

### Unit Tests
```typescript
describe('AuthService - Reset Password', () => {
  // Test forgotPassword()
  // Test resetPassword()
  // Test generateResetToken()
  // Test error cases
});
```

### Integration Tests
```typescript
describe('AuthController - Reset Password', () => {
  // Test POST /auth/forgot-password
  // Test POST /auth/reset-password
  // Test error responses
});
```

### Manual Testing Steps
1. Request forgot-password dengan valid email
2. Verifikasi token di database (tabel password_resets)
3. Copy token dari response
4. Call reset-password dengan token + password baru
5. Verifikasi password updated di user table
6. Verifikasi JWT tokens di-invalidate
7. Try login dengan password baru
8. Verify activity di-log
