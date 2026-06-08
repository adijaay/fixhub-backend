// Frontend Implementation Example - Reset Password Feature
// File: frontend/services/auth.service.ts (atau equivalent)

import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

export class AuthService {
  /**
   * Request reset password token
   * @param email - User email
   * @returns Token untuk reset password
   */
  static async forgotPassword(email: string) {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/forgot-password`, {
        email,
      });

      if (response.status === 200) {
        return {
          success: true,
          data: response.data,
          message: response.data.message,
        };
      }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || 'Gagal request reset password',
        error,
      };
    }
  }

  /**
   * Reset password dengan token
   * @param token - Reset password token
   * @param newPassword - Password baru
   * @param confirmPassword - Konfirmasi password
   */
  static async resetPassword(
    token: string,
    newPassword: string,
    confirmPassword: string
  ) {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/reset-password`, {
        token,
        newPassword,
        confirmPassword,
      });

      if (response.status === 200) {
        return {
          success: true,
          data: response.data,
          message: response.data.message,
        };
      }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || 'Gagal reset password',
        error,
      };
    }
  }
}

// ============================================================
// React Component Examples
// ============================================================

/**
 * Component 1: Forgot Password Form
 * Menampilkan form untuk input email dan menampilkan token
 */

import React, { useState } from 'react';
import { AuthService } from './services/auth.service';

export const ForgotPasswordModal: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [tokenExpires, setTokenExpires] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await AuthService.forgotPassword(email);

    if (result.success) {
      setToken(result.data.data.token);
      setTokenExpires(result.data.data.expiresAt);
    } else {
      setError(result.message);
    }

    setLoading(false);
  };

  const copyToClipboard = () => {
    if (token) {
      navigator.clipboard.writeText(token);
      alert('Token berhasil di-copy!');
    }
  };

  return (
    <div className="forgot-password-modal">
      {!token ? (
        <form onSubmit={handleForgotPassword}>
          <h2>Lupa Password</h2>

          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukkan email Anda"
              required
              disabled={loading}
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Loading...' : 'Generate Token Reset'}
          </button>
        </form>
      ) : (
        <div className="token-display">
          <h2>Token Reset Password</h2>
          <p>Token Anda telah digenerate. Simpan token ini untuk step berikutnya.</p>

          <div className="token-box">
            <input
              type="text"
              value={token}
              readOnly
              className="token-input"
            />
            <button
              type="button"
              onClick={copyToClipboard}
              className="copy-btn"
            >
              Copy Token
            </button>
          </div>

          <p className="info">
            Token berlaku sampai: {new Date(tokenExpires || '').toLocaleString()}
          </p>

          <button
            type="button"
            onClick={() => {
              setToken(null);
              setEmail('');
            }}
            className="back-btn"
          >
            Back
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================

/**
 * Component 2: Reset Password Form
 * Form untuk memasukkan token dan password baru
 */

export const ResetPasswordForm: React.FC<{ token?: string }> = ({ token: initialToken }) => {
  const [token, setToken] = useState(initialToken || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Validasi client-side
    if (newPassword.length < 6) {
      setError('Password minimal 6 karakter');
      setLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Password tidak cocok');
      setLoading(false);
      return;
    }

    const result = await AuthService.resetPassword(
      token,
      newPassword,
      confirmPassword
    );

    if (result.success) {
      setSuccess(true);
      // Redirect ke login page setelah 2 detik
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
    } else {
      setError(result.message);
    }

    setLoading(false);
  };

  if (success) {
    return (
      <div className="success-message">
        <h2>Password Berhasil Direset!</h2>
        <p>Anda akan dialihkan ke halaman login dalam beberapa detik...</p>
      </div>
    );
  }

  return (
    <div className="reset-password-form">
      <h2>Reset Password</h2>

      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleResetPassword}>
        <div className="form-group">
          <label>Token Reset</label>
          <input
            type="text"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Masukkan token yang dikirim"
            required
            disabled={loading || !!initialToken}
          />
        </div>

        <div className="form-group">
          <label>Password Baru</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Masukkan password baru"
            required
            disabled={loading}
            minLength={6}
          />
        </div>

        <div className="form-group">
          <label>Konfirmasi Password</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Konfirmasi password baru"
            required
            disabled={loading}
            minLength={6}
          />
        </div>

        <button type="submit" disabled={loading}>
          {loading ? 'Loading...' : 'Reset Password'}
        </button>
      </form>

      <p className="info">
        Password harus minimal 6 karakter dan harus cocok dengan konfirmasi.
      </p>
    </div>
  );
};

// ============================================================

/**
 * Component 3: Combined Modal dengan Step
 * Modal yang menggabungkan forgot-password dan reset-password
 */

export enum ResetPasswordStep {
  EMAIL = 'email',
  TOKEN = 'token',
  SUCCESS = 'success',
}

export const ResetPasswordModal: React.FC = () => {
  const [step, setStep] = useState<ResetPasswordStep>(ResetPasswordStep.EMAIL);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await AuthService.forgotPassword(email);

    if (result.success) {
      setToken(result.data.data.token);
      setStep(ResetPasswordStep.TOKEN);
    } else {
      setError(result.message);
    }

    setLoading(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await AuthService.resetPassword(
      token,
      newPassword,
      confirmPassword
    );

    if (result.success) {
      setStep(ResetPasswordStep.SUCCESS);
    } else {
      setError(result.message);
    }

    setLoading(false);
  };

  return (
    <div className="reset-password-modal">
      {step === ResetPasswordStep.EMAIL && (
        <form onSubmit={handleRequestToken}>
          <h2>Lupa Password?</h2>
          <p>Masukkan email Anda untuk mendapatkan token reset password.</p>

          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              required
              disabled={loading}
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Loading...' : 'Dapatkan Token'}
          </button>
        </form>
      )}

      {step === ResetPasswordStep.TOKEN && (
        <form onSubmit={handleResetPassword}>
          <h2>Reset Password</h2>

          {error && <div className="error-message">{error}</div>}

          <div className="token-info">
            <p>Token Anda:</p>
            <div className="token-box">
              <input type="text" value={token} readOnly />
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(token)}
              >
                Copy
              </button>
            </div>
          </div>

          <div className="form-group">
            <label>Password Baru</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              required
              disabled={loading}
              minLength={6}
            />
          </div>

          <div className="form-group">
            <label>Konfirmasi Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Konfirmasi password baru"
              required
              disabled={loading}
              minLength={6}
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Loading...' : 'Reset Password'}
          </button>
        </form>
      )}

      {step === ResetPasswordStep.SUCCESS && (
        <div className="success-message">
          <h2>✓ Berhasil!</h2>
          <p>Password Anda telah berhasil direset.</p>
          <p>Silakan login dengan password baru Anda.</p>
          <button onClick={() => window.location.href = '/login'}>
            Ke Halaman Login
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================

/**
 * Styling Example (CSS/SCSS)
 */

export const styles = `
.reset-password-modal {
  max-width: 500px;
  margin: 0 auto;
  padding: 30px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.reset-password-modal h2 {
  margin-bottom: 10px;
  color: #333;
}

.reset-password-modal p {
  color: #666;
  margin-bottom: 20px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: #333;
}

.form-group input {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
}

.form-group input:disabled {
  background-color: #f5f5f5;
  cursor: not-allowed;
}

.token-box {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

.token-box input {
  flex: 1;
  font-family: monospace;
}

.token-box button,
button {
  padding: 10px 20px;
  background-color: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

button:hover:not(:disabled) {
  background-color: #0056b3;
}

button:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.error-message {
  padding: 12px;
  background-color: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
  border-radius: 4px;
  margin-bottom: 20px;
}

.success-message {
  text-align: center;
  padding: 40px 20px;
}

.success-message h2 {
  color: #28a745;
  margin-bottom: 10px;
}

.info {
  font-size: 12px;
  color: #999;
  text-align: center;
  margin-top: 20px;
}
`;
