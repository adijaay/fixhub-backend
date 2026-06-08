# Reset Password Feature - Testing Checklist

## Pre-Testing Setup

- [ ] Database migration sudah dijalankan
- [ ] Server sudah restart setelah code changes
- [ ] Prisma client sudah generate
- [ ] All dependencies installed

## Unit Testing

### AuthService.forgotPassword()

- [ ] **Test 1: Valid Email**
  - Input: Email yang terdaftar
  - Expected: Token digenerate, record dibuat, logs dibuat
  - ✓ Verify token returned dalam response
  - ✓ Verify token unique
  - ✓ Verify expiresAt correct (30 menit ke depan)

- [ ] **Test 2: Non-existent Email**
  - Input: Email tidak terdaftar
  - Expected: Error "Email tidak ditemukan"
  - ✓ HTTP 400

- [ ] **Test 3: Deleted User**
  - Input: Email user yang deleted
  - Expected: Error "User telah dihapus"
  - ✓ HTTP 400

- [ ] **Test 4: Old Token Cleanup**
  - Input: Call forgotPassword 2x dengan email yang sama
  - Expected: Token lama dihapus, hanya 1 record PasswordReset
  - ✓ Verify di database hanya ada token terbaru

### AuthService.resetPassword()

- [ ] **Test 5: Valid Token & Password**
  - Input: Token valid + password match + min 6 char
  - Expected: Password updated, token marked used, JWT invalidated
  - ✓ Verify user.password berubah (hashed)
  - ✓ Verify passwordReset.usedAt di-set
  - ✓ Verify semua jwtTokens user dihapus
  - ✓ Verify failedAttempts = 0
  - ✓ Verify logs dibuat

- [ ] **Test 6: Invalid Token**
  - Input: Token tidak ada di database
  - Expected: Error "Token tidak valid"
  - ✓ HTTP 400

- [ ] **Test 7: Expired Token**
  - Input: Token dengan expiresAt di masa lalu
  - Expected: Error "Token telah kadaluarsa"
  - ✓ Verify token dihapus dari database
  - ✓ HTTP 400

- [ ] **Test 8: Already Used Token**
  - Input: Token dengan usedAt != null
  - Expected: Error "Token ini sudah digunakan"
  - ✓ HTTP 400

- [ ] **Test 9: Password Not Match**
  - Input: newPassword != confirmPassword
  - Expected: Error "Password dan konfirmasi password tidak cocok"
  - ✓ HTTP 400

- [ ] **Test 10: Password Too Short**
  - Input: newPassword < 6 characters
  - Expected: Error "Password minimal 6 karakter"
  - ✓ HTTP 400

## Integration Testing

### Endpoint: POST /auth/forgot-password

- [ ] **Test 11: Valid Request**
  ```json
  {
    "email": "user@example.com"
  }
  ```
  - ✓ Status 200
  - ✓ Response includes token, expiresAt, message
  - ✓ Token dalam database

- [ ] **Test 12: Invalid Email Format**
  ```json
  {
    "email": "invalid-email"
  }
  ```
  - ✓ Status 400
  - ✓ Error message about invalid email

- [ ] **Test 13: Empty Email**
  ```json
  {
    "email": ""
  }
  ```
  - ✓ Status 400
  - ✓ Error message about required field

- [ ] **Test 14: Missing Email**
  ```json
  {}
  ```
  - ✓ Status 400
  - ✓ Validation error

### Endpoint: POST /auth/reset-password

- [ ] **Test 15: Valid Reset**
  ```json
  {
    "token": "<valid-token>",
    "newPassword": "newPassword123",
    "confirmPassword": "newPassword123"
  }
  ```
  - ✓ Status 200
  - ✓ Response includes userId, email
  - ✓ Database updated correctly

- [ ] **Test 16: Invalid Token**
  ```json
  {
    "token": "invalid-token-12345",
    "newPassword": "newPassword123",
    "confirmPassword": "newPassword123"
  }
  ```
  - ✓ Status 400
  - ✓ Error message "Token tidak valid"

- [ ] **Test 17: Mismatched Passwords**
  ```json
  {
    "token": "<valid-token>",
    "newPassword": "newPassword123",
    "confirmPassword": "differentPassword123"
  }
  ```
  - ✓ Status 400
  - ✓ Error message about password mismatch

- [ ] **Test 18: Missing Fields**
  ```json
  {
    "token": "<valid-token>"
  }
  ```
  - ✓ Status 400
  - ✓ Validation error for newPassword & confirmPassword

## E2E Testing

### Full Flow: Forgot Password → Reset Password → Login

- [ ] **Test 19: Complete Reset Flow**
  1. ✓ POST /auth/forgot-password dengan valid email
  2. ✓ Capture token dari response
  3. ✓ POST /auth/reset-password dengan token + password baru
  4. ✓ POST /auth/login dengan email + password baru
  5. ✓ Verify login berhasil
  6. ✓ Verify old JWT tokens sudah tidak valid

### Additional E2E Scenarios

- [ ] **Test 20: Multiple Reset Requests**
  1. ✓ Request 1: forgot-password
  2. ✓ Request 2: forgot-password (token 1 should be invalidated)
  3. ✓ Try reset dengan token 1: should fail
  4. ✓ Reset dengan token 2: should succeed

- [ ] **Test 21: Password Reset After Lock**
  1. ✓ Simulate account lock (multiple failed attempts)
  2. ✓ Request forgot-password
  3. ✓ Reset password
  4. ✓ Verify lockStatus reset
  5. ✓ Verify login works

## Database Validation

- [ ] **Test 22: Password_Resets Table**
  - ✓ Verify table exists
  - ✓ Verify columns: id, userId, token, expiresAt, createdAt, usedAt
  - ✓ Verify token is unique index
  - ✓ Verify foreign key constraint

- [ ] **Test 23: Data Integrity**
  - ✓ After reset: token marked as used
  - ✓ After reset: password is hashed (not plain text)
  - ✓ After reset: user.failedAttempts = 0
  - ✓ After reset: logs record created

- [ ] **Test 24: Expired Tokens Cleanup**
  - ✓ Create token dengan expiresAt = past
  - ✓ Try reset: should fail
  - ✓ Verify token deleted from database

## Performance Testing

- [ ] **Test 25: Token Generation Performance**
  - ✓ Multiple forgotPassword requests: should be fast (<100ms)

- [ ] **Test 26: Concurrent Requests**
  - ✓ Send 5+ concurrent forgot-password requests
  - ✓ Verify each gets unique token
  - ✓ Verify no conflicts/errors

## Security Testing

- [ ] **Test 27: Token Exposure**
  - ✓ Verify token not logged in plain text
  - ✓ Verify token not in error messages
  - ✓ Verify token not visible in HTTP headers

- [ ] **Test 28: Brute Force Protection**
  - ✓ Try multiple invalid tokens
  - ✓ Try to reset password multiple times
  - ✓ System should handle gracefully (no info leak)

- [ ] **Test 29: Session Invalidation**
  - ✓ Login → get JWT
  - ✓ Reset password
  - ✓ Try use old JWT: should fail
  - ✓ Can only use new password to login

## Logging & Audit Trail

- [ ] **Test 30: Security Logs**
  - ✓ forgot-password action logged
  - ✓ reset-password action logged
  - ✓ Logs contain user ID
  - ✓ Logs contain timestamp

## Error Handling

- [ ] **Test 31: Edge Cases**
  - ✓ NULL email input
  - ✓ Special characters in password
  - ✓ Very long token
  - ✓ Network timeout simulation

## Browser/Client Testing

- [ ] **Test 32: Frontend Integration** (if available)
  - ✓ Forgot Password form works
  - ✓ Token display works
  - ✓ Reset Password form works
  - ✓ Validation messages show correctly
  - ✓ Loading states work
  - ✓ Error messages display

## Documentation Testing

- [ ] **Test 33: Documentation Accuracy**
  - ✓ API documentation matches actual behavior
  - ✓ Error messages match documentation
  - ✓ Examples work as documented

## Regression Testing

- [ ] **Test 34: Login Flow Still Works**
  - ✓ Normal login without password change
  - ✓ With/without reCAPTCHA
  - ✓ Rate limiting still works

- [ ] **Test 35: Other Auth Endpoints**
  - ✓ check-token still works
  - ✓ All existing endpoints unaffected

## Post-Deployment Testing

- [ ] **Test 36: Production Environment**
  - ✓ Database migration successful
  - ✓ No errors in application logs
  - ✓ All endpoints responding
  - ✓ Performance acceptable

## Notes & Issues Found

```
[ ] Issue 1: [Description]
    Status: [Open/Resolved]
    Fix: [What was done]

[ ] Issue 2: [Description]
    Status: [Open/Resolved]
    Fix: [What was done]
```

## Test Sign-off

- Tested by: _________________
- Date: _____________________
- Result: [ ] PASS  [ ] FAIL
- Notes: ______________________

---

**Testing Tips:**
1. Use Postman/Insomnia untuk API testing
2. Check database setiap test step untuk verify data
3. Monitor server logs untuk errors
4. Test dengan berbagai browser jika ada UI component
5. Test dengan different timezones untuk expire validation
