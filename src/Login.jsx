import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import { IconTarget } from './Icons';

// Google "G" logo as inline SVG
function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
      <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9s.364 1.473.957 2.042l3.007-2.332z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
    </svg>
  );
}

export default function Login() {
  const { loginWithGoogle, loginWithEmail } = useAuth();
  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user') {
        // User closed the popup, no error needed
      } else if (err.message) {
        setError(err.message);
      } else {
        setError('Sign-in failed. Make sure you use your @aesl.in account.');
      }
    }
    setLoading(false);
  };

  const handleEmail = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Invalid email or password.');
      } else {
        setError(err.message);
      }
    }
    setLoading(false);
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-logo">
          <span className="icon icon-xl" style={{ color: 'var(--accent)' }}><IconTarget /></span>
          <span className="login-title">SEO Squad</span>
        </div>
        <p className="login-sub">Aakash Educational Services</p>

        {/* Google Sign-In button */}
        <button
          onClick={handleGoogle}
          disabled={loading}
          style={{
            width: '100%', padding: '12px', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)', color: 'var(--text)',
            fontFamily: 'var(--font)', fontSize: '0.9rem', fontWeight: 600,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: '10px', transition: 'background 0.15s',
          }}
          onMouseOver={e => e.currentTarget.style.background = 'var(--bg-hover)'}
          onMouseOut={e => e.currentTarget.style.background = 'var(--bg-card)'}
        >
          <GoogleLogo />
          {loading ? 'Signing in...' : 'Sign in with Google'}
        </button>

        <p style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-tertiary)', margin: '8px 0' }}>
          Use your @aesl.in account
        </p>

        {error && <div className="login-error">{error}</div>}

        {/* Email/Password fallback (hidden by default) */}
        <div style={{ marginTop: 16 }}>
          <button
            onClick={() => setShowEmail(!showEmail)}
            style={{
              width: '100%', padding: '8px', border: 'none', background: 'none',
              color: 'var(--text-secondary)', fontFamily: 'var(--font)', fontSize: '0.78rem',
              cursor: 'pointer', textDecoration: 'underline',
            }}
          >
            {showEmail ? 'Hide email sign-in' : 'Sign in with email and password instead'}
          </button>
          {showEmail && (
            <form onSubmit={handleEmail} style={{ marginTop: 8 }}>
              <div className="form-group">
                <label htmlFor="loginEmail">Email</label>
                <input className="form-input" id="loginEmail" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@aesl.in" required autoComplete="email" />
              </div>
              <div className="form-group">
                <label htmlFor="loginPass">Password</label>
                <input className="form-input" id="loginPass" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password" required />
              </div>
              <button className="login-btn" type="submit" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>

        <div className="login-footer">SEO Team Internal Tool</div>
      </div>
    </div>
  );
}